export type AuditDocumentKind = "csv" | "pdf" | "image";

export type AuditInput = {
  fileName: string;
  mimeType: string;
  content: Buffer;
  kind: AuditDocumentKind;
};

export type LlmAuditAdapter = {
  name: string;
  extract(input: AuditInput): Promise<import("./schema").ExtractedPayoutItem[]>;
};

export class AuditValidationError extends Error {
  readonly code: string;
  readonly details: string[];
  readonly status: number;

  constructor(code: string, message: string, details: string[] = [], status = 400) {
    super(message);
    this.name = "AuditValidationError";
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

export function detectDocumentKind(
  fileName: string,
  mimeType: string,
  content: Buffer,
): AuditDocumentKind | null {
  const lowerName = fileName.toLowerCase();
  const lowerMime = mimeType.toLowerCase();
  if (lowerMime === "text/csv" || lowerName.endsWith(".csv")) return "csv";
  if (lowerMime === "application/pdf" || lowerName.endsWith(".pdf")) {
    if (content.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
    return null;
  }
  if (
    lowerMime === "image/png" ||
    lowerMime === "image/jpeg" ||
    lowerName.endsWith(".png") ||
    lowerName.endsWith(".jpg") ||
    lowerName.endsWith(".jpeg")
  ) {
    const isPng = content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isJpeg = content.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    if (isPng || isJpeg) return "image";
    return null;
  }
  return null;
}
