"use client";

import { CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface ToastProps {
  message?: string;
  tone?: "success" | "info";
}

export function Toast({ message, tone = "info" }: ToastProps) {
  if (!message) {
    return null;
  }

  const Icon = tone === "success" ? CheckCircle2 : Info;

  return (
    <div
      className={cn(
        "fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-ui px-4 py-3 text-sm shadow-soft",
        tone === "success" ? "bg-emerald-600 text-white" : "bg-campus-ink text-white"
      )}
    >
      <Icon className="h-4 w-4" />
      {message}
    </div>
  );
}
