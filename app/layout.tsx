import type { Metadata } from "next";
import { BetaNotice } from "@/components/BetaNotice";
import { RouteProgress } from "@/components/RouteProgress";
import { BRAND_NAME, BRAND_SUBTITLE } from "@/lib/constants/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND_NAME} | ${BRAND_SUBTITLE}`,
  description: "山理工学生专属的校园来信匹配 MVP"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body><RouteProgress /><BetaNotice />{children}</body>
    </html>
  );
}