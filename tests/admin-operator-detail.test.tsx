import type { ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOperator: vi.fn(),
  listDocuments: vi.fn(),
  listHistory: vi.fn(),
  decide: vi.fn(),
  decideBmdc: vi.fn(),
  inspect: vi.fn(),
  download: vi.fn(),
  suspend: vi.fn(),
  reactivate: vi.fn(),
  downloadBlob: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("@/lib/api/admin-operators", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api/admin-operators")>();
  return {
    ...actual,
    getOperatorForAdmin: (...args: unknown[]) => mocks.getOperator(...args),
    listOperatorVerificationDocuments: (...args: unknown[]) =>
      mocks.listDocuments(...args),
    listOperatorAuditHistory: (...args: unknown[]) => mocks.listHistory(...args),
    decideOperatorVerification: (...args: unknown[]) => mocks.decide(...args),
    decideBmdcConfirmation: (...args: unknown[]) => mocks.decideBmdc(...args),
    inspectVerificationDocument: (...args: unknown[]) => mocks.inspect(...args),
    downloadVerificationDocument: (...args: unknown[]) =>
      mocks.download(...args),
    suspendOperator: (...args: unknown[]) => mocks.suspend(...args),
    reactivateOperator: (...args: unknown[]) => mocks.reactivate(...args),
  };
});

