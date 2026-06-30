import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: ReactNode;
}

const variants: Record<ButtonVariant, string> = {
  primary: "bg-campus-pine text-white hover:bg-campus-ink",
  secondary: "bg-campus-mist text-campus-ink hover:bg-emerald-100",
  ghost: "bg-transparent text-campus-ink hover:bg-campus-mist",
  danger: "bg-rose-50 text-rose-700 hover:bg-rose-100"
};

export function Button({ variant = "primary", className, children, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex min-h-10 max-w-full items-center justify-center gap-2 rounded-ui px-4 py-2 text-center text-sm font-medium leading-5 transition disabled:cursor-not-allowed disabled:opacity-50 [&>svg]:shrink-0",
        "active:translate-y-px disabled:active:translate-y-0",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
