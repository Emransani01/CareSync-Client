import { Reveal } from "@/components/shared/reveal";
import { SectionHeading } from "@/components/shared/section-heading";
import { features } from "../data/features";
import { FeatureCard } from "./feature-card";

export function FeaturesSection() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="relative bg-white py-20 lg:py-24"
    >
      <div className="container-page">
        <SectionHeading
          id="features-heading"
          eyebrow="Why CareSync"
          title="Everything you need for calmer, connected care"
          description="From finding the right specialist to paying securely and preparing for your visit, CareSync brings the pieces of your healthcare journey into one thoughtful experience."
        />

        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4 lg:gap-6">
          {features.map((feature, index) => (
            <Reveal
              as="li"
              key={feature.id}
              delay={index * 0.07}
              className="h-full"
            >
              <FeatureCard feature={feature} index={index} />
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
