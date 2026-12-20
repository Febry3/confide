import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-white/[0.08] bg-[#08090b]/60">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-5 px-4 py-6 sm:px-7">
        <div className="flex items-center gap-2 text-[13px] font-semibold tracking-[-0.02em]">
          <span
            aria-hidden="true"
            className="grid h-[22px] w-[22px] place-items-center rounded-md bg-acid text-[11px] font-extrabold text-black"
          >
            C
          </span>
          <span>confide</span>
          <span className="ml-1.5 font-normal text-dim">
            Compliant confidential B2B payments on Stellar Testnet.
          </span>
        </div>
        <div className="flex flex-wrap gap-4 font-mono text-[10px] uppercase tracking-[0.05em] text-dim">
          <Link href="/my-payouts" className="hover:text-ink">
            My payouts
          </Link>
          <span>ZK on Soroban</span>
          <span>Reflector Oracle</span>
          <span>Trustless Work</span>
          <span>Passkey Smart Wallets</span>
        </div>
      </div>
    </footer>
  );
}
