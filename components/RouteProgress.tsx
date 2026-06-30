"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

function isModifiedClick(event: MouseEvent) {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
}

function shouldShowProgress(anchor: HTMLAnchorElement) {
  const href = anchor.getAttribute("href");

  if (!href || href.startsWith("#") || anchor.target === "_blank" || anchor.hasAttribute("download")) {
    return false;
  }

  const nextUrl = new URL(href, window.location.href);
  const currentUrl = new URL(window.location.href);

  if (nextUrl.origin !== currentUrl.origin) {
    return false;
  }

  return nextUrl.pathname !== currentUrl.pathname || nextUrl.search !== currentUrl.search;
}

export function RouteProgress() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const hideTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (isModifiedClick(event)) return;

      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(target instanceof HTMLAnchorElement) || !shouldShowProgress(target)) return;

      window.clearTimeout(hideTimerRef.current);
      setVisible(true);
      hideTimerRef.current = window.setTimeout(() => setVisible(false), 5000);
    }

    document.addEventListener("click", handleClick, true);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  useEffect(() => {
    window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => setVisible(false), 160);
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-x-0 top-0 z-[200] transition-opacity duration-150 ${visible ? "opacity-100" : "opacity-0"}`}
    >
      <div className="h-1 overflow-hidden bg-emerald-50">
        <div className="h-full w-full origin-left animate-[route-progress_1.15s_ease-in-out_infinite] bg-campus-pine" />
      </div>
      <div className="mx-auto mt-2 flex max-w-6xl justify-end px-4">
        <span className="rounded-full border border-emerald-100 bg-white/95 px-3 py-1 text-xs font-semibold text-campus-pine shadow-sm">
          正在打开...
        </span>
      </div>
    </div>
  );
}
