import AnalyticsReportView from "@/components/analytics/AnalyticsReportView";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardAnalyticsReportPage() {
  await requirePageSession("/dashboard/analytics/report");
  return <AnalyticsReportView />;
}
