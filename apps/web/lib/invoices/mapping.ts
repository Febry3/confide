import type { ExtractedPayoutItem } from "../audit/schema";
import type { StoredInvoice } from "./schema";

export function invoiceToPayoutItem(invoice: StoredInvoice): ExtractedPayoutItem {
  return {
    id: invoice.id,
    recipientLabel: invoice.recipientName,
    recipientEmail: invoice.recipientEmail,
    localCurrency: invoice.currency,
    localAmount: invoice.totalAmount,
    kycVerified: invoice.kycVerified,
    taxId: invoice.taxId.trim() !== "" ? invoice.taxId : "PENDING-TAX-ID",
    milestone: invoice.milestone,
    dueDate: invoice.dueDate,
    lineItems: invoice.lineItems.map((item) => ({
      description: item.description,
      amount: item.amount,
    })),
  };
}
