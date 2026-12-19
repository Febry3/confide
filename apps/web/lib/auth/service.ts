import crypto from "node:crypto";
import { readStore, updateStore } from "../store";
import {
  DEMO_ORG_ID,
  DEMO_USER_EMAIL,
  PRIMARY_DEMO_ORG_ID,
} from "./constants";
import { hashPassword, verifyPassword } from "./password";
import {
  AuditEventSchema,
  OrganizationSchema,
  SessionResponseSchema,
} from "./schema";
import type {
  AuditEvent,
  AuthUser,
  CreateOrganizationRequest,
  LoginRequest,
  Organization,
  PublicUser,
  RegisterRequest,
  SessionPayload,
  SessionResponse,
  UpdateActiveOrganizationRequest,
} from "./schema";
import { createDemoAuthState } from "./seed";
import type { StoreData } from "../batches/schema";

export class AuthDomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: string[];

  constructor(code: string, message: string, status = 400, details: string[] = []) {
    super(message);
    this.name = "AuthDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export type SessionContext = {
  readonly user: AuthUser;
  readonly activeOrg: Organization;
  readonly organizations: Organization[];
};

export type RequestOrgContext = {
  readonly authenticated: boolean;
  readonly user: AuthUser | null;
  readonly org: Organization;
};

export function toPublicUser(user: AuthUser): PublicUser {
  return { id: user.id, email: user.email, name: user.name };
}

export function organizationsForUser(store: StoreData, user: AuthUser): Organization[] {
  return store.auth.organizations.filter((org) => user.organizationIds.includes(org.id));
}

export function buildSessionResponse(
  store: StoreData,
  user: AuthUser,
  preferredOrgId?: string,
): SessionResponse {
  const organizations = organizationsForUser(store, user);
  const activeOrg =
    organizations.find((org) => org.id === preferredOrgId) ?? organizations[0] ?? null;
  return SessionResponseSchema.parse({
    authenticated: true,
    user: toPublicUser(user),
    activeOrg,
    organizations,
  });
}

export function resolveSessionContext(payload: SessionPayload): SessionContext | null {
  const store = readStore();
  const user = store.auth.users.find((candidate) => candidate.id === payload.userId);
  if (!user) return null;
  if (!user.organizationIds.includes(payload.orgId)) return null;
  const activeOrg = store.auth.organizations.find((org) => org.id === payload.orgId);
  if (!activeOrg) return null;
  return {
    user,
    activeOrg,
    organizations: organizationsForUser(store, user),
  };
}

export function requireSessionContextFromPayload(payload: SessionPayload | null): SessionContext | null {
  if (!payload) return null;
  return resolveSessionContext(payload);
}

export function getDemoOrganization(store: StoreData): Organization {
  const existing =
    store.auth.organizations.find((org) => org.id === PRIMARY_DEMO_ORG_ID) ??
    store.auth.organizations[0];
  if (existing) return existing;
  const seeded = createDemoAuthState();
  const fallback = seeded.organizations.find((org) => org.id === DEMO_ORG_ID) ?? seeded.organizations[0];
  if (!fallback) {
    throw new AuthDomainError("ORG_NOT_FOUND", "No demo organization is configured", 500);
  }
  return fallback;
}

export function resolveRequestOrgContext(
  payload: SessionPayload | null,
): RequestOrgContext {
  if (payload) {
    const context = resolveSessionContext(payload);
    if (context) {
      return {
        authenticated: true,
        user: context.user,
        org: context.activeOrg,
      };
    }
  }
  const store = readStore();
  return {
    authenticated: false,
    user: null,
    org: getDemoOrganization(store),
  };
}

export function appendAuditEventInStore(
  store: StoreData,
  input: {
    orgId: string;
    actorEmail: string;
    type: string;
    summary: string;
    metadata?: Record<string, string>;
  },
): AuditEvent {
  const event = AuditEventSchema.parse({
    id: `evt_${crypto.randomBytes(8).toString("hex")}`,
    orgId: input.orgId,
    actorEmail: input.actorEmail,
    type: input.type,
    summary: input.summary,
    metadata: input.metadata ?? {},
    createdAt: new Date().toISOString(),
  });
  store.auth.auditEvents.push(event);
  return event;
}

