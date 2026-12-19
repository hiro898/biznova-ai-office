"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  {
    href: "/",
    label: "オフィス",
    icon: (
      <>
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" />
      </>
    ),
  },
  {
    href: "/agents",
    label: "AI社員",
    icon: (
      <>
        <circle cx="9" cy="8" r="4" />
        <path d="M2 21c0-4 3-6 7-6s7 2 7 6" />
        <path d="M17 4a4 4 0 0 1 0 8" />
      </>
    ),
  },
  { href: "/log", label: "活動ログ", icon: <path d="M4 6h16M4 12h16M4 18h10" /> },
  {
    href: "/settings/integrations",
    label: "連携",
    icon: (
      <>
        <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
        <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
      </>
    ),
  },
];

/** 左メニュー。スマホ幅では上に回って横並びになる（SPEC §3） */
export function Nav() {
  const path = usePathname();
  return (
    <nav
      aria-label="メインメニュー"
      className="flex gap-1 border-b border-white/[0.06] bg-[rgb(8_11_17/0.4)] px-4 py-3 backdrop-blur-xl md:sticky md:top-[65px] md:h-[calc(100vh-65px)] md:w-[220px] md:shrink-0 md:flex-col md:border-r md:border-b-0 md:py-6"
    >
      {ITEMS.map((it) => {
        const active = it.href === "/" ? path === "/" : path.startsWith(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-[13px] whitespace-nowrap sm:gap-2.5 sm:px-3.5 sm:text-sm font-medium no-underline transition-colors md:flex-none md:justify-start ${
              active
                ? "bg-gradient-to-r from-accent/20 to-accent-2/10 text-ink ring-1 ring-accent/25 hover:text-ink"
                : "text-ink-4 hover:bg-white/[0.04] hover:text-ink"
            }`}
          >
            {active && <span aria-hidden="true" className="absolute top-2.5 bottom-2.5 left-0 hidden w-[3px] rounded-full bg-gradient-to-b from-accent-3 to-accent-2 md:block" />}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={active ? "text-link" : undefined}>
              {it.icon}
            </svg>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
