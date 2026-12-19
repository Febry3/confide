import type { ReactNode } from "react";
import WorkspaceShell from "@/components/WorkspaceShell";
import { getOptionalServerSessionResponse } from "@/lib/auth/server";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const initialSession = await getOptionalServerSessionResponse();
  return <WorkspaceShell initialSession={initialSession}>{children}</WorkspaceShell>;
}
