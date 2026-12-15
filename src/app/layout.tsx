import type { Metadata } from "next";
import "./globals.css";

// 指示や承認の直後に after() で AI の作業を続けるので、関数の実行時間を長めにとる（Vercel Hobby の上限は300秒）
export const maxDuration = 300;

export const metadata: Metadata = {
  title: "BIZNOVA AIオフィス",
  description: "AI社員が部署ごとに働く、会社経営のためのWebアプリ",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Noto+Sans+JP:wght@400;500;700&display=swap"
        />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
