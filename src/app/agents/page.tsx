import { AppShell } from "@/components/AppShell";
import { AgentsList } from "@/components/AgentsList";

export const metadata = { title: "AI社員 | BIZNOVA" };

export default function AgentsPage() {
  return <AppShell>{(data) => <AgentsList depts={data.depts} />}</AppShell>;
}
