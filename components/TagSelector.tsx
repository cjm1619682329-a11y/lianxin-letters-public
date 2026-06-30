"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface TagSelectorProps {
  options: readonly string[];
  value: string[];
  onChange: (value: string[]) => void;
  max?: number;
}

export function TagSelector({ options, value, onChange, max }: TagSelectorProps) {
  function toggle(option: string) {
    if (value.includes(option)) {
      onChange(value.filter((item) => item !== option));
      return;
    }

    if (max && value.length >= max) {
      return;
    }

    onChange([...value, option]);
  }

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = value.includes(option);
        return (
          <button
            type="button"
            key={option}
            onClick={() => toggle(option)}
            className={cn(
              "inline-flex min-h-9 items-center gap-1 rounded-full border px-3 py-1.5 text-sm transition",
              selected
                ? "border-campus-pine bg-campus-pine text-white"
                : "border-emerald-100 bg-white text-slate-700 hover:bg-campus-mist"
            )}
          >
            {selected ? <Check className="h-3.5 w-3.5" /> : null}
            {option}
          </button>
        );
      })}
    </div>
  );
}
