import type { ReactNode } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resubmit: vi.fn(),
  submitBmdc: vi.fn(),
  submitProvenance: vi.fn(),
  update: vi.fn(),
  fetchProfile: vi.fn(),
  fetchDepartments: vi.fn(),
  listDocuments: vi.fn(),
  deleteDocument: vi.fn(),
  upload: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/lib/api/discovery", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/discovery")>();
  return {
    ...actual,
    fetchDepartments: (...args: unknown[]) => mocks.fetchDepartments(...args),
  };
});

vi.mock("@/lib/api/operator-profile", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api/operator-profile")>();
  return {
    ...actual,
    resubmitOperatorVerification: (...args: unknown[]) =>
      mocks.resubmit(...args),
    submitBmdcRegistration: (...args: unknown[]) => mocks.submitBmdc(...args),
    submitProfileProvenance: (...args: unknown[]) =>
      mocks.submitProvenance(...args),
    updateMyOperatorProfile: (...args: unknown[]) => mocks.update(...args),
    fetchMyOperatorProfile: (...args: unknown[]) =>
      mocks.fetchProfile(...args),
  };
});

vi.mock("@/lib/api/operator-verification", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api/operator-verification")>();
  return {
    ...actual,
    uploadMyVerificationDocument: (...args: unknown[]) =>
      mocks.upload(...args),
    deleteMyVerificationDocument: (...args: unknown[]) =>
      mocks.deleteDocument(...args),
    listMyVerificationDocuments: (...args: unknown[]) =>
      mocks.listDocuments(...args),
  };
});

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import type { OperatorVerificationDocument } from "@/lib/api/operator-verification";
import type { OperatorOwnProfile } from "@/lib/api/operator-profile";
import { OperatorApplicationStatus } from "@/features/dashboard/operator/operator-application-status";
import { OperatorOverview } from "@/features/dashboard/operator/operator-overview";
import { formatDateTime } from "@/lib/format";

