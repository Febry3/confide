import SchedulesManager from "@/components/schedules/SchedulesManager";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardSchedulesPage() {
  await requirePageSession("/dashboard/schedules");
  return <SchedulesManager />;
}
