import { cn } from "@/lib/utils/cn";

interface SoftCampusBackgroundProps {
  className?: string;
}

export function SoftCampusBackground({ className }: SoftCampusBackgroundProps) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="absolute inset-0 bg-[linear-gradient(135deg,#f7fbf8_0%,#fff8ed_48%,#eef7f0_100%)]" />
      <div className="absolute -left-24 top-[-120px] hidden h-80 w-80 rounded-full bg-emerald-200/35 blur-3xl sm:block" />
      <div className="absolute right-[-96px] top-24 hidden h-96 w-96 rounded-full bg-amber-200/30 blur-3xl sm:block" />
      <div className="absolute bottom-[-140px] left-1/3 hidden h-96 w-96 rounded-full bg-lime-100/45 blur-3xl sm:block" />
      <div className="absolute inset-0 opacity-[0.16] [background-image:radial-gradient(circle_at_1px_1px,rgba(47,111,94,0.18)_1px,transparent_0)] [background-size:22px_22px]" />
    </div>
  );
}