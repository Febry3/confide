import BatchesLedger from "@/components/dashboard/BatchesLedger";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardBatchesPage() {
  await requirePageSession("/dashboard/batches");
  return <BatchesLedger />;
}
