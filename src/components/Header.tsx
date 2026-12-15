import Link from "next/link";
import { signOut } from "@/app/actions";
import { Logo } from "./Logo";

export function Header(props: { companyName: string; displayName: string; runningCount: number; approvalCount: number }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line-soft bg-chrome px-4 py-3.5 sm:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <Logo />
        <span className="font-display text-xl font-bold tracking-[0.14em]">BIZNOVA</span>
        <span className="truncate border-l border-line pl-3 text-[13px] text-sub">{props.companyName} 本社オフィス</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs text-ink-3">
          <span className="size-2 rounded-full bg-accent" />
          AI社員 {props.runningCount}名 稼働中
        </span>
        <Link
          href="/#approvals"
          aria-label={`通知を見る（承認待ち ${props.approvalCount}件）`}
          className="relative flex size-11 items-center justify-center rounded-[10px] border border-line bg-[#111823] text-ink-3 hover:text-ink"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
          </svg>
          {props.approvalCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-approve px-[5px] text-[11px] font-bold text-approve-ink">
              {props.approvalCount}
            </span>
          )}
        </Link>
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-[#1C2A44] text-xs font-bold text-link-hi">CEO</span>
          <span className="hidden text-[13px] sm:inline">{props.displayName}</span>
          <form action={signOut}>
            <button type="submit" className="min-h-9 rounded-lg px-2 text-xs text-sub hover:text-ink">
              ログアウト
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
