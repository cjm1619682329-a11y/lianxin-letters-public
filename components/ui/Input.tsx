import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-ui border border-emerald-100 bg-white px-3 text-sm text-campus-ink outline-none transition placeholder:text-slate-400 focus:border-campus-lake focus:ring-4 focus:ring-emerald-100",
        className
      )}
      {...props}
    />
  );
}
