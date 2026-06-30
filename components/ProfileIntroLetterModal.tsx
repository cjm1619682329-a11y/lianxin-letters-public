"use client";

import { MailOpen } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BRAND_SUBTITLE } from "@/lib/constants/brand";

export const PROFILE_INTRO_LETTER_STORAGE_KEY = "lianxin_profile_intro_letter_seen";

const PROFILE_INTRO_LETTER_BODY =
  "接下来的内容填写都会影响最终的匹配结果，大家都希望对方能够秉持着真诚的态度走近对方而不是随随便便，我希望在这个操蛋的快餐式恋爱时代，校园不应被污染，所以请让我们慢一些认真思考自己想要的到底是什么。";

interface ProfileIntroLetterModalProps {
  open: boolean;
  onConfirm: () => void;
}

export function ProfileIntroLetterModal({ open, onConfirm }: ProfileIntroLetterModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-campus-ink/42 px-4 py-6 backdrop-blur-[2px]">
      <style>
        {`
          @keyframes lianxin-profile-letter-fade {
            from { opacity: 0; }
            to { opacity: 1; }
          }

          @keyframes lianxin-profile-letter-rise {
            from { opacity: 0; transform: translateY(18px) scale(0.97); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }

          @keyframes lianxin-profile-letter-slide {
            from { opacity: 0; transform: translateY(22px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}
      </style>
      <div className="relative w-full max-w-xl" style={{ animation: "lianxin-profile-letter-fade 180ms ease-out" }}>
        <div className="absolute inset-x-10 top-4 h-20 rounded-t-[30px] bg-gradient-to-br from-amber-50 via-stone-50 to-emerald-50 shadow-[0_16px_50px_rgba(20,44,35,0.16)]" />
        <section
          className="relative max-h-[88vh] overflow-y-auto rounded-[28px] border border-white/85 bg-[#fffaf0]/98 p-5 shadow-[0_28px_90px_rgba(20,44,35,0.24)] backdrop-blur-xl sm:p-7"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-intro-letter-title"
          style={{ animation: "lianxin-profile-letter-rise 260ms cubic-bezier(0.22, 1, 0.36, 1)" }}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(circle_at_18%_20%,rgba(252,211,77,0.2),transparent_30%),linear-gradient(135deg,rgba(255,255,255,0.88),rgba(236,253,245,0.4))]" />
          <div className="relative space-y-5" style={{ animation: "lianxin-profile-letter-slide 340ms ease-out 90ms both" }}>
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-campus-mist text-campus-pine shadow-sm">
                <MailOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-800">{BRAND_SUBTITLE}</p>
                <h2 id="profile-intro-letter-title" className="mt-2 text-2xl font-semibold tracking-normal text-emerald-950 sm:text-3xl">
                  注意
                </h2>
              </div>
            </div>

            <div className="rounded-[22px] border border-amber-100/90 bg-stone-50/95 p-4 text-base leading-8 text-stone-800 shadow-inner sm:p-5">
              <p>{PROFILE_INTRO_LETTER_BODY}</p>
            </div>

            <div className="flex justify-end">
              <Button className="w-full bg-campus-pine text-white hover:bg-campus-ink sm:w-auto" onClick={onConfirm}>
                我已知晓
              </Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
