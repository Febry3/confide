import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { z } from "zod";
import { getConfig } from "../config";
import { getDb } from "../db/client";
import { insertEmailRow } from "../db/repositories/emails";
import { EmailDomainError } from "./errors";
import { StoredEmailSchema } from "./schema";
import type { EmailType, StoredEmail } from "./schema";

export type EmailDeliveryInput = {
  orgId: string;
  type: EmailType;
  recipientEmail: string;
  recipientName: string;
  subject: string;
  html: string;
  text: string;
  claimLink?: string | null;
  invoiceId?: string | null;
  batchId?: string | null;
};

export type EmailDeliveryMode = "sandbox" | "resend" | "gmail";

export type EmailDeliveryAdapter = {
  readonly name: string;
  readonly deliveryMode: EmailDeliveryMode;
  deliver(input: EmailDeliveryInput): Promise<StoredEmail>;
};

async function appendEmailRecord(record: StoredEmail): Promise<StoredEmail> {
  const parsed = StoredEmailSchema.parse(record);
  const db = await getDb();
  return insertEmailRow(db, parsed);
}

function baseRecord(
  input: EmailDeliveryInput,
  fields: {
    deliveryMode: EmailDeliveryMode;
    status: "delivered_sandbox" | "sent" | "failed";
    providerMessageId: string | null;
  },
): StoredEmail {
  return StoredEmailSchema.parse({
    id: `eml_${crypto.randomBytes(8).toString("hex")}`,
    orgId: input.orgId,
    type: input.type,
    recipientEmail: input.recipientEmail,
    recipientName: input.recipientName,
    subject: input.subject,
    html: input.html,
    text: input.text,
    status: fields.status,
    deliveryMode: fields.deliveryMode,
    providerMessageId: fields.providerMessageId,
    claimLink: input.claimLink ?? null,
    invoiceId: input.invoiceId ?? null,
    batchId: input.batchId ?? null,
    createdAt: new Date().toISOString(),
  });
}

export const sandboxEmailAdapter: EmailDeliveryAdapter = {
  name: "sandbox-inbox",
  deliveryMode: "sandbox",
  async deliver(input) {
    const record = baseRecord(input, {
      deliveryMode: "sandbox",
      status: "delivered_sandbox",
      providerMessageId: `sandbox_${crypto.randomBytes(6).toString("hex")}`,
    });
    return await appendEmailRecord(record);
  },
};

const ResendResponseSchema = z.object({
  id: z.string().min(1),
});

export function createResendEmailAdapter(options: {
  resendApiKey: string;
  fromEmail: string;
  fromName: string;
}): EmailDeliveryAdapter {
  if (options.resendApiKey.trim() === "") {
    throw new EmailDomainError(
      "EMAIL_NOT_CONFIGURED",
      "Email live mode requires email.resend_api_key",
      503,
    );
  }
  return {
    name: "resend",
    deliveryMode: "resend",
    async deliver(input) {
      const senderName = options.fromName.trim() || "Confide Payroll";
      const from = `${senderName} <${options.fromEmail.trim()}>`;
      let response: Response;
      try {
        response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            authorization: `Bearer ${options.resendApiKey.trim()}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: [input.recipientEmail],
            subject: input.subject,
            html: input.html,
            text: input.text,
          }),
        });
      } catch (error) {
        throw new EmailDomainError(
          "EMAIL_DELIVERY_FAILED",
          `Resend email request failed: ${error instanceof Error ? error.message : "network error"}`,
          502,
        );
      }
      const rawText = await response.text();
      let json: unknown;
      try {
        json = JSON.parse(rawText);
      } catch {
        json = {};
      }
      if (!response.ok) {
        throw new EmailDomainError(
          "EMAIL_DELIVERY_FAILED",
          `Resend email dispatch failed with HTTP ${response.status}: ${rawText.slice(0, 240)}`,
          502,
        );
      }
      const parsed = ResendResponseSchema.safeParse(json);
      if (!parsed.success) {
        throw new EmailDomainError(
          "EMAIL_DELIVERY_FAILED",
          "Resend response did not include a delivery id",
          502,
        );
      }
      const record = baseRecord(input, {
        deliveryMode: "resend",
        status: "sent",
        providerMessageId: parsed.data.id,
      });
      return await appendEmailRecord(record);
    },
  };
}


export function parseGmailSmtpTimeoutMs(value: string): number {
  const match = /^(\d+(?:\.\d+)?)\s*(ms|s|m)?$/i.exec(value.trim());
  if (!match) return 30000;
  const amount = Number(match[1]);
  const unit = (match[2] ?? "s").toLowerCase();
  if (!Number.isFinite(amount) || amount <= 0) return 30000;
  const multiplier = unit === "ms" ? 1 : unit === "m" ? 60000 : 1000;
  return Math.max(1000, Math.round(amount * multiplier));
}

export function createGmailSmtpEmailAdapter(options: {
  gmailUsername: string;
  gmailAppPassword: string;
  fromName: string;
  smtpTimeout: string;
}): EmailDeliveryAdapter {
  const username = options.gmailUsername.trim();
  const password = options.gmailAppPassword.replace(/\s+/g, "");
  if (username === "" || password === "") {
    throw new EmailDomainError(
      "EMAIL_NOT_CONFIGURED",
      "Email live mode with provider=gmail requires GMAIL_USERNAME and GMAIL_APP_PASSWORD",
      503,
    );
  }
  const timeoutMs = parseGmailSmtpTimeoutMs(options.smtpTimeout);
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: username,
      pass: password,
    },
    connectionTimeout: timeoutMs,
    greetingTimeout: timeoutMs,
    socketTimeout: timeoutMs,
  });
  return {
    name: "gmail-smtp",
    deliveryMode: "gmail",
    async deliver(input) {
      const senderName = options.fromName.trim() || username;
      try {
        const info = await transport.sendMail({
          from: `${senderName} <${username}>`,
          to: input.recipientEmail,
          subject: input.subject,
          html: input.html,
          text: input.text,
        });
        const record = baseRecord(input, {
          deliveryMode: "gmail",
          status: "sent",
          providerMessageId:
            typeof info.messageId === "string" && info.messageId.trim() !== ""
              ? info.messageId
              : `gmail_${crypto.randomBytes(6).toString("hex")}`,
        });
        return await appendEmailRecord(record);
      } catch (error) {
        throw new EmailDomainError(
          "EMAIL_DELIVERY_FAILED",
          `Gmail SMTP email dispatch failed: ${error instanceof Error ? error.message : "unknown error"}`,
          502,
        );
      }
    },
  };
}

export function getEmailDeliveryAdapter(): EmailDeliveryAdapter {
  const config = getConfig();
  if (config.email.adapterMode === "live") {
    if (config.email.provider === "gmail") {
      return createGmailSmtpEmailAdapter({
        gmailUsername: config.email.gmailUsername,
        gmailAppPassword: config.email.gmailAppPassword,
        fromName: config.email.fromName,
        smtpTimeout: config.email.gmailSmtpTimeout,
      });
    }
    return createResendEmailAdapter({
      resendApiKey: config.email.resendApiKey,
      fromEmail: config.email.fromEmail,
      fromName: config.email.fromName,
    });
  }
  return sandboxEmailAdapter;
}
