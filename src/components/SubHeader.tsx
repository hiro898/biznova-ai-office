import Link from "next/link";
import { Logo } from "./Logo";

/** 詳細画面の上の帯（戻るボタン・ロゴ・画面名） */
export function SubHeader({ backHref, backLabel, title }: { backHref: string; backLabel: string; title: string }) {
  return (
    <header className="z-30 flex flex-wrap items-center gap-4 border-b border-white/[0.06] bg-[rgb(8_11_17/0.62)] px-4 py-3 backdrop-blur-xl md:sticky md:top-0 sm:px-7">
      <Link href={backHref} className="ai-btn-ghost min-h-10 px-3.5 text-[13px]">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
        {backLabel}
      </Link>
      <Logo size={22} />
      <span className="font-display text-base font-bold tracking-[0.14em]">BIZNOVA</span>
      <span className="border-l border-line pl-3 text-[13px] text-sub">{title}</span>
    </header>
  );
}