vi.mock("@/lib/download", () => ({
  downloadBlob: (...args: unknown[]) => mocks.downloadBlob(...args),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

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

import { AdminOperatorDetail } from "@/features/dashboard/admin/operators/admin-operator-detail";
import type { OperatorAdminProfile } from "@/lib/api/admin-operators";

const OPERATOR_ID = "670000000000000000000010";
const LICENSE_ID = "670000000000000000000011";
const DEGREE_ID = "670000000000000000000012";

const OPERATOR: OperatorAdminProfile = {
  userId: OPERATOR_ID,
  name: "Dr. Synthetic Operator",
  email: "operator@example.test",
  qualifications: [],
  department: null,
  specialties: [],
  clinics: [],
  directoryRecordType: "demo",
  directoryReviewStatus: "not_required",
  directoryReviewHistory: [],
  profileProvenance: [],
  verificationStatus: "pending",
  accountStatus: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  licenseNumber: "BMDC-1",
};

const DOCUMENTS = [
  {
    id: LICENSE_ID,
    operatorId: OPERATOR_ID,
    documentType: "medical_license" as const,
    title: "BMDC license",
    mimeType: "application/pdf",
    sizeBytes: 1024,
    fileName: "license.pdf",
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
  {
    id: DEGREE_ID,
    operatorId: OPERATOR_ID,
    documentType: "degree_certificate" as const,
    title: "MBBS degree",
    mimeType: "application/pdf",
    sizeBytes: 2048,
    fileName: "degree.pdf",
    createdAt: "2026-01-03T00:00:00.000Z",
    updatedAt: "2026-01-03T00:00:00.000Z",
  },
];

beforeEach(() => {
  for (const mock of [
    mocks.getOperator,
    mocks.listDocuments,
    mocks.listHistory,
    mocks.decide,
    mocks.decideBmdc,
    mocks.inspect,
    mocks.download,
    mocks.suspend,
    mocks.reactivate,
    mocks.downloadBlob,
    mocks.toastSuccess,
    mocks.toastError,
  ]) {
    mock.mockReset();
  }
  mocks.getOperator.mockResolvedValue(OPERATOR);
  mocks.listDocuments.mockResolvedValue({
    items: DOCUMENTS,
    pagination: {
      page: 1,
      limit: 50,
      totalItems: 2,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  });
  mocks.listHistory.mockResolvedValue([]);
  mocks.decide.mockResolvedValue(OPERATOR);
  mocks.decideBmdc.mockResolvedValue(OPERATOR);
  mocks.inspect.mockResolvedValue(DOCUMENTS[0]);
  mocks.download.mockResolvedValue(new Blob(["%PDF-1.4"]));
});

describe("admin operator credential review", () => {
  it("enables approval only after a medical license is selected", async () => {
    const user = userEvent.setup();
    render(<AdminOperatorDetail operatorId={OPERATOR_ID} />);

    expect(await screen.findByText("BMDC license")).toBeInTheDocument();
    const approve = screen.getByRole("button", {
      name: /approve verification/i,
    });
    expect(approve).toBeDisabled();
    expect(
      screen.getByText(/select at least one medical license document/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: /MBBS degree/i }));
    expect(approve).toBeDisabled();

    await user.click(screen.getByRole("checkbox", { name: /BMDC license/i }));
    expect(approve).toBeEnabled();

    await user.click(approve);
    await waitFor(() =>
      expect(mocks.decide).toHaveBeenCalledWith(
        OPERATOR_ID,
        expect.objectContaining({
          decision: "verified",
          verificationDocumentIds: expect.arrayContaining([LICENSE_ID]),
        }),
        "test-token",
      ),
    );
  });

  it("keeps rejection available without documents and requires a reason", async () => {
    const user = userEvent.setup();
    render(<AdminOperatorDetail operatorId={OPERATOR_ID} />);
    await screen.findByText("BMDC license");

    const reject = screen.getByRole("button", {
      name: /reject verification/i,
    });
    expect(reject).toBeEnabled();

    await user.click(reject);
    expect(mocks.toastError).toHaveBeenCalledWith(
      "A rejection reason is required.",
    );
    expect(mocks.decide).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText(/reason \(required to reject\)/i),
      "License unreadable",
    );
    await user.click(reject);
    await waitFor(() =>
      expect(mocks.decide).toHaveBeenCalledWith(
        OPERATOR_ID,
        { decision: "rejected", reason: "License unreadable" },
        "test-token",
      ),
    );
  });

  it("preserves document inspection and download", async () => {
    const user = userEvent.setup();
    render(<AdminOperatorDetail operatorId={OPERATOR_ID} />);
    await screen.findByText("BMDC license");

    const inspectButtons = screen.getAllByRole("button", {
      name: /inspect & download/i,
    });
    expect(inspectButtons).toHaveLength(2);

    await user.click(inspectButtons[0]!);
    await waitFor(() =>
      expect(mocks.inspect).toHaveBeenCalledWith(LICENSE_ID, "test-token"),
    );
    expect(mocks.download).toHaveBeenCalledWith(LICENSE_ID, "test-token");
    expect(mocks.downloadBlob).toHaveBeenCalledWith(
      "license.pdf",
      expect.any(Blob),
    );
  });
});

describe("admin BM&DC evidence review", () => {
  const BMDC_DOCUMENT_ID = "670000000000000000000013";
  const BMDC_OPERATOR = {
    ...OPERATOR,
    verificationStatus: "verified" as const,
    bmdcRegistration: {
      normalizedNumber: "A-12345",
      submittedOriginalNumber: "a-12345",
      confirmationStatus: "pending" as const,
      reviewHistory: [],
    },
  };
  const BMDC_DOCUMENTS = [
    ...DOCUMENTS,
    {
      id: BMDC_DOCUMENT_ID,
      operatorId: OPERATOR_ID,
      documentType: "bmdc_registration_certificate" as const,
      title: "BM&DC registration certificate",
      mimeType: "application/pdf",
      sizeBytes: 4096,
      fileName: "bmdc-certificate.pdf",
      createdAt: "2026-02-01T00:00:00.000Z",
      updatedAt: "2026-02-01T00:00:00.000Z",
    },
  ];

  beforeEach(() => {
    mocks.getOperator.mockResolvedValue(BMDC_OPERATOR);
    mocks.listDocuments.mockResolvedValue({
      items: BMDC_DOCUMENTS,
      pagination: {
        page: 1,
        limit: 50,
        totalItems: BMDC_DOCUMENTS.length,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
  });

  it("requires authoritative evidence, source/type, and attestation for official confirmation", async () => {
    const user = userEvent.setup();
    render(<AdminOperatorDetail operatorId={OPERATOR_ID} />);
    await screen.findByText("BM&DC registration certificate");

    const confirm = screen.getByRole("button", {
      name: /confirm authoritative evidence/i,
    });
    expect(confirm).toBeDisabled();

    await user.click(
      screen.getByRole("checkbox", { name: /BM&DC registration certificate/i }),
    );
    expect(confirm).toBeDisabled();

    await user.click(
      screen.getByRole("checkbox", {
        name: /I inspected authoritative BM&DC-issued evidence/i,
      }),
    );
    expect(confirm).toBeEnabled();

    await user.click(confirm);
    await waitFor(() =>
      expect(mocks.decideBmdc).toHaveBeenCalledWith(
        OPERATOR_ID,
        {
          decision: "officially_confirmed",
          evidenceSource: "bmdc_official_document",
          evidenceType: "registration_certificate",
          verificationDocumentIds: [BMDC_DOCUMENT_ID],
          authoritativeEvidenceReviewed: true,
        },
        "test-token",
      ),
    );
  });

  it("allows internal review and requires a reason for BM&DC rejection", async () => {
    const user = userEvent.setup();
    render(<AdminOperatorDetail operatorId={OPERATOR_ID} />);
    await screen.findByText("BM&DC registration certificate");

    await user.click(
      screen.getByRole("checkbox", { name: /BMDC license/i }),
    );
    await user.click(
      screen.getByRole("button", { name: /record internal review/i }),
    );
    await waitFor(() =>
      expect(mocks.decideBmdc).toHaveBeenCalledWith(
        OPERATOR_ID,
        {
          decision: "internally_reviewed",
          evidenceSource: "bmdc_official_document",
          evidenceType: "registration_certificate",
          verificationDocumentIds: [LICENSE_ID],
        },
        "test-token",
      ),
    );
    expect(
      screen.getByRole("button", { name: /confirm authoritative evidence/i }),
    ).toBeDisabled();

    await user.click(
      screen.getByRole("button", { name: /reject BM&DC evidence/i }),
    );
    expect(mocks.toastError).toHaveBeenCalledWith(
      "A BM&DC rejection reason is required.",
    );
    await user.type(
      screen.getByLabelText(
        /BM&DC evidence reason \(required for BM&DC rejection\)/i,
      ),
      "Certificate does not match the submitted number",
    );
    await user.click(
      screen.getByRole("button", { name: /reject BM&DC evidence/i }),
    );
    await waitFor(() =>
      expect(mocks.decideBmdc).toHaveBeenCalledWith(
        OPERATOR_ID,
        {
          decision: "rejected",
          evidenceSource: "bmdc_official_document",
          evidenceType: "registration_certificate",
          verificationDocumentIds: [LICENSE_ID],
          reason: "Certificate does not match the submitted number",
        },
        "test-token",
      ),
    );
  });
});