const PROFILE: OperatorOwnProfile = {
  userId: "670000000000000000000001",
  name: "Synthetic Doctor",
  email: "doctor@example.test",
  qualifications: [],
  specialties: [],
  directoryRecordType: "demo",
  directoryReviewStatus: "not_required",
  directoryReviewHistory: [],
  profileProvenance: [],
  department: {
    id: "670000000000000000000002",
    name: "Cardiology",
    slug: "cardiology",
  },
  clinics: [],
  verificationStatus: "pending",
  verificationSubmittedAt: "2026-01-02T00:00:00.000Z",
  accountStatus: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

const DOCUMENT: OperatorVerificationDocument = {
  id: "670000000000000000000003",
  operatorId: PROFILE.userId,
  documentType: "medical_license",
  title: "BMDC license",
  mimeType: "application/pdf",
  sizeBytes: 1024,
  fileName: "license.pdf",
  createdAt: "2026-01-02T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
};

beforeEach(() => {
  for (const mock of [
    mocks.resubmit,
    mocks.submitBmdc,
    mocks.submitProvenance,
    mocks.update,
    mocks.fetchProfile,
    mocks.fetchDepartments,
    mocks.listDocuments,
    mocks.deleteDocument,
    mocks.upload,
    mocks.toastSuccess,
    mocks.toastError,
  ]) {
    mock.mockReset();
  }
  mocks.fetchDepartments.mockResolvedValue({ items: [], pagination: {} });
});

function renderStatus(
  overrides: Partial<OperatorOwnProfile> = {},
  documents: OperatorVerificationDocument[] = [],
) {
  const onChanged = vi.fn();
  const result = render(
    <OperatorApplicationStatus
      profile={{ ...PROFILE, ...overrides }}
      documents={documents}
      onChanged={onChanged}
    />,
  );
  return { onChanged, ...result };
}

const SPECIALTY = {
  id: "670000000000000000000004",
  name: "Neurology",
  slug: "neurology",
};

const CLINIC = {
  id: "670000000000000000000005",
  name: "Heart Clinic",
  slug: "heart-clinic",
  city: "Dhaka",
  address: "12 Synthetic Road",
  publiclyVisible: true,
};

const PROVENANCE_PROFILE: Partial<OperatorOwnProfile> = {
  professionalTitle: "Consultant Cardiologist",
  bio: "Heart care",
  qualifications: ["MBBS", "FCPS"],
  experienceYears: 9,
  specialties: [PROFILE.department!, SPECIALTY],
  clinics: [CLINIC],
};

describe("operator application status", () => {
  it("shows pending status, submission date, and missing information", () => {
    renderStatus();

    expect(screen.getByText("pending")).toBeInTheDocument();
    expect(screen.getByText("Submitted")).toBeInTheDocument();
    const missingList =
      screen.getByText("Information to complete").parentElement
        ?.querySelector("ul")?.textContent ?? "";
    expect(missingList).toContain("Professional qualifications");
    expect(missingList).toContain("Years of experience");
    expect(missingList).toContain("Professional bio");
    expect(missingList).toMatch(
      /verification document \(medical license or certificate\)/i,
    );
    expect(
      screen.queryByRole("button", { name: "Resubmit application" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("No verification documents have been submitted yet."),
    ).toBeInTheDocument();
  });

  it("shows a persisted rejection reason and resubmits after confirmation", async () => {
    const user = userEvent.setup();
    mocks.resubmit.mockResolvedValue({ ...PROFILE, verificationStatus: "pending" });
    const { onChanged } = renderStatus({
      verificationStatus: "rejected",
      verificationRejectionReason: "License image is unreadable",
    });

    expect(screen.getByText("Rejection reason")).toBeInTheDocument();
    expect(
      screen.getByText("License image is unreadable"),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Resubmit application" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Resubmit for review" }),
    );

    await waitFor(() =>
      expect(mocks.resubmit).toHaveBeenCalledWith("test-token"),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Application resubmitted for review",
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it("shows the verified state without application-completion prompts", () => {
    renderStatus(
      {
        verificationStatus: "verified",
        qualifications: ["MBBS"],
        experienceYears: 8,
        bio: "Cardiologist",
      },
      [DOCUMENT],
    );

    expect(screen.getByText("verified")).toBeInTheDocument();
    expect(
      screen.getByText(/credential verification does not automatically publish/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/appears in public discovery/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Information to complete"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("BMDC license")).toBeInTheDocument();
  });

  it("shows the demo directory record state without claiming public visibility", () => {
    renderStatus();

    expect(
      screen.getByRole("heading", { name: "Doctor directory listing" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Demo record")).toBeInTheDocument();
    expect(screen.getByText("Not a real directory listing")).toBeInTheDocument();
    expect(
      screen.getByText(/not a real doctor directory listing/i),
    ).toBeInTheDocument();
  });

  it("shows a pending real directory listing with readable readiness evidence", () => {
    renderStatus({
      directoryRecordType: "real",
      directoryReviewStatus: "pending",
      bio: "Cardiologist",
      specialties: [PROFILE.department!, SPECIALTY],
      clinics: [CLINIC],
      directoryReadiness: {
        ready: false,
        missingClaims: [
          `name:${PROFILE.name}`,
          `departmentId:${PROFILE.department!.id}`,
          `specialtyDepartmentIds:${SPECIALTY.id}`,
          `clinicAffiliations:${CLINIC.id}`,
        ],
        staleClaims: [],
        conflictingClaims: ["bio:Cardiologist"],
      },
    });

    expect(screen.getByText("Real record")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(
      screen.getByText(/awaiting Admin directory review/i),
    ).toBeInTheDocument();
    const readiness = screen.getByText("Directory readiness").parentElement;
    if (!readiness) {
      throw new Error("Expected directory readiness section.");
    }
    expect(within(readiness).getByText("Missing source evidence")).toBeInTheDocument();
    expect(within(readiness).getByText("Account name: Synthetic Doctor")).toBeInTheDocument();
    expect(within(readiness).getByText("Primary department: Cardiology")).toBeInTheDocument();
    expect(within(readiness).getByText("Additional specialty: Neurology")).toBeInTheDocument();
    expect(within(readiness).getByText("Clinic affiliation: Heart Clinic")).toBeInTheDocument();
    expect(within(readiness).getByText("Conflicting source evidence")).toBeInTheDocument();
    expect(within(readiness).getByText("Professional bio: Cardiologist")).toBeInTheDocument();
  });

  it("shows an approved real directory listing with its approval expiry", () => {
    const expiresAt = "2099-01-01T00:00:00.000Z";
    renderStatus({
      directoryRecordType: "real",
      directoryReviewStatus: "approved",
      directoryReviewedAt: "2026-02-01T00:00:00.000Z",
      directoryApprovalExpiresAt: expiresAt,
    });

    expect(screen.getByText("Real record")).toBeInTheDocument();
    expect(screen.getByText("Approved")).toBeInTheDocument();
    expect(screen.getByText("Approval expires")).toBeInTheDocument();
    expect(screen.getByText(formatDateTime(expiresAt))).toBeInTheDocument();
    expect(
      screen.getByText(/approved for the public doctor directory/i),
    ).toBeInTheDocument();
  });

  it("shows a rejected real directory listing with the review reason", () => {
    renderStatus({
      directoryRecordType: "real",
      directoryReviewStatus: "rejected",
      directoryReviewReason: "Source page did not name the doctor.",
    });

    expect(screen.getByText("Real record")).toBeInTheDocument();
    expect(screen.getByText("Rejected")).toBeInTheDocument();
    expect(screen.getByText("Directory review reason")).toBeInTheDocument();
    expect(
      screen.getByText("Source page did not name the doctor."),
    ).toBeInTheDocument();
  });

  it("shows approved real directory records with a past or missing expiry as expired", () => {
    const expiredAt = "2020-01-01T00:00:00.000Z";
    const first = renderStatus({
      directoryRecordType: "real",
      directoryReviewStatus: "approved",
      directoryApprovalExpiresAt: expiredAt,
    });

    expect(screen.getByText("Expired")).toBeInTheDocument();
    expect(screen.getByText(formatDateTime(expiredAt))).toBeInTheDocument();
    expect(
      screen.getByText(/directory approval has expired/i),
    ).toBeInTheDocument();
    first.unmount();

    renderStatus({
      directoryRecordType: "real",
      directoryReviewStatus: "approved",
    });

    expect(screen.getByText("Expired")).toBeInTheDocument();
    expect(screen.getByText("Not recorded")).toBeInTheDocument();
  });

  it("offers canonical profile claims with readable labels instead of raw ids", () => {
    renderStatus(PROVENANCE_PROFILE);

    const claimSelect = screen.getByLabelText("Profile claim to support");
    const optionLabels = within(claimSelect)
      .getAllByRole("option")
      .map((option) => option.textContent ?? "");

    expect(optionLabels).toContain("Account name: Synthetic Doctor");
    expect(optionLabels).toContain("Primary department: Cardiology");
    expect(optionLabels).toContain("Additional specialty: Neurology");
    expect(optionLabels).toContain("Clinic affiliation: Heart Clinic");
    expect(optionLabels).toContain("Qualification: MBBS");
    expect(optionLabels).toContain("Years of experience: 9");
    expect(optionLabels.join(" ")).not.toContain(PROFILE.department!.id);
    expect(optionLabels.join(" ")).not.toContain(SPECIALTY.id);
    expect(optionLabels.join(" ")).not.toContain(CLINIC.id);
  });

  it("submits primary department, additional specialty, and clinic claims using canonical keys", async () => {
    const user = userEvent.setup();
    mocks.submitProvenance.mockResolvedValue(PROFILE);
    renderStatus(PROVENANCE_PROFILE);

    const submitClaim = async (
      optionName: string,
      sourceUrl: string,
      locator: string,
      expectedCallCount: number,
    ) => {
      const claimSelect = screen.getByLabelText("Profile claim to support");
      const option = within(claimSelect).getByRole("option", {
        name: optionName,
      });
      await user.selectOptions(claimSelect, option);
      const urlInput = screen.getByLabelText("HTTPS source URL");
      await user.clear(urlInput);
      await user.type(urlInput, sourceUrl);
      fireEvent.change(screen.getByLabelText("Source checked at"), {
        target: { value: "2026-02-01T10:00" },
      });
      const locatorInput = screen.getByLabelText("Page locator");
      await user.clear(locatorInput);
      await user.type(locatorInput, locator);
      await user.click(
        screen.getByRole("button", { name: "Submit source for review" }),
      );
      await waitFor(() =>
        expect(mocks.submitProvenance).toHaveBeenCalledTimes(expectedCallCount),
      );
      await waitFor(() =>
        expect(screen.getByLabelText("HTTPS source URL")).toHaveValue(""),
      );
    };

    await submitClaim(
      "Primary department: Cardiology",
      "https://hospital.example.test/cardiology",
      "Department section",
      1,
    );
    expect(mocks.submitProvenance).toHaveBeenLastCalledWith(
      expect.objectContaining({
        field: "departmentId",
        claimKey: PROFILE.department!.id,
        sourceType: "bmdc_public_resource",
        sourceUrl: "https://hospital.example.test/cardiology",
        pageLocator: "Department section",
      }),
      "test-token",
    );

    await submitClaim(
      "Additional specialty: Neurology",
      "https://hospital.example.test/neurology",
      "Specialty section",
      2,
    );
    expect(mocks.submitProvenance).toHaveBeenLastCalledWith(
      expect.objectContaining({
        field: "specialtyDepartmentIds",
        claimKey: SPECIALTY.id,
        sourceUrl: "https://hospital.example.test/neurology",
        pageLocator: "Specialty section",
      }),
      "test-token",
    );

    await submitClaim(
      "Clinic affiliation: Heart Clinic",
      "https://hospital.example.test/clinics/heart",
      "Clinic affiliation section",
      3,
    );
    expect(mocks.submitProvenance).toHaveBeenLastCalledWith(
      expect.objectContaining({
        field: "clinicAffiliations",
        claimKey: CLINIC.id,
        sourceUrl: "https://hospital.example.test/clinics/heart",
        pageLocator: "Clinic affiliation section",
      }),
      "test-token",
    );
  });

  it("saves professional information through the allowlisted update API", async () => {
    const user = userEvent.setup();
    mocks.update.mockResolvedValue(PROFILE);
    const { onChanged } = renderStatus();

    await user.type(
      screen.getByLabelText(/qualifications \(comma-separated\)/i),
      "MBBS, FCPS",
    );
    await user.type(screen.getByLabelText(/years of experience/i), "9");
    await user.type(screen.getByLabelText(/professional bio/i), "Heart care");
    await user.click(
      screen.getByRole("button", { name: /save professional information/i }),
    );

    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(
        {
          qualifications: ["MBBS", "FCPS"],
          professionalTitle: null,
          specialtyDepartmentIds: [],
          experienceYears: 9,
          bio: "Heart care",
        },
        "test-token",
      ),
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it("shows the overview loading state while the application loads", () => {
    mocks.fetchProfile.mockReturnValue(new Promise(() => {}));
    render(<OperatorOverview />);

    expect(
      screen.getByText(/loading your operator overview/i),
    ).toBeInTheDocument();
  });

  it("shows a retryable overview error when the application cannot load", async () => {
    mocks.fetchProfile.mockRejectedValue(new Error("Synthetic API failure"));
    render(<OperatorOverview />);

    expect(
      await screen.findByText("Operator overview could not be loaded"),
    ).toBeInTheDocument();
    expect(screen.getByText("Synthetic API failure")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /try again/i }),
    ).toBeInTheDocument();
  });

  it("uploads a valid verification document", async () => {
    const user = userEvent.setup();
    mocks.upload.mockResolvedValue(DOCUMENT);
    renderStatus();

    const file = new File(["%PDF-1.4"], "license.pdf", {
      type: "application/pdf",
    });
    await user.upload(screen.getByLabelText("File"), file);
    await user.type(screen.getByLabelText("Title"), "BMDC license");
    await user.click(
      screen.getByRole("button", { name: /upload document/i }),
    );

    expect(mocks.toastError).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(mocks.upload).toHaveBeenCalledWith(
        expect.objectContaining({
          documentType: "medical_license",
          title: "BMDC license",
          fileName: "license.pdf",
          mimeType: "application/pdf",
          contentBase64: expect.any(String),
        }),
        "test-token",
      ),
    );
  });

  it("surfaces an upload API error", async () => {
    const user = userEvent.setup();
    mocks.upload.mockRejectedValue(new Error("Synthetic upload failure"));
    renderStatus();

    const file = new File(["%PDF-1.4"], "license.pdf", {
      type: "application/pdf",
    });
    await user.upload(screen.getByLabelText("File"), file);
    await user.type(screen.getByLabelText("Title"), "BMDC license");
    await user.click(
      screen.getByRole("button", { name: /upload document/i }),
    );

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Document could not be uploaded",
        expect.objectContaining({
          description: "Synthetic upload failure",
        }),
      ),
    );
  });

  it("rejects unsupported or oversized files before calling the API", async () => {
    const user = userEvent.setup();
    renderStatus();

    const unsupported = new File(["plain text"], "notes.txt", {
      type: "text/plain",
    });
    await user.upload(screen.getByLabelText("File"), unsupported);
    await user.type(screen.getByLabelText("Title"), "Unsupported");
    await user.click(
      screen.getByRole("button", { name: /upload document/i }),
    );
    expect(mocks.upload).not.toHaveBeenCalled();

    const oversized = new File(
      [new Uint8Array(2 * 1024 * 1024 + 1)],
      "large.pdf",
      { type: "application/pdf" },
    );
    await user.upload(screen.getByLabelText("File"), oversized);
    await user.click(
      screen.getByRole("button", { name: /upload document/i }),
    );
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalled();
  });

  it("deletes a verification document after confirmation", async () => {
    const user = userEvent.setup();
    mocks.deleteDocument.mockResolvedValue(DOCUMENT);
    const { onChanged } = renderStatus({}, [DOCUMENT]);

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(
      screen.getByRole("button", { name: "Delete document" }),
    );

    await waitFor(() =>
      expect(mocks.deleteDocument).toHaveBeenCalledWith(
        DOCUMENT.id,
        "test-token",
      ),
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it("submits a BM&DC registration number and explains that it is not official proof", async () => {
    const user = userEvent.setup();
    mocks.submitBmdc.mockResolvedValue(PROFILE);
    const { onChanged } = renderStatus();

    expect(
      screen.getByText(/careSync is not BM&DC's official verification service/i),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("BM&DC registration number"),
      "bmdc/123-45",
    );
    await user.click(
      screen.getByRole("button", { name: /save BM&DC registration/i }),
    );

    await waitFor(() =>
      expect(mocks.submitBmdc).toHaveBeenCalledWith(
        "bmdc/123-45",
        "test-token",
      ),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "BM&DC registration number saved for review",
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it("shows internal review status without claiming authoritative confirmation", () => {
    renderStatus({
      bmdcRegistration: {
        normalizedNumber: "A-12345",
        submittedOriginalNumber: "a / 12345",
        confirmationStatus: "internally_reviewed",
        evidenceSource: "operator_upload",
        evidenceType: "other",
        reviewedDocumentCount: 1,
        reviewHistory: [
          {
            decision: "internally_reviewed",
            evidenceSource: "operator_upload",
            evidenceType: "other",
            documentCount: 1,
            decidedAt: "2026-02-02T00:00:00.000Z",
          },
        ],
      },
    });

    expect(screen.getByText("A-12345")).toBeInTheDocument();
    expect(screen.getByText("a / 12345")).toBeInTheDocument();
    expect(
      screen.getByText("Internally reviewed (not officially confirmed)"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Verified/)).not.toBeInTheDocument();
  });
});
