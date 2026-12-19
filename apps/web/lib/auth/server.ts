import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE_NAME } from "./constants";
import { buildSessionResponse, resolveSessionContext } from "./service";
import type { SessionContext } from "./service";
import { readStore } from "../store";
import { verifySessionToken } from "./session";
import type { SessionResponse } from "./schema";

export async function getServerSessionContext(): Promise<SessionContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  return resolveSessionContext(payload);
}

export async function requirePageSession(nextPath: string): Promise<SessionContext> {
  const context = await getServerSessionContext();
  if (!context) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return context;
}

export async function getOptionalServerSessionResponse(): Promise<SessionResponse | null> {
  const context = await getServerSessionContext();
  if (!context) return null;
  const store = readStore();
  return buildSessionResponse(store, context.user, context.activeOrg.id);
}
