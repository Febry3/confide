import type { ReactNode } from "react";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Confidential B2B Payroll & Vendor Escrow",
  description:
    "Compliant confidential payroll and vendor escrow on Stellar Testnet with ZK compliance proofs.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          background: "#0b1020",
          color: "#e8ecf8",
        }}
      >
        {children}
      </body>
    </html>
  );
}
