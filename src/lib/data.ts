import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { ActivityLog, Agent, AgentStatus, Company, Department, Task } from "@/lib/types";

export interface Session {
  userId: string;
  email: string;
  displayName: string;
  role: "owner" | "member";
  company: Company;
}

/** ログイン中のユーザーと所属会社。会社がなければ初回設定へ送る。 */
export const requireSession = cache(async (): Promise<Session> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims) redirect("/login");

  const { data: member } = await supabase
    .from("members")
    .select("role, display_name, companies(*)")
    .eq("user_id", claims.sub)
    .limit(1)
    .maybeSingle();
  if (!member || !member.companies) redirect("/onboarding");

  return {
    userId: claims.sub,
    email: (claims.email as string) ?? "",
    displayName: member.display_name || "CEO",
    role: member.role as Session["role"],
    company: member.companies as unknown as Company,
  };
});

export interface DeptView {
  id: string;
  code: string;
  name: string;
  agentId: string;
  agent: string;
  agentDescription: string;
  status: AgentStatus;
  task: string;
  progress: number;
  todo: string[];
}

export interface ApprovalView {
  id: string;
  title: string;
  from: string;
}

export interface OfficeData {
  depts: DeptView[];
  approvals: ApprovalView[];
  doneCount: number;
  runningCount: number;
  hasActiveWork: boolean;
}

/** オフィス画面（とAI社員・活動ログ画面の共通部分）に必要なデータ */
export async function getOfficeData(): Promise<OfficeData> {
  const supabase = await createClient();
  const [deptsRes, agentsRes, tasksRes, approvalsRes, doneRes] = await Promise.all([
    supabase.from("departments").select("*").order("sort"),
    supabase.from("agents").select("*"),
    supabase
      .from("tasks")
      .select("*")
      .in("status", ["queued", "running", "awaiting_approval", "failed"])
      .order("created_at"),
    supabase
      .from("approvals")
      .select("id, created_at, deliverables!inner(title, tasks!inner(agent_id))")
      .eq("decision", "pending")
      .order("created_at"),
    supabase.from("tasks").select("id", { count: "exact", head: true }).eq("status", "done"),
  ]);

  const departments = (deptsRes.data ?? []) as Department[];
  const agents = (agentsRes.data ?? []) as Agent[];
  const tasks = (tasksRes.data ?? []) as Task[];

  const depts: DeptView[] = departments.map((d) => {
    const agent = agents.find((a) => a.department_id === d.id);
    const mine = tasks.filter((t) => t.agent_id === agent?.id);
    const running = mine.find((t) => t.status === "running");
    const waiting = mine.find((t) => t.status === "awaiting_approval");
    const failed = mine.filter((t) => t.status === "failed").at(-1);
    const queued = mine.filter((t) => t.status === "queued");
    const status = agent?.status ?? "idle";

    let task = "次の指示を待っています";
    let progress = 0;
    if (running) {
      task = `${running.instruction}（進行中）`;
      progress = running.progress;
    } else if (waiting) {
      task = `${waiting.instruction}（承認待ち）`;
      progress = 100;
    } else if (queued.length && status === "pause") {
      task = "一時停止中";
    } else if (failed) {
      task = `前回の作業は失敗しました：${failed.instruction}`;
    }

    return {
      id: d.id,
      code: d.code,
      name: d.name,
      agentId: agent?.id ?? "",
      agent: agent?.name ?? "—",
      agentDescription: agent?.description ?? "",
      status,
      task,
      progress,
      todo: queued.map((t) => t.instruction),
    };
  });

  type ApprovalRow = { id: string; deliverables: { title: string; tasks: { agent_id: string } } };
  const approvals: ApprovalView[] = ((approvalsRes.data ?? []) as unknown as ApprovalRow[]).map((a) => {
    const dept = depts.find((d) => d.agentId === a.deliverables.tasks.agent_id);
    return { id: a.id, title: a.deliverables.title, from: dept ? `${dept.name} · ${dept.agent}` : "" };
  });

  return {
    depts,
    approvals,
    doneCount: doneRes.count ?? 0,
    runningCount: agents.filter((a) => a.status === "run").length,
    hasActiveWork: tasks.some((t) => t.status === "queued" || t.status === "running"),
  };
}

export async function getActivityLog(limit = 100): Promise<ActivityLog[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("activity_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as ActivityLog[];
}
