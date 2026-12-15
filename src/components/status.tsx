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
      className="shrink-0 rounded-full border px-2.5 py-[3px] text-[11px]"
      style={{ color: s.color, borderColor: s.color }}
    >
      {s.label}
    </span>
  );
}
