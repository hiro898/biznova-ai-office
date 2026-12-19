import Link from "next/link";
import { signOut } from "@/app/actions";
import { Logo } from "./Logo";

export function Header(props: { companyName: string; displayName: string; runningCount: number; approvalCount: number }) {
  const live = props.runningCount > 0;
  return (
    <header className="z-30 md:sticky md:top-0 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] bg-[rgb(8_11_17/0.62)] px-4 py-3 backdrop-blur-xl sm:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <Logo />
        <span className="font-display text-xl font-bold tracking-[0.14em]">BIZNOVA</span>
        <span className="hidden rounded-md border border-accent/30 bg-accent/10 px-1.5 py-0.5 font-display text-[10px] font-bold tracking-[0.12em] text-link sm:inline">AI</span>
        <span className="truncate border-l border-line pl-3 text-[13px] text-sub">{props.companyName} 本社オフィス</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs text-ink-3">
          <span className={`size-2 rounded-full ${live ? "animate-pulse-ring bg-accent text-accent" : "bg-sub"}`} />
          AI社員 {props.runningCount}名 稼働中
        </span>
        <Link
          href="/#approvals"
          aria-label={`通知を見る（承認待ち ${props.approvalCount}件）`}
          className="relative flex size-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-ink-3 transition-colors hover:bg-white/[0.06] hover:text-ink"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
          </svg>
          {props.approvalCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-approve px-[5px] text-[11px] font-bold text-approve-ink shadow-[0_0_12px_rgb(245_181_71/0.5)]">
              {props.approvalCount}
            </span>
          )}
        </Link>
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-accent-3/30 via-accent/30 to-accent-2/30 text-[11px] font-bold text-link-hi ring-1 ring-white/10">
            CEO
          </span>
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
