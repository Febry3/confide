import EmailInbox from "@/components/email/EmailInbox";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardEmailsPage() {
  await requirePageSession("/dashboard/emails");
  return <EmailInbox />;
}
