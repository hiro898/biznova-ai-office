export type AgentStatus = "idle" | "run" | "wait" | "pause";
export type Autonomy = "every" | "important" | "auto";
export type TaskStatus = "queued" | "running" | "awaiting_approval" | "done" | "rejected" | "failed";
export type Decision = "pending" | "approved" | "revise" | "rejected";

export interface Company {
  id: string;
  name: string;
  profile: string;
  kpi_sales_jpy: number | null;
  kpi_profit_jpy: number | null;
  kpi_source: "manual" | "freee";
  kpi_period: string | null;
  kpi_synced_at: string | null;
}

export interface Integration {
  id: string;
  company_id: string;
  provider: "google_drive" | "slack" | "freee";
  status: "connected" | "error";
  account_label: string;
  config: { freee_company_id?: number; companies?: { id: number; name: string }[]; team_id?: string };
  last_error: string | null;
  connected_at: string;
}

export interface Department {
  id: string;
  company_id: string;
  code: string;
  name: string;
  sort: number;
  keywords: string[];
}

export interface Agent {
  id: string;
  department_id: string;
  company_id: string;
  name: string;
  description: string;
  system_prompt: string;
  autonomy: Autonomy;
  tools: Record<string, boolean>;
  monthly_budget_jpy: number;
  status: AgentStatus;
  paused_reason: "user" | "budget" | null;
}

export interface Task {
  id: string;
  agent_id: string;
  company_id: string;
  instruction: string;
  status: TaskStatus;
  progress: number;
  error: string | null;
  attempts: number;
  created_by: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface WorkNotes {
  model?: string;
  mock?: boolean;
  tools_used?: { name: string; query?: string }[];
  sources?: { title: string; url: string }[];
  notes?: string[];
  involves_money?: boolean;
  external_facing?: boolean;
  revision_of?: number;
  revision_comment?: string;
}

export interface Deliverable {
  id: string;
  task_id: string;
  company_id: string;
  title: string;
  body_md: string;
  work_notes: WorkNotes;
  version: number;
  created_at: string;
}

export interface Approval {
  id: string;
  deliverable_id: string;
  company_id: string;
  decision: Decision;
  required_reason: "policy" | "money" | "external" | "unclassified" | "auto";
  comment: string | null;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  company_id: string;
  actor: "user" | "agent" | "system";
  kind: "instruction" | "start" | "complete" | "approve" | "revise" | "reject" | "error" | "info";
  text: string;
  created_at: string;
}
