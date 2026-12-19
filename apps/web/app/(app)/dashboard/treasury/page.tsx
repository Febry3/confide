import TreasuryConsole from "@/components/treasury/TreasuryConsole";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardTreasuryPage() {
  await requirePageSession("/dashboard/treasury");
  return <TreasuryConsole />;
}
