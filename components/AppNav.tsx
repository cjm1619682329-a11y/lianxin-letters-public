"use client";

import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/Button";

const FEEDBACK_EMAIL = "3628842458@qq.com";

const links = [
  { href: "/profile", label: "资料" },
  { href: "/mbti", label: "MBTI" },
  { href: "/preferences", label: "偏好" },
  { href: "/match", label: "本周匹配" },
  { href: "/account", label: "个人中心" },
  { href: "/admin", label: "后台" }
];

export function AppNav() {
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-emerald-100 bg-white/90 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:px-4">
          <Link href="/" aria-label="回到首页" className="min-w-0">
            <Logo compact />
          </Link>
          <div className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-ui px-3 py-2 text-sm text-slate-600 transition hover:bg-campus-mist hover:text-campus-ink"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <Link href="/login">
              <Button className="min-h-9 px-3">
                <span className="sm:hidden">登录</span>
                <span className="hidden sm:inline">学生邮箱登录</span>
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="min-h-9 rounded-ui border border-emerald-100 bg-white/80 px-3 text-sm font-semibold text-campus-pine transition hover:border-emerald-200 hover:bg-campus-mist hover:text-campus-ink"
            >
              建议反馈
            </button>
          </div>
        </nav>
      </header>

      {feedbackOpen ? (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-emerald-950/20 px-4 py-6 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="nav-feedback-title"
        >
          <div className="w-full max-w-xs rounded-2xl border border-emerald-100 bg-stone-50 p-5 text-center shadow-xl sm:max-w-sm">
            <h2 id="nav-feedback-title" className="text-lg font-semibold text-campus-ink">建议反馈邮箱</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">内测反馈请说明你在哪个页面遇到问题，可反馈登录、资料、MBTI、偏好、页面文案或 bug。</p>
            <p className="mt-4 rounded-ui border border-emerald-100 bg-white px-4 py-3 text-base font-semibold text-campus-pine break-all">{FEEDBACK_EMAIL}</p>
            <button
              type="button"
              onClick={() => setFeedbackOpen(false)}
              className="mt-5 inline-flex min-h-10 items-center justify-center rounded-ui bg-campus-pine px-5 text-sm font-semibold text-white transition hover:bg-campus-ink"
            >
              我知道了
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

