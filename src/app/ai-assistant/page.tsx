import type { Metadata } from "next";

import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { AiAssistant } from "@/features/ai/ai-assistant";

export const metadata: Metadata = {
  title: "AI Health Assistant",
  description:
    "Chat with CareSync AI for general health triage guidance, department suggestions, and specialist pointers.",
};

export default function AiAssistantPage() {
  return (
    <>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <section
          aria-labelledby="ai-page-heading"
          className="bg-surface py-10 lg:py-14"
        >
          <div className="container-page max-w-3xl">
            <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
              CareSync AI
            </p>
            <h1
              id="ai-page-heading"
              className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl"
            >
              A calmer starting point for your health questions
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              Describe what you are experiencing to get general triage
              guidance, a suggested department, and pointers to CareSync
              specialists. The assistant never diagnoses or prescribes, and it
              does not replace a licensed doctor.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 sm:text-sm">
              Your conversations are private to your patient account. Messages
              are stored so you can return to them, and you can permanently
              delete any conversation and its messages at any time.
            </p>
          </div>
        </section>
        <section className="bg-white py-8 lg:py-10">
          <div className="container-page">
            <AiAssistant />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
