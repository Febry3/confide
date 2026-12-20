import AnalyticsDashboard from "@/components/analytics/AnalyticsDashboard";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardAnalyticsPage() {
  await requirePageSession("/dashboard/analytics");
  return <AnalyticsDashboard />;
}
