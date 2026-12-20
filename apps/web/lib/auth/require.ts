import { getSessionPayloadFromRequest } from "./session";
import { AuthDomainError, resolveSessionContext } from "./service";
import type { SessionContext } from "./service";

export async function requireSessionContext(request: Request): Promise<SessionContext> {
  const payload = getSessionPayloadFromRequest(request);
  if (!payload) {
    throw new AuthDomainError("UNAUTHENTICATED", "Sign in to access this workspace resource", 401);
  }
  const context = await resolveSessionContext(payload);
  if (!context) {
    throw new AuthDomainError(
      "UNAUTHENTICATED",
      "Your session is invalid or the organization is no longer available",
      401,
    );
  }
  return context;
}
