import { getConfig } from "../config";
import { createOpenAiCompatibleAuditAdapter } from "./openai-compatible-adapter";
import { stubLlmAuditAdapter } from "./stub-adapter";
import { AuditResponseSchema } from "./schema";
import type { AuditResponse } from "./schema";
import { validateAuditItems } from "./validator";
import type { AuditInput, LlmAuditAdapter } from "./types";

export function getAuditAdapter(): LlmAuditAdapter {
  const config = getConfig();
  if (config.ai.provider === "openai-compatible") {
    return createOpenAiCompatibleAuditAdapter({
      baseUrl: config.ai.baseUrl,
      apiKey: config.ai.apiKey,
      model: config.ai.model,
      apiStyle: config.ai.apiStyle,
    });
  }
  return stubLlmAuditAdapter;
}

export type AuditRunOptions = {
  policyCapUsd?: number;
};

export async function runAuditDocuments(
  inputs: readonly AuditInput[],
  adapter: LlmAuditAdapter = getAuditAdapter(),
  options: AuditRunOptions = {},
): Promise<AuditResponse> {
  if (inputs.length === 0) {
    throw new Error("At least one document is required for audit");
  }
  const config = getConfig();
  const policyCapUsd = options.policyCapUsd ?? config.ai.policyCapUsd;
  const files = [];
  const extracted = [];
  for (const input of inputs) {
    const items = await adapter.extract(input);
    files.push({
      fileName: input.fileName,
      kind: input.kind,
      adapter: adapter.name,
    });
    extracted.push(...items);
  }
  const items = validateAuditItems(extracted, {
    policyCapUsd,
  });
  let errorCount = 0;
  let warningCount = 0;
  for (const item of items) {
    for (const anomaly of item.anomalies) {
      if (anomaly.severity === "error") errorCount += 1;
      else warningCount += 1;
    }
  }
  const first = files[0];
  const firstInput = inputs[0];
  if (!first || !firstInput) {
    throw new Error("At least one document is required for audit");
  }
  return AuditResponseSchema.parse({
    document: {
      fileName: files.map((file) => file.fileName).join(", "),
      kind: first.kind,
      adapter: adapter.name,
      files,
    },
    items,
    summary: {
      count: items.length,
      errorCount,
      warningCount,
      policyCapUsd,
      profile: {
        kind: firstInput.kind,
        adapter: adapter.name,
      },
    },
  });
}

export async function runAudit(
  input: AuditInput,
  adapter: LlmAuditAdapter = getAuditAdapter(),
  options: AuditRunOptions = {},
): Promise<AuditResponse> {
  return runAuditDocuments([input], adapter, options);
}
