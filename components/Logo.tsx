"use client";

import Image from "next/image";
import { useState } from "react";
import { BRAND_AVATAR, BRAND_NAME, BRAND_SUBTITLE } from "@/lib/constants/brand";

interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const avatarClass = compact ? "h-10 w-10" : "h-12 w-12";
  const fallbackTextClass = compact ? "text-sm" : "text-base";

  return (
    <div className={compact ? "flex items-center gap-3" : "flex items-center gap-3.5"}>
      {!imageFailed ? (
        <Image
          src={BRAND_AVATAR}
          alt="莲心来信头像"
          width={compact ? 40 : 48}
          height={compact ? 40 : 48}
          className={`${avatarClass} rounded-full bg-white object-cover shadow-sm ring-1 ring-white/80`}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div className={`${avatarClass} flex items-center justify-center rounded-full bg-campus-pine ${fallbackTextClass} font-semibold text-white`}>
          山
        </div>
      )}
      <div>
        <div className="font-semibold text-campus-ink">{BRAND_NAME}</div>
        {!compact ? <div className="text-xs text-slate-500">{BRAND_SUBTITLE}</div> : null}
      </div>
    </div>
  );
}