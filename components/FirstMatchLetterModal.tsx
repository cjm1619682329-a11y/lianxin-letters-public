"use client";

import { MailOpen } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BRAND_SUBTITLE } from "@/lib/constants/brand";
import {
  FIRST_MATCH_LETTER_BUTTON,
  FIRST_MATCH_LETTER_CLOSING,
  FIRST_MATCH_LETTER_FOOTNOTE,
  FIRST_MATCH_LETTER_PARAGRAPHS,
  FIRST_MATCH_LETTER_TITLE
} from "@/lib/constants/firstMatchLetter";

interface FirstMatchLetterModalProps {
  open: boolean;
  onConfirm: () => void;
}

export function FirstMatchLetterModal({ open, onConfirm }: FirstMatchLetterModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-campus-ink/45 px-4 py-6 backdrop-blur-[2px]">
      <style>
        {`
          @keyframes lianxin-letter-fade {
            from { opacity: 0; }
            to { opacity: 1; }
          }

          @keyframes lianxin-letter-rise {
            from { opacity: 0; transform: translateY(18px) scale(0.97); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }

          @keyframes lianxin-letter-slide {
            from { opacity: 0; transform: translateY(26px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}
      </style>
      <div className="relative w-full max-w-2xl" style={{ animation: "lianxin-letter-fade 180ms ease-out" }}>
        <div className="absolute inset-x-8 top-3 h-20 rounded-t-[32px] bg-gradient-to-br from-amber-50 via-stone-50 to-emerald-50 shadow-[0_16px_50px_rgba(20,44,35,0.16)]" />
        <section
          className="relative max-h-[88vh] overflow-y-auto rounded-[28px] border border-white/85 bg-[#fffaf0]/98 p-5 shadow-[0_28px_90px_rgba(20,44,35,0.24)] backdrop-blur-xl sm:p-7"
          role="dialog"
          aria-modal="true"
          aria-labelledby="first-match-letter-title"
          style={{ animation: "lianxin-letter-rise 260ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(circle_at_18%_20%,rgba(252,211,77,0.22),transparent_30%),linear-gradient(135deg,rgba(255,255,255,0.86),rgba(236,253,245,0.38))]" />
          <div className="relative space-y-5" style={{ animation: "lianxin-letter-slide 340ms ease-out 90ms both" }}>
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-campus-mist text-campus-pine shadow-sm">
                <MailOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-800">{BRAND_SUBTITLE}</p>
                <h2 id="first-match-letter-title" className="mt-2 text-2xl font-semibold tracking-normal text-emerald-950 sm:text-3xl">
                  {FIRST_MATCH_LETTER_TITLE}
                </h2>
              </div>
            </div>

            <div className="space-y-4 rounded-[22px] border border-amber-100/90 bg-stone-50/95 p-4 text-base leading-8 text-stone-800 shadow-inner sm:p-5">
              {FIRST_MATCH_LETTER_PARAGRAPHS.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              <p className="rounded-ui border border-amber-100 bg-white/95 px-4 py-3 font-semibold text-emerald-950 shadow-sm">{FIRST_MATCH_LETTER_CLOSING}</p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-slate-500">{FIRST_MATCH_LETTER_FOOTNOTE}</p>
              <Button className="w-full bg-campus-pine text-white hover:bg-campus-ink sm:w-auto" onClick={onConfirm}>
                {FIRST_MATCH_LETTER_BUTTON}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}