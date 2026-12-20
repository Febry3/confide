"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/design-system/icons";

const landingLinks = [
  { href: "#product", label: "Product" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#security", label: "Security" },
] as const;

export default function SiteFooter() {
  const pathname = usePathname();

  if (pathname !== "/") {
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

  return (
    <footer className="border-t border-ds-line bg-white">
      <div className="mx-auto max-w-[1320px] px-6 py-10 sm:px-10 xl:px-14">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-[320px]">
            <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Confide home">
              <BrandMark size={28} />
              <span className="text-[16px] font-semibold tracking-[-0.035em] text-ds-ink">
                confide
              </span>
            </Link>
            <p className="m-0 mt-3 text-[12.5px] leading-relaxed text-ds-muted">
              Compliant confidential B2B payroll, invoicing and vendor escrow in USDC on Stellar
              Testnet.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-10 gap-y-2 text-[13px] sm:grid-cols-3">
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-ds-faint">Landing</span>
              {landingLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="font-medium text-ds-muted transition-colors hover:text-ds-ink"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-ds-faint">Workspace</span>
              <Link
                href="/employer"
                className="font-medium text-ds-muted transition-colors hover:text-ds-ink"
              >
                Employer workspace
              </Link>
              <Link
                href="/my-payouts"
                className="font-medium text-ds-muted transition-colors hover:text-ds-ink"
              >
                My payouts
              </Link>
              <Link
                href="/login"
                className="font-medium text-ds-muted transition-colors hover:text-ds-ink"
              >
                Log in
              </Link>
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-ds-faint">Network</span>
              <span className="font-medium text-ds-muted">Stellar Testnet only</span>
              <span className="font-medium text-ds-muted">USDC settlement</span>
              <span className="font-medium text-ds-muted">Groth16 · BN254</span>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-ds-line pt-5 text-[11.5px] text-ds-faint">
          <span>Confide · confidential payroll and vendor escrow</span>
          <span>Stellar Testnet only · no mainnet deployment</span>
        </div>
      </div>
    </footer>
  );
}
