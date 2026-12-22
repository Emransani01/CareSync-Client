import {
  ArrowUpRight,
  BotMessageSquare,
  CheckCircle2,
  Sparkles,
  Stethoscope,
} from "lucide-react";

/**
 * Static, clearly-labelled illustration of what a CareSync AI conversation
 * could look like. This is intentionally non-interactive — the real assistant
 * is built in a later task and lives at /ai-assistant.
 */
export function AiChatPreview() {
  return (
    <div className="relative mx-auto w-full max-w-md min-w-0 lg:ml-auto">
      <div
        aria-hidden="true"
        className="absolute -inset-4 rounded-[2rem] bg-emerald-400/10 blur-2xl"
      />
      <div className="relative overflow-hidden rounded-[1.75rem] border border-white/15 bg-white/[0.07] shadow-2xl shadow-emerald-950/40 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/30">
              <Sparkles aria-hidden="true" className="size-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-white">CareSync AI</p>
              <p className="text-[0.7rem] text-emerald-100/70">
                Health assistant preview
              </p>
            </div>
          </div>
          <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[0.62rem] font-semibold tracking-[0.12em] text-emerald-100 uppercase">
            Illustrative preview
          </span>
        </div>

        <div className="space-y-4 px-5 py-5 text-sm">
          <div className="flex justify-end">
            <p className="max-w-[88%] rounded-2xl rounded-tr-md bg-emerald-500 px-4 py-3 leading-relaxed text-white shadow-brand">
              I&apos;ve had a throbbing headache on and off for three days.
              Which department should I start with?
            </p>
          </div>

          <div className="flex gap-2.5">
            <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-emerald-200 ring-1 ring-white/15">
              <BotMessageSquare aria-hidden="true" className="size-4" />
            </span>
            <div className="max-w-[88%] space-y-3 rounded-2xl rounded-tl-md bg-white/10 px-4 py-3 leading-relaxed text-emerald-50/90 ring-1 ring-white/10">
              <p>
                Thanks for sharing. Recurring headaches are often assessed by a
                neurologist, so{" "}
                <span className="font-semibold text-white">Neurology</span> may
                be a good place to start.
              </p>
              <p className="text-xs leading-relaxed text-emerald-100/70">
                This is general guidance, not a diagnosis. Seek urgent care for
                sudden severe pain, weakness, confusion, or vision changes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pl-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-semibold text-emerald-100 ring-1 ring-emerald-300/25">
              <Stethoscope aria-hidden="true" className="size-3.5" />
              Suggested: Neurology
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-emerald-50/85 ring-1 ring-white/10">
              <CheckCircle2
                aria-hidden="true"
                className="size-3.5 text-emerald-300"
              />
              Next: Book a consultation
            </span>
          </div>
        </div>

        <div className="border-t border-white/10 px-5 py-4">
          <div
            aria-hidden="true"
            className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2.5 text-xs text-emerald-100/50"
          >
            <span className="flex-1">Describe how you&apos;re feeling…</span>
            <span className="inline-flex size-8 items-center justify-center rounded-full bg-emerald-500/70 text-white">
              <ArrowUpRight className="size-4" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
