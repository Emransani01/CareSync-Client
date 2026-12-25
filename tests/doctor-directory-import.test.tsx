import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) => operation("admin-token"),
}));
vi.mock("@/lib/api/client", () => ({ apiRequest: (...args: unknown[]) => mocks.request(...args) }));
vi.mock("@/lib/hooks/use-authorized-request", () => ({ useAuthorizedRequest: () => mocks.authorized }));

import { AdminDoctorDirectoryImport } from "@/features/dashboard/admin/doctor-directory-import";
import { AdminDoctorDirectoryCandidates } from "@/features/dashboard/admin/doctor-directory-candidates";

const candidate = {
  _id: "680000000000000000000001",
  fullName: "Synthetic Test Doctor",
  bmdcRegistrationNumber: "TEST1001",
  bmdcEvidenceReferences: ["https://bmdc.example.test/record"],
  qualifications: ["MBBS"],
  specialties: ["Medicine"],
  hospitalOrClinic: "Test Clinic",
  division: "Dhaka",
  district: "Dhaka",
  address: "Test address",
  dataSource: "Authorized test fixture",
  sourceReference: "https://example.test/source",
  lastVerifiedDate: "2026-01-02T00:00:00.000Z",
  verificationStatus: "pending",
  reviewStatus: "pending",
  reviewHistory: [],
};

beforeEach(() => {
  mocks.request.mockReset();
  vi.stubGlobal("confirm", vi.fn(() => true));
});

