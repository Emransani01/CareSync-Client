import { ArrowRight } from "lucide-react";

import { SectionHeading } from "@/components/shared/section-heading";
import { ButtonLink } from "@/components/ui/button";
import { HomeDepartments } from "./home-departments";

export function DepartmentsSection() {
  return (
    <section
      id="departments"
      aria-labelledby="departments-heading"
      className="relative overflow-hidden bg-surface py-20 lg:py-28"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-dots-soft opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent_45%)]"
      />
      <div className="container-page relative">
        <SectionHeading
          id="departments-heading"
          align="left"
          eyebrow="Clinics & Departments"
          title="Care for every stage of life"
          description="Browse the medical departments currently available on CareSync. Each department connects to verified specialists and their clinic affiliations."
          action={
            <ButtonLink href="/doctors" variant="outline" size="default">
              Meet the specialists
              <ArrowRight aria-hidden="true" />
            </ButtonLink>
          }
        />

        <div className="mt-12 lg:mt-14">
          <HomeDepartments />
        </div>
      </div>
    </section>
  );
}
