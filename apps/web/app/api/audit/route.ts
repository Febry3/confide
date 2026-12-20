import { NextResponse } from "next/server";
import { z } from "zod";
import { AuditErrorSchema } from "@/lib/audit/schema";
import { getAuditAdapter, runAuditDocuments } from "@/lib/audit/service";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { resolveRequestOrgContext } from "@/lib/auth/service";
import { AuditValidationError, detectDocumentKind } from "@/lib/audit/types";
import type { AuditInput } from "@/lib/audit/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 10;
const DocumentKindSchema = z.enum(["csv", "pdf", "image"]);

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
): NextResponse {
  const payload = AuditErrorSchema.parse({
    error: { code, message, details },
  });
  return NextResponse.json(payload, { status });
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("multipart/form-data")) {
      return errorResponse(
        400,
        "INVALID_CONTENT_TYPE",
        "Upload the payroll CSV or vendor invoice as multipart/form-data with a 'file' field",
      );
    }
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return errorResponse(400, "MALFORMED_UPLOAD", "Could not parse multipart upload body");
    }
    const uploaded = [...formData.getAll("file"), ...formData.getAll("files")].filter(
      (entry): entry is File => entry instanceof File,
    );
    if (uploaded.length === 0) {
      return errorResponse(400, "MISSING_FILE", "Form field 'file' must contain an uploaded file");
    }
    if (uploaded.length > MAX_FILES) {
      return errorResponse(400, "TOO_MANY_FILES", `Upload at most ${MAX_FILES} documents per audit`);
    }
    const inputs: AuditInput[] = [];
    for (const file of uploaded) {
      if (file.size === 0) {
        return errorResponse(400, "EMPTY_FILE", `Uploaded file '${file.name}' is empty`);
      }
      if (file.size > MAX_FILE_BYTES) {
        return errorResponse(
          413,
          "FILE_TOO_LARGE",
          `Uploaded file '${file.name}' exceeds the 10 MB limit`,
        );
      }
      const content = Buffer.from(await file.arrayBuffer());
      const fileName = file.name || "upload";
      const kind = detectDocumentKind(fileName, file.type || "", content);
      if (!kind) {
        return errorResponse(
          415,
          "UNSUPPORTED_FILE_TYPE",
          `Unsupported or malformed file '${fileName}'. Upload a CSV (.csv), valid PDF (.pdf), or PNG/JPEG image.`,
          [
            "CSV requires text/csv or .csv extension",
            "PDF must start with %PDF-",
            "Images must be valid PNG or JPEG files",
          ],
        );
      }
      const parsedKind = DocumentKindSchema.parse(kind);
      inputs.push({
        fileName,
        mimeType: file.type || parsedKind,
        content,
        kind: parsedKind,
      });
    }
    const sessionPayload = getSessionPayloadFromRequest(request);
    const orgContext = await resolveRequestOrgContext(sessionPayload);
    const response = await runAuditDocuments(inputs, getAuditAdapter(), {
      policyCapUsd: orgContext.org.defaultPolicyCapUsd,
    });
    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    if (error instanceof AuditValidationError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    const message = error instanceof Error ? error.message : "Unexpected audit failure";
    return errorResponse(500, "INTERNAL_ERROR", message);
  }
}
