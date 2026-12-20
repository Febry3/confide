import ApprovalQueue from "@/components/drafts/ApprovalQueue";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardApprovalsPage() {
  await requirePageSession("/dashboard/approvals");
  return <ApprovalQueue />;
}
