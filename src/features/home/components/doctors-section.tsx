import { SectionHeading } from "@/components/shared/section-heading";
import { HomeDoctors } from "./home-doctors";

export function DoctorsSection() {
  return (
    <section
      id="doctors"
      aria-labelledby="doctors-heading"
      className="relative bg-surface py-20 lg:py-28"
    >
      <div className="container-page">
        <SectionHeading
          id="doctors-heading"
          eyebrow="Featured Specialists"
          title="Verified specialists from the CareSync directory"
          description="Real, verified CareSync doctor profiles with their departments, clinics, experience, and consultation fee ranges. Ratings appear only from approved patient reviews."
        />
        <div className="mt-10">
          <HomeDoctors />
        </div>
      </div>
    </section>
  );
}