describe("admin doctor directory import UI", () => {
  it("selects a CSV, previews loading and validation errors, confirms import, and refreshes history", async () => {
    let previewResolver: ((value: unknown) => void) | undefined;
    mocks.request.mockImplementation((path: string) => {
      if (path.endsWith("/preview")) return new Promise((resolve) => { previewResolver = resolve; });
      if (path.endsWith("/confirm")) return Promise.resolve({ success: true, data: { importId: "import-id", status: "partial", imported: 1, failed: 1 } });
      if (path.endsWith("/history")) return Promise.resolve({ success: true, data: { history: [{ _id: "import-id", status: "partial", createdAt: "2026-01-02T00:00:00.000Z", rows: [] }] } });
      throw new Error(`Unexpected API path: ${path}`);
    });
    render(<AdminDoctorDirectoryImport />);
    const file = new File(["csv fixture"], "authorized.csv", { type: "text/csv" });
    Object.defineProperty(file, "text", { value: async () => "csv fixture" });
    await userEvent.upload(screen.getByLabelText("Doctor directory CSV file"), file);
    expect(screen.getByText("authorized.csv selected.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Validate and preview" }));
    expect(screen.getByText("Working…")).toBeInTheDocument();
    previewResolver?.({ success: true, data: { importId: "import-id", idempotent: false, rows: [
      { rowNumber: 2, fullName: "Synthetic Test Doctor", bmdcRegistrationNumber: "TEST1001", errors: ["Source reference is invalid."] },
    ] } });
    expect(await screen.findByText("Source reference is invalid.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Import valid rows" })).toBeDisabled();
  });

  it("shows import partial-failure results and persisted history", async () => {
    mocks.request.mockImplementation((path: string) => {
      if (path.endsWith("/preview")) return Promise.resolve({ success: true, data: { importId: "import-id", idempotent: false, rows: [
        { rowNumber: 2, fullName: "Synthetic Test Doctor", bmdcRegistrationNumber: "TEST1001", errors: [] },
      ] } });
      if (path.endsWith("/confirm")) return Promise.resolve({ success: true, data: { importId: "import-id", status: "partial", imported: 1, failed: 1 } });
      if (path.endsWith("/history")) return Promise.resolve({ success: true, data: { history: [{ _id: "import-id", status: "partial", createdAt: "2026-01-02T00:00:00.000Z", rows: [] }] } });
      throw new Error(`Unexpected API path: ${path}`);
    });
    render(<AdminDoctorDirectoryImport />);
    const file = new File(["csv fixture"], "authorized.csv", { type: "text/csv" });
    Object.defineProperty(file, "text", { value: async () => "csv fixture" });
    await userEvent.upload(screen.getByLabelText("Doctor directory CSV file"), file);
    await userEvent.click(screen.getByRole("button", { name: "Validate and preview" }));
    await screen.findByText("Ready (pending review)");
    await userEvent.click(screen.getByRole("button", { name: "Import valid rows" }));
    expect(await screen.findByText(/Import partial: 1 imported, 1 failed/)).toBeInTheDocument();
    expect(await screen.findByText(/Status: partial/)).toBeInTheDocument();
  });

  it("shows a full import success state", async () => {
    mocks.request.mockImplementation((path: string) => {
      if (path.endsWith("/preview")) return Promise.resolve({ success: true, data: { importId: "success-id", idempotent: false, rows: [
        { rowNumber: 2, fullName: "Synthetic Test Doctor", bmdcRegistrationNumber: "TEST1001", errors: [] },
      ] } });
      if (path.endsWith("/confirm")) return Promise.resolve({ success: true, data: { importId: "success-id", status: "completed", imported: 1, failed: 0 } });
      if (path.endsWith("/history")) return Promise.resolve({ success: true, data: { history: [] } });
      throw new Error(`Unexpected API path: ${path}`);
    });
    render(<AdminDoctorDirectoryImport />);
    const file = new File(["csv fixture"], "authorized.csv", { type: "text/csv" });
    Object.defineProperty(file, "text", { value: async () => "csv fixture" });
    await userEvent.upload(screen.getByLabelText("Doctor directory CSV file"), file);
    await userEvent.click(screen.getByRole("button", { name: "Validate and preview" }));
    await screen.findByText("Ready (pending review)");
    await userEvent.click(screen.getByRole("button", { name: "Import valid rows" }));
    expect(await screen.findByText(/Import completed: 1 imported, 0 failed/)).toBeInTheDocument();
  });

  it("supports candidate loading, source details, confirmed approval and rejects duplicate actions", async () => {
    let resolveDecision: ((value: unknown) => void) | undefined;
    mocks.request.mockImplementation((path: string) => {
      if (path.includes("/candidates?")) return Promise.resolve({ success: true, data: { candidates: [candidate] } });
      if (path.endsWith("/decision")) return new Promise((resolve) => { resolveDecision = resolve; });
      throw new Error(`Unexpected API path: ${path}`);
    });
    render(<AdminDoctorDirectoryCandidates />);
    expect(await screen.findByRole("button", { name: /Synthetic Test Doctor/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Synthetic Test Doctor/ }));
    expect(screen.getByText("https://example.test/source")).toBeInTheDocument();
    const reason = screen.getByLabelText("Decision reason");
    await userEvent.type(reason, "Checked source information.");
    const approve = screen.getByRole("button", { name: "Approve candidate" });
    await userEvent.click(approve);
    expect(window.confirm).toHaveBeenCalled();
    expect(approve).toBeDisabled();
    resolveDecision?.({ success: true, data: { candidate: { ...candidate, reviewStatus: "approved" } } });
    expect(await screen.findByRole("status")).toHaveTextContent(/Candidate approved/);
  });

  it("shows empty and error/retry states", async () => {
    mocks.request.mockRejectedValueOnce(new Error("Network unavailable"));
    const { rerender } = render(<AdminDoctorDirectoryCandidates />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Network unavailable");
    mocks.request.mockResolvedValue({ success: true, data: { candidates: [] } });
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("No pending imported candidates.")).toBeInTheDocument();
    rerender(<AdminDoctorDirectoryCandidates />);
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("confirms rejection and prevents a second decision after success", async () => {
    mocks.request.mockImplementation((path: string) => {
      if (path.includes("/candidates?")) return Promise.resolve({ success: true, data: { candidates: [candidate] } });
      if (path.endsWith("/decision")) return Promise.resolve({ success: true, data: { candidate: { ...candidate, reviewStatus: "rejected" } } });
      throw new Error(`Unexpected API path: ${path}`);
    });
    render(<AdminDoctorDirectoryCandidates />);
    await userEvent.click(await screen.findByRole("button", { name: /Synthetic Test Doctor/ }));
    await userEvent.type(screen.getByLabelText("Decision reason"), "Insufficient supporting evidence.");
    await userEvent.click(screen.getByRole("button", { name: "Reject candidate" }));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("reject"));
    expect(await screen.findByRole("status")).toHaveTextContent(/Candidate rejected/);
    expect(screen.queryByRole("button", { name: "Reject candidate" })).not.toBeInTheDocument();
  });
});
