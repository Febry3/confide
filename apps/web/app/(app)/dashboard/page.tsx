import DashboardOverview from "@/components/dashboard/DashboardOverview";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardPage() {
  await requirePageSession("/dashboard");
  return <DashboardOverview />;
}
