import {
  ANDES_ORG_ID,
  ANDES_ORG_NAME,
  DEMO_ORG_ID,
  DEMO_ORG_NAME,
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
  DEMO_USER_NAME,
  DEMO_USER_PASSWORD,
} from "./constants";
import { hashPasswordWithSalt } from "./password";
import { AuthStoreStateSchema } from "./schema";
import type { AuthStoreState, Organization } from "./schema";

const DEMO_CREATED_AT = "2026-01-01T00:00:00.000Z";
const DEMO_PASSWORD_SALT = "confide-demo-org-seed-salt-v1";

let cachedDemoHash: string | null = null;

function demoPasswordHash(): string {
  if (!cachedDemoHash) {
    cachedDemoHash = hashPasswordWithSalt(DEMO_USER_PASSWORD, DEMO_PASSWORD_SALT);
  }
  return cachedDemoHash;
}

export function demoOrganizations(): Organization[] {
  return [
    {
      id: DEMO_ORG_ID,
      name: DEMO_ORG_NAME,
      legalName: "Acme Global Ltd.",
      taxId: "US-EIN-88-1029384",
      address: "100 Market Street, San Francisco, CA",
      defaultPolicyCapUsd: 10000,
      createdAt: DEMO_CREATED_AT,
    },
    {
      id: ANDES_ORG_ID,
      name: ANDES_ORG_NAME,
      legalName: "Andes Remote Labs S.A.",
      taxId: "CL-RUT-77.654.321-K",
      address: "Av. Apoquindo 4501, Santiago, Chile",
      defaultPolicyCapUsd: 10000,
      createdAt: DEMO_CREATED_AT,
    },
  ];
}

export function createDemoAuthState(): AuthStoreState {
  return AuthStoreStateSchema.parse({
    organizations: demoOrganizations(),
    users: [
      {
        id: DEMO_USER_ID,
        email: DEMO_USER_EMAIL,
        name: DEMO_USER_NAME,
        passwordHash: demoPasswordHash(),
        passwordSalt: DEMO_PASSWORD_SALT,
        organizationIds: [DEMO_ORG_ID, ANDES_ORG_ID],
        createdAt: DEMO_CREATED_AT,
      },
    ],
    auditEvents: [],
  });
}
