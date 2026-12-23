import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchOperator: vi.fn(),
}));

vi.mock("@/lib/api/discovery", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/api/discovery")>();
  return {
    ...actual,
    fetchOperator: (...args: unknown[]) => mocks.fetchOperator(...args),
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

import { OperatorCard } from "@/components/shared/operator-card";
import { DoctorProfile } from "@/features/doctors/components/doctor-profile";
import type { OperatorListItem } from "@/lib/api/discovery";

const OPERATOR: OperatorListItem = {
  id: "670000000000000000000001",
  name: "Dr. Synthetic Specialist",
  qualifications: ["MBBS"],
  directoryRecordType: "demo",
  specialties: [],
  department: {
    id: "670000000000000000000002",
    name: "Cardiology",
    slug: "cardiology",
  },
  clinics: [],
  availableFeeRange: null,
};

beforeEach(() => {
  mocks.fetchOperator.mockReset();
});

describe("public BM&DC confirmation badges", () => {
  it("labels authoritative evidence as CareSync-reviewed, not official BM&DC verification", () => {
    render(
      <OperatorCard operator={{ ...OPERATOR, bmdcEvidenceConfirmed: true }} />,
    );

    expect(screen.getByText("BM&DC evidence reviewed")).toBeInTheDocument();
    expect(screen.getByTitle(/not an official BM&DC verification/i)).toBeInTheDocument();
    expect(screen.queryByText("Verified")).not.toBeInTheDocument();
  });

  it("uses a neutral badge when authoritative evidence is absent", () => {
    render(<OperatorCard operator={OPERATOR} />);

    expect(screen.getByText("Not confirmed by CareSync")).toBeInTheDocument();
    expect(screen.queryByText("BM&DC evidence reviewed")).not.toBeInTheDocument();
    expect(screen.queryByText("Verified")).not.toBeInTheDocument();
  });

  it("labels demo profiles and separately displays explicit titles and multiple specialties", () => {
    render(<OperatorCard operator={OPERATOR} />);
    expect(screen.getByText("Illustrative demo")).toBeInTheDocument();

    render(
      <OperatorCard
        operator={{
          ...OPERATOR,
          directoryRecordType: "real",
          professionalTitle: "Consultant",
          specialties: [
            OPERATOR.department!,
            { id: "670000000000000000000009", name: "Neurology", slug: "neurology" },
          ],
        }}
      />,
    );
    expect(screen.getByText("Real doctor listing")).toBeInTheDocument();
    expect(screen.getByText("Consultant")).toBeInTheDocument();
    expect(screen.getByText("Cardiology · Neurology")).toBeInTheDocument();
  });

  it("discloses the absence of official BM&DC confirmation on the public profile", async () => {
    mocks.fetchOperator.mockResolvedValue(OPERATOR);
    render(<DoctorProfile operatorId={OPERATOR.id} />);

    expect(
      await screen.findByText("Not confirmed by CareSync"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/no authoritative BM&DC confirmation has been recorded/i),
    ).toBeInTheDocument();
    expect(screen.queryByText("BM&DC evidence reviewed")).not.toBeInTheDocument();
    expect(screen.queryByText("Verified")).not.toBeInTheDocument();
  });

  it("uses the same qualified confirmation label on the public profile", async () => {
    mocks.fetchOperator.mockResolvedValue({
      ...OPERATOR,
      bmdcEvidenceConfirmed: true,
    });
    render(<DoctorProfile operatorId={OPERATOR.id} />);

    expect(
      await screen.findByText("BM&DC evidence reviewed"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/authoritative BM&DC evidence has been reviewed by CareSync/i),
    ).toBeInTheDocument();
    expect(screen.queryByText("Verified")).not.toBeInTheDocument();
  });
});
