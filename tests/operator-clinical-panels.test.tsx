import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  ClinicalRecord,
  ConsultationNote,
  Prescription,
} from "@/lib/api/operator-clinical";

const mocks = vi.hoisted(() => ({
  listPrescriptions: vi.fn(),
  createPrescription: vi.fn(),
  listNotes: vi.fn(),
  createNote: vi.fn(),
  updateNote: vi.fn(),
  downloadNote: vi.fn(),
  listRecords: vi.fn(),
  createRecord: vi.fn(),
  downloadTextFile: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  authorized: (operation: (token: string) => Promise<unknown>) =>
    operation("test-token"),
}));

vi.mock("@/lib/hooks/use-authorized-request", () => ({
  useAuthorizedRequest: () => mocks.authorized,
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mocks.toastSuccess(...args),
    error: (...args: unknown[]) => mocks.toastError(...args),
  },
}));

vi.mock("@/lib/download", () => ({
  downloadTextFile: (...args: unknown[]) => mocks.downloadTextFile(...args),
}));

vi.mock("@/lib/api/operator-clinical", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api/operator-clinical")>();
  return {
    ...actual,
    listOperatorPrescriptions: (...args: unknown[]) =>
      mocks.listPrescriptions(...args),
    createOperatorPrescription: (...args: unknown[]) =>
      mocks.createPrescription(...args),
    listOperatorConsultationNotes: (...args: unknown[]) =>
      mocks.listNotes(...args),
    createOperatorConsultationNote: (...args: unknown[]) =>
      mocks.createNote(...args),
    updateOperatorConsultationNote: (...args: unknown[]) =>
      mocks.updateNote(...args),
    downloadOperatorConsultationNote: (...args: unknown[]) =>
      mocks.downloadNote(...args),
    listOperatorClinicalRecords: (...args: unknown[]) =>
      mocks.listRecords(...args),
    createOperatorClinicalRecord: (...args: unknown[]) =>
      mocks.createRecord(...args),
  };
});

import { PrescriptionPanel } from "@/features/dashboard/operator/queue/prescription-panel";
import { ConsultationNotePanel } from "@/features/dashboard/operator/queue/consultation-note-panel";
import { ClinicalRecordsPanel } from "@/features/dashboard/operator/queue/clinical-records-panel";

const APPOINTMENT_ID = "680000000000000000000201";
const PATIENT_ID = "680000000000000000000301";
const OPERATOR_ID = "670000000000000000000001";

function pagination(totalItems: number) {
  return {
    page: 1,
    limit: 20,
    totalItems,
    totalPages: totalItems > 0 ? 1 : 0,
    hasNextPage: false,
    hasPreviousPage: false,
  };
}

const PRESCRIPTION: Prescription = {
  id: "680000000000000000001001",
  appointmentId: APPOINTMENT_ID,
  patientId: PATIENT_ID,
  operatorId: OPERATOR_ID,
  clinicId: "680000000000000000000601",
  departmentId: "670000000000000000000002",
  diagnosis: "Hypertension",
  medications: [
    {
      name: "Amlodipine",
      dosage: "5 mg",
      frequency: "Once daily",
      duration: "30 days",
      instructions: "After food",
    },
  ],
  advice: "Reduce salt intake",
  issuedAt: "2026-08-06T04:00:00.000Z",
  createdAt: "2026-08-06T04:00:00.000Z",
  updatedAt: "2026-08-06T04:00:00.000Z",
};

const NOTE: ConsultationNote = {
  id: "680000000000000000001101",
  appointmentId: APPOINTMENT_ID,
  patientId: PATIENT_ID,
  operatorId: OPERATOR_ID,
  content: "Stable vitals. Continue current medication.",
  createdAt: "2026-08-06T04:00:00.000Z",
  updatedAt: "2026-08-06T04:05:00.000Z",
};

const RECORD: ClinicalRecord = {
  id: "680000000000000000001201",
  patientId: PATIENT_ID,
  appointmentId: APPOINTMENT_ID,
  recordedBy: OPERATOR_ID,
  recordedByRole: "operator",
  recordType: "medical_history",
  title: "Hypertension history",
  description: "Diagnosed two years ago.",
  symptoms: [],
  createdAt: "2026-08-06T04:00:00.000Z",
  updatedAt: "2026-08-06T04:00:00.000Z",
};

beforeEach(() => {
  for (const mock of [
    mocks.listPrescriptions,
    mocks.createPrescription,
    mocks.listNotes,
    mocks.createNote,
    mocks.updateNote,
    mocks.downloadNote,
    mocks.listRecords,
    mocks.createRecord,
    mocks.downloadTextFile,
    mocks.toastSuccess,
    mocks.toastError,
  ]) {
    mock.mockReset();
  }
  mocks.listPrescriptions.mockResolvedValue({
    items: [PRESCRIPTION],
    pagination: pagination(1),
  });
  mocks.listNotes.mockResolvedValue({
    items: [],
    pagination: pagination(0),
  });
  mocks.listRecords.mockResolvedValue({
    items: [RECORD],
    pagination: pagination(1),
  });
});

