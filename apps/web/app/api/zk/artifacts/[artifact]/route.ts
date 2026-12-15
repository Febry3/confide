import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCircuitArtifactsDir } from "@/lib/config";

export const runtime = "nodejs";

const ARTIFACT_FILES: Record<string, { file: string; contentType: string }> = {
  wasm: {
    file: path.join("payroll_compliance_js", "payroll_compliance.wasm"),
    contentType: "application/wasm",
  },
  zkey: {
    file: "payroll_compliance_final.zkey",
    contentType: "application/octet-stream",
  },
  vk: {
    file: "verification_key.json",
    contentType: "application/json",
  },
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ artifact: string }> },
) {
  const { artifact } = await context.params;
  const entry = ARTIFACT_FILES[artifact];
  if (!entry) {
    return NextResponse.json(
      { error: { code: "UNKNOWN_ARTIFACT", message: `Unknown ZK artifact '${artifact}'` } },
      { status: 404 },
    );
  }
  const filePath = path.join(getCircuitArtifactsDir(), entry.file);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      {
        error: {
          code: "ARTIFACT_NOT_BUILT",
          message: "ZK circuit artifacts missing. Run `pnpm zk:build` first.",
        },
      },
      { status: 404 },
    );
  }
  const bytes = fs.readFileSync(filePath);
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "content-type": entry.contentType,
      "cache-control": "public, max-age=3600",
    },
  });
}
