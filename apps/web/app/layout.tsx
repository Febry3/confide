import type { ReactNode } from "react";
import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import "./globals.css";

export const metadata: Metadata = {
  title: "Confide — Confidential Payroll & Vendor Escrow on Stellar",
  description:
    "Compliant confidential payroll and vendor escrow on Stellar Testnet with Groth16 ZK compliance proofs on Soroban.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="site-backdrop" aria-hidden="true" />
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
