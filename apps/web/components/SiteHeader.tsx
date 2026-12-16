import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand" aria-label="Confide home">
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          <span className="brand-name">confide</span>
          <span className="brand-sub">payroll / escrow</span>
        </Link>
        <nav className="site-nav" aria-label="Primary">
          <Link href="/">Overview</Link>
          <Link href="/employer">Employer workspace</Link>
          <Link href="/employer#fx-heading">FX &amp; escrow</Link>
        </nav>
        <div className="site-header-meta">
          <span className="network-pill">
            <span className="network-dot" aria-hidden="true" />
            Stellar Testnet
          </span>
          <Link href="/employer" className="btn btn-small">
            Open app
          </Link>
        </div>
      </div>
    </header>
  );
}
