import type { ReactNode } from "react";
import type { Metadata } from "next";
import "./globals.css";
import { DesignSystemToaster } from "@/components/design-system/sonner";

export const metadata: Metadata = {
  title: {
    default: "Confide · Confidential Payroll & Vendor Escrow on Stellar",
    template: "%s · Confide",
  },
  description:
    "Compliant confidential payroll and vendor escrow on Stellar Testnet with Groth16 ZK compliance proofs on Soroban.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <DesignSystemToaster />
      </body>
    </html>
  );
}
