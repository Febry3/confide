import { NextResponse } from "next/server";
import { AuthDomainError, resolveSessionContext } from "@/lib/auth/service";
import { assertMakerRole } from "@/lib/auth/require";
import { getSessionPayloadFromRequest } from "@/lib/auth/session";
import { PayeeErrorResponseSchema, PayeeImportRequestSchema } from "@/lib/payees/schema";
import { PayeeDomainError, importPayeesCsv } from "@/lib/payees/service";

export const runtime = "nodejs";

function errorResponse(
  status: number,
  code: string,
  message: string,
  details?: string[],
  rowErrors?: import("@/lib/payees/schema").PayeeImportRowError[],
): NextResponse {
  return NextResponse.json(
    PayeeErrorResponseSchema.parse({ error: { code, message, details, rowErrors } }),
    { status },
  );
}

export async function POST(request: Request) {
  const payload = getSessionPayloadFromRequest(request);
  const session = payload ? await resolveSessionContext(payload) : null;
  if (!session) {
    return errorResponse(401, "UNAUTHENTICATED", "Sign in to import payees");
  }
  try {
    assertMakerRole(session, "import payees");
  } catch (error) {
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    throw error;
  }
  let csvText = "";
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    try {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return errorResponse(400, "MISSING_FILE", "Form field 'file' must contain a CSV file");
      }
      csvText = await file.text();
    } catch {
      return errorResponse(400, "MALFORMED_UPLOAD", "Could not parse CSV upload");
    }
  } else {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(400, "INVALID_JSON", "Request body must be valid JSON");
    }
    const parsed = PayeeImportRequestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, "VALIDATION_FAILED", "Provide csv text in the request body", [
        ...parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      ]);
    }
    csvText = parsed.data.csv;
  }
  try {
    const payees = await importPayeesCsv(session.activeOrg.id, session.user.email, csvText);
    return NextResponse.json({ imported: payees.length, payees }, { status: 201 });
  } catch (error) {
    if (error instanceof PayeeDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details, error.rowErrors);
    }
    if (error instanceof AuthDomainError) {
      return errorResponse(error.status, error.code, error.message, error.details);
    }
    return errorResponse(
      500,
      "PAYEE_IMPORT_FAILED",
      error instanceof Error ? error.message : "Could not import payees",
    );
  }
}
