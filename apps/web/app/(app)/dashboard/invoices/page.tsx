import InvoiceStudio from "@/components/invoices/InvoiceStudio";
import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardInvoicesPage() {
  await requirePageSession("/dashboard/invoices");
  return <InvoiceStudio />;
}
