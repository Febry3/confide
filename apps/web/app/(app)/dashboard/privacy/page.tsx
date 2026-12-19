import PrivacyExplorer from "@/components/privacy/PrivacyExplorer";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardPrivacyPage({
  searchParams,
}: {
  searchParams: Promise<{ batchId?: string }>;
}) {
  const params = await searchParams;
  await requirePageSession(
    params.batchId
      ? `/dashboard/privacy?batchId=${encodeURIComponent(params.batchId)}`
      : "/dashboard/privacy",
  );
  return <PrivacyExplorer initialBatchId={params.batchId} />;
}
