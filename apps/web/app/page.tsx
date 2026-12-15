import Link from "next/link";

export default function HomePage() {
  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: "64px 24px" }}>
      <h1 style={{ fontSize: 36, marginBottom: 8 }}>
        Compliant Confidential B2B Payroll &amp; Vendor Escrow
      </h1>
      <p className="muted" style={{ fontSize: 16, maxWidth: 680 }}>
        Pay global contractors and vendors in USDC on Stellar Testnet without exposing
        individual salaries on-chain, while proving KYC compliance with zero-knowledge proofs.
      </p>
      <div className="row" style={{ marginTop: 28 }}>
        <Link className="btn" href="/employer" style={{ textDecoration: "none" }}>
          Open Employer Dashboard
        </Link>
      </div>
    </main>
  );
}
