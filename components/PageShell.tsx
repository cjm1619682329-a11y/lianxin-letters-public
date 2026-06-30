import type { ReactNode } from "react";
import { AppNav } from "@/components/AppNav";
import { SiteFooter } from "@/components/SiteFooter";
import { SoftCampusBackground } from "@/components/SoftCampusBackground";
import { cn } from "@/lib/utils/cn";

interface PageShellProps {
  children: ReactNode;
  maxWidth?: string;
  className?: string;
  mainClassName?: string;
  withFooter?: boolean;
}

export function PageShell({
  children,
  maxWidth = "max-w-6xl",
  className,
  mainClassName,
  withFooter = true
}: PageShellProps) {
  return (
    <div className={cn("relative min-h-screen overflow-hidden text-campus-ink", className)}>
      <SoftCampusBackground />
      <div className="relative z-10 flex min-h-screen flex-col">
        <AppNav />
        <main className={cn("mx-auto w-full px-4 py-10", maxWidth, mainClassName)}>{children}</main>
        {withFooter ? <SiteFooter /> : null}
      </div>
    </div>
  );
}