import BatchDetailClient from "@/components/dashboard/BatchDetailClient";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardBatchDetailPage({
  params,
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { batchId } = await params;
  await requirePageSession(`/dashboard/batches/${batchId}`);
  return <BatchDetailClient batchId={decodeURIComponent(batchId)} />;
}