export function recordAuditEvent(input: {
  orgId: string;
  actorEmail: string;
  type: string;
  summary: string;
  metadata?: Record<string, string>;
}): AuditEvent {
  let created: AuditEvent | null = null;
  updateStore((store) => {
    created = appendAuditEventInStore(store, input);
  });
  if (!created) {
    return AuditEventSchema.parse({
      id: `evt_${crypto.randomBytes(8).toString("hex")}`,
      orgId: input.orgId,
      actorEmail: input.actorEmail,
      type: input.type,
      summary: input.summary,
      metadata: input.metadata ?? {},
      createdAt: new Date().toISOString(),
    });
  }
  return created;
}

export function listAuditEvents(orgId: string, limit = 100): AuditEvent[] {
  const store = readStore();
  return store.auth.auditEvents
    .filter((event) => event.orgId === orgId)
    .slice()
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, limit);
}

export function demoLogin(): { user: AuthUser; org: Organization } {
  const store = readStore();
  const user =
    store.auth.users.find((candidate) => candidate.id === "usr_demo_finance") ??
    store.auth.users.find((candidate) => candidate.email === DEMO_USER_EMAIL) ??
    store.auth.users[0];
  if (!user) {
    throw new AuthDomainError("DEMO_USER_MISSING", "Demo workspace user is not available", 500);
  }
  const org =
    store.auth.organizations.find((candidate) => candidate.id === DEMO_ORG_ID) ??
    organizationsForUser(store, user)[0] ??
    getDemoOrganization(store);
  if (!user.organizationIds.includes(org.id)) {
    return loginWithDemoSeed(user, org);
  }
  return { user, org };
}

function loginWithDemoSeed(user: AuthUser, org: Organization): { user: AuthUser; org: Organization } {
  const updated = updateStore((store) => {
    const targetUser = store.auth.users.find((candidate) => candidate.id === user.id);
    if (targetUser && !targetUser.organizationIds.includes(org.id)) {
      targetUser.organizationIds.push(org.id);
    }
  });
  const refreshedUser = updated.auth.users.find((candidate) => candidate.id === user.id) ?? user;
  return { user: refreshedUser, org };
}

export function authenticateCredentials(input: LoginRequest): { user: AuthUser; org: Organization } | null {
  const store = readStore();
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = store.auth.users.find((candidate) => candidate.email.toLowerCase() === normalizedEmail);
  if (!user) return null;
  if (!verifyPassword(input.password, user)) return null;
  const org =
    organizationsForUser(store, user)[0] ?? getDemoOrganization(store);
  return { user, org };
}

export function registerUserAndOrganization(input: RegisterRequest): {
  user: AuthUser;
  org: Organization;
} {
  const normalizedEmail = input.email.trim().toLowerCase();
  const store = readStore();
  if (store.auth.users.some((candidate) => candidate.email.toLowerCase() === normalizedEmail)) {
    throw new AuthDomainError("EMAIL_EXISTS", "An account with this email already exists", 409);
  }
  const now = new Date().toISOString();
  const org = OrganizationSchema.parse({
    id: `org_${crypto.randomBytes(6).toString("hex")}`,
    name: input.organizationName.trim(),
    legalName: input.legalName?.trim() ?? input.organizationName.trim(),
    taxId: "",
    address: "",
    defaultPolicyCapUsd: input.defaultPolicyCapUsd ?? 10000,
    createdAt: now,
  });
  const { passwordHash, passwordSalt } = hashPassword(input.password);
  const user: AuthUser = {
    id: `usr_${crypto.randomBytes(6).toString("hex")}`,
    email: normalizedEmail,
    name: input.name.trim(),
    passwordHash,
    passwordSalt,
    organizationIds: [org.id],
    createdAt: now,
  };
  updateStore((state) => {
    state.auth.organizations.push(org);
    state.auth.users.push(user);
    appendAuditEventInStore(state, {
      orgId: org.id,
      actorEmail: user.email,
      type: "ORG_REGISTERED",
      summary: `Registered organization ${org.name}`,
      metadata: { orgId: org.id },
    });
  });
  return { user, org };
}

