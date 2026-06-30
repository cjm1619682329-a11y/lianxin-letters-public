"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { useState } from "react";
import { BRAND_SUBTITLE } from "@/lib/constants/brand";
import { cn } from "@/lib/utils/cn";

interface CampusImagePanelProps {
  src: string;
  title: string;
  subtitle: string;
  className?: string;
  contentClassName?: string;
  imageClassName?: string;
  sizes?: string;
  children?: ReactNode;
}

export function CampusImagePanel({
  src,
  title,
  subtitle,
  className,
  contentClassName,
  imageClassName,
  sizes = "(min-width: 1024px) 55vw, 100vw",
  children
}: CampusImagePanelProps) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cn(
        "relative min-h-[420px] overflow-hidden rounded-ui bg-[radial-gradient(circle_at_15%_20%,rgba(252,196,126,0.5),transparent_32%),linear-gradient(135deg,#315f45,#73966b_54%,#fff0d2)]",
        className
      )}
    >
      {!failed ? (
        <Image
          src={src}
          alt="山东理工大学校园图片预留位置"
          fill
          sizes={sizes}
          className={cn("object-cover brightness-[0.92] saturate-[1.04]", imageClassName)}
          priority
          onError={() => setFailed(true)}
        />
      ) : null}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(38,63,43,0.18)_0%,rgba(36,73,51,0.36)_48%,rgba(20,44,35,0.82)_100%)]" />
      <div className={cn("absolute inset-x-0 bottom-0 p-8 text-white", contentClassName)}>
        <p className="mb-3 text-sm font-medium text-emerald-50">{BRAND_SUBTITLE}</p>
        <h1 className="max-w-lg text-3xl font-semibold leading-tight tracking-normal md:text-4xl">{title}</h1>
        <p className="mt-4 max-w-md text-base leading-7 text-emerald-50">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}