describe("prescription panel", () => {
  it("lists issued prescriptions and issues a new one for the appointment", async () => {
    const created: Prescription = {
      ...PRESCRIPTION,
      id: "680000000000000000001002",
      diagnosis: "Follow-up visit",
    };
    mocks.createPrescription.mockResolvedValue(created);
    const user = userEvent.setup();
    render(
      <PrescriptionPanel appointmentId={APPOINTMENT_ID} canIssue />,
    );

    expect(await screen.findByText("Hypertension")).toBeInTheDocument();
    expect(screen.getByText("1 issued")).toBeInTheDocument();
    expect(screen.getByText("Amlodipine").closest("li")).toHaveTextContent(
      "Amlodipine · 5 mg · Once daily · 30 days · After food",
    );
    expect(screen.getByText("Advice: Reduce salt intake")).toBeInTheDocument();
    expect(mocks.listPrescriptions).toHaveBeenCalledWith(
      { appointmentId: APPOINTMENT_ID, page: 1, limit: 20 },
      "test-token",
      { signal: expect.any(AbortSignal) },
    );

    await user.type(screen.getByLabelText("Diagnosis"), "Follow-up visit");
    await user.type(screen.getByLabelText("Name"), "Metformin");
    await user.type(screen.getByLabelText("Dosage"), "500 mg");
    await user.type(screen.getByLabelText("Frequency"), "Twice daily");
    await user.type(screen.getByLabelText("Advice"), "Take with meals");
    await user.click(
      screen.getByRole("button", { name: "Issue prescription" }),
    );

    await waitFor(() =>
      expect(mocks.createPrescription).toHaveBeenCalledWith(
        APPOINTMENT_ID,
        {
          medications: [
            {
              name: "Metformin",
              dosage: "500 mg",
              frequency: "Twice daily",
            },
          ],
          diagnosis: "Follow-up visit",
          advice: "Take with meals",
        },
        "test-token",
      ),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Prescription issued");
    await waitFor(() =>
      expect(mocks.listPrescriptions).toHaveBeenCalledTimes(2),
    );
  });

  it("requires at least one medication before calling the API", async () => {
    const user = userEvent.setup();
    render(
      <PrescriptionPanel appointmentId={APPOINTMENT_ID} canIssue />,
    );
    await screen.findByText("Hypertension");

    await user.type(screen.getByLabelText("Diagnosis"), "Viral fever");
    await user.click(
      screen.getByRole("button", { name: "Issue prescription" }),
    );

    expect(
      screen.getByText(
        "Add at least one medication with name, dosage, and frequency.",
      ),
    ).toBeInTheDocument();
    expect(mocks.createPrescription).not.toHaveBeenCalled();
  });

  it("hides the issue form until the consultation has started", async () => {
    render(
      <PrescriptionPanel appointmentId={APPOINTMENT_ID} canIssue={false} />,
    );
    await screen.findByText("Hypertension");

    expect(
      screen.getByText(
        "Start the consultation before issuing a prescription.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Issue prescription" }),
    ).not.toBeInTheDocument();
  });
});

