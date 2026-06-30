import Image from "next/image";
import { cn } from "@/lib/utils/cn";

interface UserAvatarProps {
  name: string;
  photoUrl?: string;
  visible?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
}

const passthroughImageLoader = ({ src }: { src: string }) => src;

const sizeClasses = {
  sm: "h-10 w-10 text-base ring-2",
  md: "h-16 w-16 text-2xl ring-4",
  lg: "h-20 w-20 text-3xl ring-4"
};

const imageSizes = {
  sm: 40,
  md: 64,
  lg: 80
};

function getInitial(name: string): string {
  const normalized = name.trim();
  return normalized ? Array.from(normalized)[0] : "莲";
}

export function UserAvatar({ name, photoUrl, visible, className, size = "md" }: UserAvatarProps) {
  const dimension = imageSizes[size];
  const baseClass = cn("shrink-0 rounded-full object-cover ring-emerald-50", sizeClasses[size], className);

  if (photoUrl && visible) {
    return (
      <Image
        src={photoUrl}
        alt={`${name || "同学"} 的头像`}
        width={dimension}
        height={dimension}
        loader={passthroughImageLoader}
        unoptimized
        className={baseClass}
      />
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-full bg-gradient-to-br from-emerald-50 via-stone-50 to-amber-50 font-semibold text-campus-pine shadow-sm ring-emerald-50",
        sizeClasses[size],
        className
      )}
      aria-label={`${name || "同学"} 的默认头像`}
    >
      {getInitial(name)}
    </div>
  );
}
