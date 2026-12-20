import PayeesDirectory from "@/components/payees/PayeesDirectory";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardPayeesPage() {
  await requirePageSession("/dashboard/payees");
  return <PayeesDirectory />;
}
