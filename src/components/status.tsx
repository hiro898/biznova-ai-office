import type { AgentStatus } from "@/lib/types";

/** SPEC §3: 稼働中 = アクセント、承認待ち = #F5B547、待機中・一時停止 = #8A97A8 */
export const AGENT_STATUS: Record<AgentStatus, { label: string; color: string }> = {
  run: { label: "稼働中", color: "var(--color-accent)" },
  wait: { label: "承認待ち", color: "var(--color-approve)" },
  idle: { label: "待機中", color: "var(--color-sub)" },
  pause: { label: "一時停止", color: "var(--color-sub)" },
};

export function StatusPill({ status }: { status: AgentStatus }) {
  const s = AGENT_STATUS[status];
  return (
    <span
      className="flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11px]"
      style={{ color: s.color, background: `color-mix(in oklab, ${s.color} 12%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${s.color} 35%, transparent)` }}
    >
      <span className={`size-1.5 rounded-full ${status === "run" ? "animate-pulse-ring" : ""}`} style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

/** AI社員のアバター（稼働中は光の輪が回る） */
export function AgentOrb({ name, status, size = 40 }: { name: string; status: AgentStatus; size?: number }) {
  const live = status === "run";
  return (
    <span className="relative inline-flex flex-none items-center justify-center" style={{ width: size, height: size }}>
      {live && (
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin-slow rounded-full"
          style={{ background: "conic-gradient(from 0deg, transparent 0 40%, var(--color-accent-3), var(--color-accent), var(--color-accent-2), transparent 95%)" }}
        />
      )}
      <span
        className="absolute inset-[2px] flex items-center justify-center rounded-full font-display text-[10px] font-bold tracking-wider text-link-hi"
        style={{
          background: live
            ? "radial-gradient(circle at 30% 25%, #243a66, #0d1526 70%)"
            : "radial-gradient(circle at 30% 25%, #1b2840, #0d1526 70%)",
          boxShadow: live ? "none" : "inset 0 0 0 1px rgb(148 170 210 / 0.18)",
        }}
      >
        {name}
      </span>
    </span>
  );
}
