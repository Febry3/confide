import { createOpenAI } from "@ai-sdk/openai";
import { generateObject } from "ai";
import { AuditExtractionSchema } from "./schema";
import type { LlmAuditAdapter } from "./types";
import { AuditValidationError } from "./types";

const SYSTEM_PROMPT = `You are a read-only payroll and vendor invoice extraction auditor.
Extract every payout row or vendor invoice into the required schema. Never invent KYC status:
set kycVerified from explicit KYC/tax verification signals only. Include lineItems when a document
lists line items so deterministic server-side math can compare their sum to localAmount.
You cannot sign transactions, hold keys, or move funds.`;

export type OpenAiCompatibleApiStyle = "chat" | "responses";

export type OpenAiCompatibleAuditAdapterOptions = {
  baseUrl: string;
  apiKey: string;
  model: string;
  apiStyle: OpenAiCompatibleApiStyle;
  providerLabel?: string;
};

function requiresApiKey(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname === "api.openai.com";
  } catch {
    return true;
  }
}

export function createOpenAiCompatibleAuditAdapter(
  options: OpenAiCompatibleAuditAdapterOptions,
): LlmAuditAdapter {
  const providerLabel = options.providerLabel ?? "openai-compatible";
  return {
    name: `${providerLabel}:${options.model}`,
    async extract(input) {
      if (requiresApiKey(options.baseUrl) && !options.apiKey) {
        throw new AuditValidationError(
          "AI_NOT_CONFIGURED",
          "An OpenAI-compatible AI provider is selected but api_key is missing",
          ["set AI_API_KEY in .env or the environment, or use AI_PROVIDER=stub"],
          503,
        );
      }
      const provider = createOpenAI({
        name: providerLabel,
        baseURL: options.baseUrl,
        // Local/self-hosted OpenAI-compatible servers often ignore auth, but the
        // AI SDK requires a non-empty key to construct the client.
        apiKey: options.apiKey || "not-required",
      });
      const model =
        options.apiStyle === "responses"
          ? provider.responses(options.model)
          : provider.chat(options.model);
      try {
        if (input.kind === "csv") {
          const result = await generateObject({
            model,
            schema: AuditExtractionSchema,
            system: SYSTEM_PROMPT,
            prompt: `Extract all payroll rows from this CSV file (${input.fileName}).\n\n${input.content.toString("utf8")}`,
          });
          return result.object.items;
        }
        if (input.kind === "pdf") {
          // PDF text is extracted from uncompressed content streams by the caller-independent
          // adapter boundary; multimodal models also receive the raw document bytes.
          const latin = input.content.toString("latin1");
          const result = await generateObject({
            model,
            schema: AuditExtractionSchema,
            system: SYSTEM_PROMPT,
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: `Extract the vendor invoice payout from ${input.fileName}. Raw PDF text follows:\n${latin.slice(0, 12000)}`,
                  },
                ],
              },
            ],
          });
          return result.object.items;
        }
        const result = await generateObject({
          model,
          schema: AuditExtractionSchema,
          system: SYSTEM_PROMPT,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `Extract the vendor invoice payout from image ${input.fileName}. Include line items.`,
                },
                {
                  type: "file",
                  data: input.content,
                  mediaType: input.mimeType,
                },
              ],
            },
          ],
        });
        return result.object.items;
      } catch (error) {
        const message = error instanceof Error ? error.message : "LLM extraction failed";
        throw new AuditValidationError("AI_EXTRACTION_FAILED", message, [], 502);
      }
    },
  };
}