export function createOrganizationForUser(
  userId: string,
  input: CreateOrganizationRequest,
): { user: AuthUser; org: Organization } {
  const store = readStore();
  const user = store.auth.users.find((candidate) => candidate.id === userId);
  if (!user) {
    throw new AuthDomainError("UNAUTHENTICATED", "Sign in to create an organization", 401);
  }
  const now = new Date().toISOString();
  const org = OrganizationSchema.parse({
    id: `org_${crypto.randomBytes(6).toString("hex")}`,
    name: input.name.trim(),
    legalName: input.legalName?.trim() ?? input.name.trim(),
    taxId: input.taxId?.trim() ?? "",
    address: input.address?.trim() ?? "",
    defaultPolicyCapUsd: input.defaultPolicyCapUsd ?? 10000,
    createdAt: now,
  });
  const updated = updateStore((state) => {
    state.auth.organizations.push(org);
    const target = state.auth.users.find((candidate) => candidate.id === userId);
    if (target && !target.organizationIds.includes(org.id)) {
      target.organizationIds.push(org.id);
    }
    appendAuditEventInStore(state, {
      orgId: org.id,
      actorEmail: user.email,
      type: "ORG_CREATED",
      summary: `Created organization ${org.name}`,
      metadata: { orgId: org.id },
    });
  });
  const updatedUser = updated.auth.users.find((candidate) => candidate.id === userId) ?? user;
  return { user: updatedUser, org };
}

export function switchOrganizationForUser(
  userId: string,
  orgId: string,
): { user: AuthUser; org: Organization } {
  const store = readStore();
  const user = store.auth.users.find((candidate) => candidate.id === userId);
  if (!user) {
    throw new AuthDomainError("UNAUTHENTICATED", "Sign in to switch organizations", 401);
  }
  if (!user.organizationIds.includes(orgId)) {
    throw new AuthDomainError("ORG_FORBIDDEN", "You do not have access to this organization", 403);
  }
  const org = store.auth.organizations.find((candidate) => candidate.id === orgId);
  if (!org) {
    throw new AuthDomainError("ORG_NOT_FOUND", "Organization was not found", 404);
  }
  return { user, org };
}

export function updateOrganizationById(
  orgId: string,
  patch: UpdateActiveOrganizationRequest,
  actorEmail: string,
): Organization {
  let updatedOrg: Organization | null = null;
  updateStore((store) => {
    const index = store.auth.organizations.findIndex((candidate) => candidate.id === orgId);
    if (index === -1) {
      throw new AuthDomainError("ORG_NOT_FOUND", "Organization was not found", 404);
    }
    const existing = store.auth.organizations[index];
    if (!existing) {
      throw new AuthDomainError("ORG_NOT_FOUND", "Organization was not found", 404);
    }
    const merged = OrganizationSchema.parse({
      ...existing,
      name: patch.name ?? existing.name,
      legalName: patch.legalName ?? existing.legalName,
      taxId: patch.taxId ?? existing.taxId,
      address: patch.address ?? existing.address,
      defaultPolicyCapUsd: patch.defaultPolicyCapUsd ?? existing.defaultPolicyCapUsd,
    });
    store.auth.organizations[index] = merged;
    updatedOrg = merged;
    const changed = Object.keys(patch).filter((key) => patch[key as keyof UpdateActiveOrganizationRequest] !== undefined);
    appendAuditEventInStore(store, {
      orgId,
      actorEmail,
      type: "ORG_POLICY_UPDATED",
      summary:
        patch.defaultPolicyCapUsd !== undefined
          ? `Updated ${merged.name} policy cap to $${merged.defaultPolicyCapUsd}`
          : `Updated organization settings for ${merged.name}`,
      metadata: {
        changed: changed.join(","),
        defaultPolicyCapUsd: merged.defaultPolicyCapUsd.toString(),
      },
    });
  });
  if (!updatedOrg) {
    throw new AuthDomainError("ORG_NOT_FOUND", "Organization was not found", 404);
  }
  return updatedOrg;
}

export function getOrganizationById(orgId: string): Organization | null {
  const store = readStore();
  return store.auth.organizations.find((candidate) => candidate.id === orgId) ?? null;
}

export function listOrganizationsForRequestOrg(orgId: string): Organization[] {
  const store = readStore();
  return store.auth.organizations.filter((org) => org.id === orgId);
}

export function getUserById(userId: string): AuthUser | null {
  const store = readStore();
  return store.auth.users.find((candidate) => candidate.id === userId) ?? null;
}
