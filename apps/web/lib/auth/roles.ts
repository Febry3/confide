import { z } from "zod";
import {
  DEMO_AUDITOR_EMAIL,
  DEMO_AUDITOR_USER_ID,
  DEMO_CHECKER_EMAIL,
  DEMO_CHECKER_USER_ID,
  DEMO_MAKER_EMAIL,
  DEMO_MAKER_USER_ID,
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
} from "./constants";

export const UserRoleSchema = z.enum([
  "finance_admin",
  "mpc_approver",
  "compliance_auditor",
  "finance_admin_approver",
]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const MutableUserRoleSchema = z.enum([
  "finance_admin",
  "mpc_approver",
  "compliance_auditor",
]);
export type MutableUserRole = z.infer<typeof MutableUserRoleSchema>;

export const DemoRoleSchema = z.enum(["maker", "checker", "auditor"]);
export type DemoRole = z.infer<typeof DemoRoleSchema>;

export function isMakerRole(role: UserRole): boolean {
  return role === "finance_admin" || role === "finance_admin_approver";
}

export function isApproverRole(role: UserRole): boolean {
  return role === "mpc_approver" || role === "finance_admin_approver";
}

export function isAuditorRole(role: UserRole): boolean {
  return role === "compliance_auditor";
}

export function isAdminRole(role: UserRole): boolean {
  return role === "finance_admin" || role === "finance_admin_approver";
}

export function roleLabel(role: UserRole): string {
  switch (role) {
    case "finance_admin":
      return "Finance Admin (Maker)";
    case "mpc_approver":
      return "MPC Approver (Checker)";
    case "compliance_auditor":
      return "Compliance Auditor";
    case "finance_admin_approver":
      return "Finance Admin + MPC Approver (Demo)";
  }
}

export function parseStoredRole(value: string): UserRole {
  const parsed = UserRoleSchema.safeParse(value);
  return parsed.success ? parsed.data : "finance_admin";
}

const DEMO_USER_IDS = new Set([
  DEMO_USER_ID,
  DEMO_MAKER_USER_ID,
  DEMO_CHECKER_USER_ID,
  DEMO_AUDITOR_USER_ID,
]);

const DEMO_USER_EMAILS = new Set([
  DEMO_USER_EMAIL,
  DEMO_MAKER_EMAIL,
  DEMO_CHECKER_EMAIL,
  DEMO_AUDITOR_EMAIL,
]);

export function isDemoUser(
  user: { id: string; email: string } | null | undefined,
): boolean {
  if (!user) return false;
  return DEMO_USER_IDS.has(user.id) || DEMO_USER_EMAILS.has(user.email.toLowerCase());
}
