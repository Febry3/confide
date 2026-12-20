import { NextResponse } from "next/server";
import { z } from "zod";
import { getConfig } from "@/lib/config";

export const runtime = "nodejs";
export const maxDuration = 60;

const RelayRequestSchema = z.object({
  signedTx: z.string().min(1),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: { code: "INVALID_JSON", message: "Invalid JSON" } }, { status: 400 });
  }
  const parsed = RelayRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: { code: "VALIDATION_FAILED", message: "signedTx required" } }, { status: 400 });
  }
  const config = getConfig();
  if (!config.passkey.relayerBaseUrl || !config.passkey.relayerApiKey) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "RELAYER_NOT_CONFIGURED",
          message: "Passkey relayer requires passkey.relayer_base_url and passkey.relayer_api_key",
        },
      },
      { status: 503 },
    );
  }
  try {
    const { PasskeyServer } = await import("passkey-kit/server");
    const server = new PasskeyServer({
      networkPassphrase: config.stellar.networkPassphrase,
      rpcUrl: config.stellar.rpcUrl,
      relayer: {
        baseUrl: config.passkey.relayerBaseUrl,
        apiKey: config.passkey.relayerApiKey,
      },
    });
    const result = await server.send(parsed.data.signedTx);
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: { code: result.error.code, message: result.error.message } },
        { status: 502 },
      );
    }
    return NextResponse.json({ success: true, hash: result.hash }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "RELAY_FAILED",
          message: error instanceof Error ? error.message : "Passkey relay failed",
        },
      },
      { status: 502 },
    );
  }
}
