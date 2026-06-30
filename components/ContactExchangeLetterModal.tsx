"use client";

import { MailOpen } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BRAND_SUBTITLE } from "@/lib/constants/brand";

interface ContactExchangeLetterModalProps {
  open: boolean;
  candidateOpeningLine?: string;
  candidateEmail?: string;
  onClose: () => void;
}

export function ContactExchangeLetterModal({ open, candidateOpeningLine, candidateEmail, onClose }: ContactExchangeLetterModalProps) {
  if (!open) return null;

  const candidateLine = candidateOpeningLine?.trim() || "TA 还没有留下第一句话，但你们可以通过校园邮箱慢慢开始联系。";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-campus-ink/35 px-4 py-6 backdrop-blur-[2px]">
      <style>
        {`
          @keyframes lianxin-contact-letter-fade {
            from { opacity: 0; }
            to { opacity: 1; }
          }

          @keyframes lianxin-contact-letter-rise {
            from { opacity: 0; transform: translateY(18px) scale(0.97); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }

          @keyframes lianxin-contact-letter-petal {
            from { opacity: 0; transform: translateY(8px) rotate(-10deg); }
            to { opacity: 1; transform: translateY(0) rotate(0deg); }
          }
        `}
      </style>
      <section
        className="relative w-full max-w-xl overflow-hidden rounded-[30px] border border-white/80 bg-[#fffaf2]/98 p-5 shadow-[0_28px_90px_rgba(51,71,61,0.22),0_0_0_1px_rgba(255,255,255,0.55)] backdrop-blur-xl sm:p-7"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-exchange-letter-title"
        style={{ animation: "lianxin-contact-letter-rise 260ms cubic-bezier(0.22, 1, 0.36, 1)" }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_12%,rgba(253,230,138,0.22),transparent_27%),radial-gradient(circle_at_86%_18%,rgba(187,247,208,0.28),transparent_26%),linear-gradient(135deg,rgba(255,255,255,0.9),rgba(255,247,237,0.48))]" />
        <div className="pointer-events-none absolute -right-7 top-8 h-24 w-24 rounded-full bg-pink-50/50 blur-2xl" />
        <div className="pointer-events-none absolute -left-8 bottom-8 h-28 w-28 rounded-full bg-emerald-100/42 blur-2xl" />

        <div aria-hidden="true" className="pointer-events-none absolute -left-2 -top-2 h-24 w-24 opacity-70" style={{ animation: "lianxin-contact-letter-petal 420ms ease-out 80ms both" }}>
          <span className="absolute left-8 top-4 h-5 w-3 rounded-full bg-amber-50/95 shadow-[0_0_14px_rgba(253,230,138,0.35)] rotate-[-28deg]" />
          <span className="absolute left-11 top-6 h-5 w-3 rounded-full bg-pink-50/90 shadow-[0_0_12px_rgba(251,207,232,0.28)] rotate-[38deg]" />
          <span className="absolute left-7 top-9 h-5 w-3 rounded-full bg-white/90 shadow-[0_0_10px_rgba(255,255,255,0.5)] rotate-[36deg]" />
          <span className="absolute left-12 top-10 h-5 w-3 rounded-full bg-emerald-50/80 shadow-[0_0_12px_rgba(187,247,208,0.28)] rotate-[-34deg]" />
          <span className="absolute left-10 top-8 h-2.5 w-2.5 rounded-full bg-amber-100/75" />
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute right-3 top-5 h-20 w-20 opacity-65" style={{ animation: "lianxin-contact-letter-petal 460ms ease-out 130ms both" }}>
          <span className="absolute left-7 top-3 h-4 w-2.5 rounded-full bg-white/90 shadow-[0_0_12px_rgba(255,255,255,0.45)] rotate-[-18deg]" />
          <span className="absolute left-10 top-5 h-4 w-2.5 rounded-full bg-amber-50/90 shadow-[0_0_12px_rgba(253,230,138,0.25)] rotate-[42deg]" />
          <span className="absolute left-6 top-8 h-4 w-2.5 rounded-full bg-pink-50/80 shadow-[0_0_12px_rgba(251,207,232,0.24)] rotate-[30deg]" />
          <span className="absolute left-10 top-9 h-4 w-2.5 rounded-full bg-emerald-50/75 shadow-[0_0_12px_rgba(187,247,208,0.24)] rotate-[-38deg]" />
          <span className="absolute left-9 top-7 h-2 w-2 rounded-full bg-amber-100/70" />
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute bottom-5 right-7 h-24 w-24 opacity-55" style={{ animation: "lianxin-contact-letter-petal 500ms ease-out 180ms both" }}>
          <span className="absolute left-9 top-4 h-5 w-3 rounded-full bg-pink-50/75 shadow-[0_0_12px_rgba(251,207,232,0.22)] rotate-[18deg]" />
          <span className="absolute left-12 top-8 h-5 w-3 rounded-full bg-white/85 shadow-[0_0_10px_rgba(255,255,255,0.44)] rotate-[58deg]" />
          <span className="absolute left-7 top-9 h-5 w-3 rounded-full bg-amber-50/80 shadow-[0_0_12px_rgba(253,230,138,0.22)] rotate-[-42deg]" />
          <span className="absolute left-10 top-12 h-5 w-3 rounded-full bg-emerald-50/75 shadow-[0_0_12px_rgba(187,247,208,0.22)] rotate-[8deg]" />
          <span className="absolute left-10 top-9 h-2.5 w-2.5 rounded-full bg-amber-100/65" />
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute bottom-10 left-8 h-3 w-3 rounded-full bg-amber-100/45 shadow-[28px_-10px_0_rgba(236,253,245,0.55),54px_8px_0_rgba(253,242,248,0.45)]" />

        <div className="relative space-y-5" style={{ animation: "lianxin-contact-letter-fade 180ms ease-out" }}>
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-campus-pine shadow-sm ring-1 ring-emerald-100">
              <MailOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">{BRAND_SUBTITLE}</p>
              <h2 id="contact-exchange-letter-title" className="mt-2 text-2xl font-semibold tracking-normal text-emerald-950 sm:text-3xl">
                一封新的来信
              </h2>
            </div>
          </div>

          <div className="rounded-[24px] border border-stone-200/80 bg-white/90 p-4 shadow-inner sm:p-5">
            <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700">TA 的第一句话</p>
            <p className="mt-3 text-base leading-8 text-stone-800">“{candidateLine}”</p>
          </div>

          <div className="rounded-[22px] border border-emerald-100 bg-emerald-50/75 p-4">
            <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700">TA 的校园邮箱</p>
            <p className="mt-2 break-all text-base font-semibold leading-7 text-emerald-950">{candidateEmail || "对方暂未填写校园邮箱"}</p>
          </div>

          <div className="flex justify-end">
            <Button className="w-full bg-campus-pine text-white hover:bg-campus-ink sm:w-auto" onClick={onClose}>
              收好这封来信
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}