import OrgSettings from "@/components/settings/OrgSettings";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardSettingsPage() {
  await requirePageSession("/dashboard/settings");
  return <OrgSettings />;
}
