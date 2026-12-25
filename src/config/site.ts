export interface NavItem {
  label: string;
  href: string;
}

export interface SupportContactChannels {
  status: "pending_verification" | "verified";
  phone: string | null;
  email: string | null;
}

/**
 * Public-site configuration. Only routes/anchors that actually resolve are
 * listed here. `/ai-assistant` is intentionally not linked until the dedicated
 * AI page batch ships; AI links point at the homepage AI section for now.
 */
export const siteConfig = {
  name: "CareSync",
  tagline: "Next-Gen Telehealth & Specialist Care Booking Platform",
  description:
    "CareSync brings doctor discovery, appointment booking, secure payments, and telehealth together in one calm, connected platform — with CareSync AI to help you find the right care at every step.",
  aiRoute: "/ai-assistant",
  copyrightYear: 2026,
  nav: [
    { label: "Home", href: "/" },
    { label: "Find Specialists", href: "/doctors" },
    { label: "Clinics & Departments", href: "/#departments" },
    { label: "How It Works", href: "/#how-it-works" },
    { label: "AI Health Assistant", href: "/ai-assistant" },
  ] satisfies readonly NavItem[],
  footerQuickLinks: [
    { label: "Home", href: "/" },
    { label: "Find Specialists", href: "/doctors" },
    { label: "About Us", href: "/about" },
    { label: "Contact", href: "/contact" },
    { label: "How It Works", href: "/#how-it-works" },
  ] satisfies readonly NavItem[],
  footerPlatformLinks: [
    { label: "CareSync AI", href: "/ai-assistant" },
    { label: "Featured Specialists", href: "/doctors" },
    { label: "Medical Departments", href: "/#departments" },
    { label: "Patient Journey", href: "/#how-it-works" },
  ] satisfies readonly NavItem[],
  healthDisclaimer:
    "CareSync is a healthcare technology platform, not a medical provider. Information on this website — including content from CareSync AI — is for general informational purposes only and is not a substitute for professional medical advice, diagnosis, or treatment. Always consult a qualified healthcare professional about your health. In an emergency, contact your local emergency services immediately.",
  aiDisclaimer:
    "CareSync AI provides general health information and department suggestions only. It does not diagnose or treat medical conditions and is not a substitute for advice from a qualified healthcare professional. In an emergency, contact your local emergency services immediately.",
  /**
   * Public support contact channels. No verified CareSync support hotline or
   * email is published in this repository yet, so these placeholders stay null
   * until an authorized owner verifies the details. Never fill them with
   * invented contact information.
   */
  supportContact: {
    status: "pending_verification",
    phone: null,
    email: null,
  } as SupportContactChannels,
} as const;
