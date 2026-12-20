import { getSessionPayloadFromRequest } from "./session";
import { AuthDomainError, resolveSessionContext } from "./service";
import type { SessionContext } from "./service";
import { isAdminRole, isApproverRole, isMakerRole } from "./roles";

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

export function assertMakerRole(context: SessionContext, action = "perform this action"): void {
  if (!isMakerRole(context.role)) {
    throw new AuthDomainError(
      "ROLE_FORBIDDEN",
      `Finance Admin (maker) role is required to ${action}`,
      403,
    );
  }
}

export function assertApproverRole(context: SessionContext, action = "perform this action"): void {
  if (!isApproverRole(context.role)) {
    throw new AuthDomainError(
      "ROLE_FORBIDDEN",
      `MPC Approver (checker) role is required to ${action}`,
      403,
    );
  }
}

export function assertAdminRole(context: SessionContext, action = "perform this action"): void {
  if (!isAdminRole(context.role)) {
    throw new AuthDomainError(
      "ROLE_FORBIDDEN",
      `Organization admin role is required to ${action}`,
      403,
    );
  }
}
