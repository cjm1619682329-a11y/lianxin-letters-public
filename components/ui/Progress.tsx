import { cn } from "@/lib/utils/cn";

interface ProgressProps {
  value: number;
  label?: string;
  className?: string;
}

export function Progress({ value, label, className }: ProgressProps) {
  const normalized = Math.max(0, Math.min(100, value));

  return (
    <div className={cn("space-y-2", className)}>
      {label ? <div className="text-sm text-slate-600">{label}</div> : null}
      <div className="h-2 overflow-hidden rounded-full bg-emerald-50">
        <div className="h-full rounded-full bg-campus-lake transition-all" style={{ width: `${normalized}%` }} />
      </div>
    </div>
  );
}
