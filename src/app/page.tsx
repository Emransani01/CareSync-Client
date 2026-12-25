import type { Metadata } from "next";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { siteConfig } from "@/config/site";
import { AiSection } from "@/features/home/components/ai-section";
import { DepartmentsSection } from "@/features/home/components/departments-section";
import { DoctorsSection } from "@/features/home/components/doctors-section";
import { FeaturesSection } from "@/features/home/components/features-section";
import { HeroSection } from "@/features/home/components/hero-section";
import { HomeScrollReset } from "@/features/home/components/home-scroll-reset";
import { HowItWorksSection } from "@/features/home/components/how-it-works-section";
import { TrustSection } from "@/features/home/components/trust-section";

export const metadata: Metadata = {
  title: {
    absolute: `${siteConfig.name} — ${siteConfig.tagline}`,
  },
  description: siteConfig.description,
};

export default function HomePage() {
  return (
    <>
      <HomeScrollReset />
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <HeroSection />
        <FeaturesSection />
        <DepartmentsSection />
        <HowItWorksSection />
        <DoctorsSection />
        <TrustSection />
        <AiSection />
      </main>
      <Footer />
    </>
  );
}
