import Link from "next/link";
import { UNOFFICIAL_NOTICE } from "@/lib/constants/sdut";

export function SiteFooter() {
  return (
    <footer className="border-t border-emerald-100 bg-white/75">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-slate-600 md:flex-row md:items-center md:justify-between">
        <p className="max-w-3xl leading-6">{UNOFFICIAL_NOTICE}</p>
        <div className="flex gap-4">
          <Link className="hover:text-campus-pine" href="/privacy">
            隐私政策
          </Link>
          <Link className="hover:text-campus-pine" href="/rules">
            社区规则
          </Link>
        </div>
      </div>
    </footer>
  );
}
