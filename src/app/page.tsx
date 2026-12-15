import { AppShell } from "@/components/AppShell";
import { OfficeFloor } from "@/components/OfficeFloor";

export default function OfficePage() {
  return <AppShell>{(data) => <OfficeFloor depts={data.depts} />}</AppShell>;
}
