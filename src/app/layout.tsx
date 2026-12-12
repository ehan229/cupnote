import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CupNote · 纸上饮品单",
  description:
    "想记就记的个人饮品手账与纸质菜单图鉴，支持自制/店里记录、AI 水彩插画贴纸与私密好友圈。",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "CupNote",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#F6EAD6",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-dvh antialiased selection:bg-[#b93829]/15 selection:text-[#2b2119]">
        {children}
      </body>
    </html>
  );
}
