import { NextResponse } from "next/server";
import { z } from "zod";
import { checkDatabaseHealth } from "@/lib/db/client";

export const runtime = "nodejs";

const DatabaseHealthResponseSchema = z.object({
  status: z.enum(["ok", "error"]),
  driver: z.enum(["postgres", "pglite"]),
  migrationsApplied: z.boolean(),
});

export async function GET() {
  const health = await checkDatabaseHealth();
  const ok = health.migrationsApplied;
  return NextResponse.json(
    DatabaseHealthResponseSchema.parse({
      status: ok ? "ok" : "error",
      driver: health.driver,
      migrationsApplied: health.migrationsApplied,
    }),
    { status: ok ? 200 : 503 },
  );
}