describe("consultation note panel", () => {
  it("validates, creates, updates, and downloads the appointment note", async () => {
    const createdNote: ConsultationNote = { ...NOTE, content: "New plan" };
    mocks.createNote.mockResolvedValue(createdNote);
    mocks.updateNote.mockResolvedValue({
      ...NOTE,
      content: "Updated plan",
    });
    mocks.downloadNote.mockResolvedValue("Stable vitals.\n");
    const user = userEvent.setup();
    const view = render(
      <ConsultationNotePanel appointmentId={APPOINTMENT_ID} canWrite />,
    );

    expect(
      await screen.findByText(
        "No consultation note has been written for this appointment yet.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Not written")).toBeInTheDocument();
    expect(mocks.listNotes).toHaveBeenCalledWith(
      { appointmentId: APPOINTMENT_ID, page: 1, limit: 5 },
      "test-token",
      { signal: expect.any(AbortSignal) },
    );

    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(
      screen.getByText("Write the consultation note before saving."),
    ).toBeInTheDocument();
    expect(mocks.createNote).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText("Write note"),
      "New plan",
    );
    await user.click(screen.getByRole("button", { name: "Save note" }));

    await waitFor(() =>
      expect(mocks.createNote).toHaveBeenCalledWith(
        APPOINTMENT_ID,
        "New plan",
        "test-token",
      ),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Consultation note saved",
    );
    await waitFor(() => expect(mocks.listNotes).toHaveBeenCalledTimes(2));

    // Re-render with an existing note to exercise the update + download path.
    mocks.listNotes.mockResolvedValue({
      items: [NOTE],
      pagination: pagination(1),
    });
    view.unmount();
    render(
      <ConsultationNotePanel appointmentId={APPOINTMENT_ID} canWrite />,
    );

    expect(
      await screen.findByText("Stable vitals. Continue current medication.", {
        selector: "p",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();

    const textarea = screen.getByLabelText("Update note");
    await user.clear(textarea);
    await user.type(textarea, "Updated plan");
    await user.click(screen.getByRole("button", { name: "Update note" }));

    await waitFor(() =>
      expect(mocks.updateNote).toHaveBeenCalledWith(
        NOTE.id,
        "Updated plan",
        "test-token",
      ),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Consultation note updated",
    );

    await user.click(screen.getByRole("button", { name: "Download note" }));
    await waitFor(() =>
      expect(mocks.downloadNote).toHaveBeenCalledWith(NOTE.id, "test-token"),
    );
    expect(mocks.downloadTextFile).toHaveBeenCalledWith(
      `consultation-note-${NOTE.id}.txt`,
      "Stable vitals.\n",
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "Consultation note downloaded",
    );
  });

  it("keeps the note read-only before the consultation starts", async () => {
    mocks.listNotes.mockResolvedValue({
      items: [NOTE],
      pagination: pagination(1),
    });
    render(
      <ConsultationNotePanel
        appointmentId={APPOINTMENT_ID}
        canWrite={false}
      />,
    );

    expect(
      await screen.findByText("Stable vitals. Continue current medication.", {
        selector: "p",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Start the consultation before writing a consultation note.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Update note" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download note" }),
    ).toBeInTheDocument();
  });
});

describe("clinical records panel", () => {
  it("renders patient history and adds a medical-history record for the appointment", async () => {
    mocks.createRecord.mockResolvedValue(RECORD);
    const user = userEvent.setup();
    render(
      <ClinicalRecordsPanel
        patientId={PATIENT_ID}
        appointmentId={APPOINTMENT_ID}
      />,
    );

    expect(
      await screen.findByText("Hypertension history"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Medical history", { selector: "span" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Diagnosed two years ago.")).toBeInTheDocument();
    expect(mocks.listRecords).toHaveBeenCalledWith(
      PATIENT_ID,
      { page: 1, limit: 20 },
      "test-token",
      { signal: expect.any(AbortSignal) },
    );

    await user.click(
      screen.getByRole("button", { name: "Add clinical record" }),
    );
    expect(screen.getByText("A record title is required.")).toBeInTheDocument();
    expect(mocks.createRecord).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Title"), "Asthma history");
    await user.type(
      screen.getByLabelText("Description"),
      "Childhood asthma, no recent attacks.",
    );
    await user.click(
      screen.getByRole("button", { name: "Add clinical record" }),
    );

    await waitFor(() =>
      expect(mocks.createRecord).toHaveBeenCalledWith(
        PATIENT_ID,
        {
          recordType: "medical_history",
          title: "Asthma history",
          description: "Childhood asthma, no recent attacks.",
          appointmentId: APPOINTMENT_ID,
        },
        "test-token",
      ),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Clinical record added");
    await waitFor(() => expect(mocks.listRecords).toHaveBeenCalledTimes(2));
  });

  it("requires symptoms and sends severity for symptom logs", async () => {
    mocks.createRecord.mockResolvedValue({
      ...RECORD,
      id: "680000000000000000001202",
      recordType: "symptom_log",
      title: "Headache episode",
      symptoms: ["Headache", "nausea"],
      severity: "moderate",
    });
    const user = userEvent.setup();
    render(
      <ClinicalRecordsPanel
        patientId={PATIENT_ID}
        appointmentId={APPOINTMENT_ID}
      />,
    );
    await screen.findByText("Hypertension history");

    await user.selectOptions(screen.getByLabelText("Record type"), "symptom_log");
    await user.type(screen.getByLabelText("Title"), "Headache episode");
    await user.click(
      screen.getByRole("button", { name: "Add clinical record" }),
    );
    expect(
      screen.getByText("A symptom log needs at least one symptom."),
    ).toBeInTheDocument();
    expect(mocks.createRecord).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText("Symptoms (comma separated)"),
      "Headache, nausea",
    );
    await user.selectOptions(screen.getByLabelText("Severity"), "moderate");
    await user.click(
      screen.getByRole("button", { name: "Add clinical record" }),
    );

    await waitFor(() =>
      expect(mocks.createRecord).toHaveBeenCalledWith(
        PATIENT_ID,
        {
          recordType: "symptom_log",
          title: "Headache episode",
          symptoms: ["Headache", "nausea"],
          severity: "moderate",
          appointmentId: APPOINTMENT_ID,
        },
        "test-token",
      ),
    );
  });
});
