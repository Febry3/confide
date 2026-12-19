import { requirePageSession } from "@/lib/auth/server";

export default async function DashboardPage() {
  const session = await requirePageSession("/dashboard");
  return (
    <main data-ready="true" className="mx-auto max-w-[1280px] px-4 pb-14 pt-7 sm:px-7">
      <p className="m-0 font-mono text-[10.5px] uppercase tracking-[0.12em] text-acid">
        Executive dashboard · Stellar Testnet
      </p>
      <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[620] leading-[1.02] tracking-[-0.05em]">
        {session.activeOrg.name} workspace
      </h1>
      <p className="m-0 max-w-[620px] text-[13.5px] text-muted">
        Signed in as {session.user.name} ({session.user.email}). Live KPIs, batch ledger and compliance
        audit log are ready in the next workspace slice.
      </p>
    </main>
  );
}
