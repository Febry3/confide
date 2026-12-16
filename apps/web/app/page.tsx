import Link from "next/link";

const features = [
  {
    icon: "AI",
    tag: "Intake",
    title: "Read-only AI auditor",
    description:
      "Upload multi-currency payroll CSVs or vendor invoice PDFs and images. Strict schema extraction is followed by deterministic math, duplicate, KYC and policy-cap checks.",
  },
  {
    icon: "FX",
    tag: "Oracle",
    title: "Reflector FX & solvency",
    description:
      "Convert CLP, TRY, IDR and USD obligations into exact integer stroops with oracle timestamps and a hard 100% reserve invariant before any escrow lock.",
  },
  {
    icon: "ZK",
    tag: "Circom · BN254",
    title: "Compliance proofs",
    description:
      "Each payout leaf commits a secret, exact USDC amount, KYC flag and batch ID inside a Poseidon Merkle tree. Only the root reaches Soroban.",
  },
  {
    icon: "ES",
    tag: "Trustless Work",
    title: "Non-custodial escrow",
    description:
      "Deploy and fund a per-batch USDC escrow for the exact solvency total, then trigger release only when a valid ZK claim is verified on-chain.",
  },
  {
    icon: "PK",
    tag: "Passkey Kit",
    title: "Seedless contractor claims",
    description:
      "Contractors open a private claim link and use Face ID, Touch ID or Windows Hello to provision a fresh Stellar smart wallet — no seed phrases or extensions.",
  },
  {
    icon: "SDK",
    tag: "Reusable",
    title: "ZK Compliance SDK",
    description:
      "Merkle builder, claim credentials, browser Groth16 prover, Soroban BN254 serializers and typed verifier bindings packaged for Stellar builders.",
  },
];

const steps = [
  {
    index: "01",
    title: "AI audit",
    description: "Structured extraction + deterministic validator gates approval on unresolved errors.",
    code: "DUPLICATE_INVOICE / MATH_MISMATCH",
  },
  {
    index: "02",
    title: "FX + solvency",
    description: "Reflector prices each payout into stroops and enforces an exact batch reserve match.",
    code: "sum(leaf) === totalFunding",
  },
  {
    index: "03",
    title: "Lock escrow",
    description: "Trustless Work funds the batch; only Merkle root + escrow linkage are committed on Soroban.",
    code: "commit_batch(root, escrow, total)",
  },
  {
    index: "04",
    title: "Private claim",
    description: "Browser Groth16 proof binds recipient smart wallet and exact amount; nullifier prevents replay.",
    code: "verify_claim(proof, publicInputs)",
  },
];

const flowRows = [
  { color: "", label: "AI audit — deterministic schema & anomalies", meta: "2.1s" },
  { color: "indigo", label: "Reflector FX — CLP · TRY · IDR → USDC", meta: "fresh" },
  { color: "amber", label: "Poseidon Merkle tree — depth 20", meta: "3 leaves" },
  { color: "emerald", label: "Soroban verifier — BN254 pairing check", meta: "on-chain" },
];

export default function HomePage() {
  return (
    <main className="landing">
      <section className="hero">
        <div className="hero-copy">
          <div className="hero-pill">
            <span className="network-dot" aria-hidden="true" />
            <span>Stellar Testnet</span>
            <span>·</span>
            <strong>4/4 bonus tools</strong>
          </div>
          <h1 className="hero-title">
            Payroll that stays
            <br />
            <em>private.</em> Proof that doesn&apos;t.
          </h1>
          <p className="hero-sub">
            Confidential B2B payroll and vendor escrow in USDC. Salaries and recipient identities never
            touch the public ledger, while every claim proves KYC compliance with a Groth16 proof verified
            on Soroban.
          </p>
          <div className="hero-actions">
            <Link href="/employer" className="btn">
              Open Employer Dashboard
              <span aria-hidden="true">→</span>
            </Link>
            <a href="#protocol" className="btn btn-secondary">
              See the protocol
            </a>
          </div>
          <div className="hero-metrics">
            <div>
              <div className="hero-metric-label">Proof system</div>
              <div className="hero-metric-value">Groth16 · BN254</div>
            </div>
            <div>
              <div className="hero-metric-label">On-chain state</div>
              <div className="hero-metric-value">Root + nullifier only</div>
            </div>
            <div>
              <div className="hero-metric-label">Escrow</div>
              <div className="hero-metric-value">100% reserve match</div>
            </div>
          </div>
        </div>

        <div className="hero-visual">
          <div className="code-card">
            <div className="code-head">
              <div className="code-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
              <span className="code-title">batch / lock-escrow</span>
              <span className="code-badge">SOLVENT · 100%</span>
            </div>
            <div className="code-body">
              <div className="code-line">
                <span className="c-muted">// payout leaf — never leaves the browser</span>
              </div>
              <div className="code-line">
                <span className="c-key">leaf</span> = <span className="c-fn">Poseidon</span>(
                <span className="c-str">secret</span>, <span className="c-str">amount</span>,{" "}
                <span className="c-num">1</span>, <span className="c-str">batchId</span>)
              </div>
              <div className="code-line">
                <span className="c-key">nullifier</span> = <span className="c-fn">Poseidon</span>(
                <span className="c-str">secret</span>, <span className="c-str">batchId</span>)
              </div>
              <div className="code-divider" />
              <div className="code-line">
                <span className="c-muted">// committed on-chain</span>
              </div>
              <div className="code-line">
                <span className="c-fn">commit_batch</span>(
              </div>
              <div className="code-line">
                {"  "}
                <span className="c-key">merkleRoot</span>:{" "}
                <span className="c-str">&quot;1ab67f11…a719&quot;</span>,
              </div>
              <div className="code-line">
                {"  "}
                <span className="c-key">totalAmount</span>:{" "}
                <span className="c-num">36_435_000_000n</span>
              </div>
              <div className="code-line">)</div>
              <div className="code-divider" />
              <div className="code-line">
                <span className="c-muted">// salaries & identities leaked: </span>
                <span className="c-str">0 bytes</span>
              </div>
            </div>
            <div className="flow-rows">
              {flowRows.map((row) => (
                <div className="flow-row" key={row.label}>
                  <span className={`flow-dot ${row.color}`} aria-hidden="true" />
                  <span>{row.label}</span>
                  <span className="flow-meta">{row.meta}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="landing-section" aria-labelledby="capabilities-heading">
        <div className="landing-section-head">
          <div>
            <p className="eyebrow">Built for confidential payouts</p>
            <h2 className="section-title" id="capabilities-heading">
              Everything in one private batch.
            </h2>
          </div>
          <p className="section-sub">
            From messy multi-currency spreadsheets to an on-chain compliance proof — without exposing a
            single salary.
          </p>
        </div>
        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.title}>
              <div className="feature-top">
                <span className="feature-icon" aria-hidden="true">
                  {feature.icon}
                </span>
                <span className="feature-tag">{feature.tag}</span>
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section" id="protocol" aria-labelledby="protocol-heading">
        <div className="landing-section-head">
          <div>
            <p className="eyebrow">Protocol flow</p>
            <h2 className="section-title" id="protocol-heading">
              Four steps from invoice to private payout.
            </h2>
          </div>
          <p className="section-sub">
            Each boundary is swappable for deterministic testing; production adapters target Stellar
            Testnet services.
          </p>
        </div>
        <div className="protocol-grid">
          {steps.map((step) => (
            <div className="protocol-step" key={step.index}>
              <span className="protocol-index">{step.index}</span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
              <div className="protocol-code">{step.code}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="landing-section" aria-labelledby="cta-heading">
        <div className="landing-section-head" style={{ marginBottom: 0 }}>
          <div>
            <p className="eyebrow">Live on Stellar Testnet</p>
            <h2 className="section-title" id="cta-heading">
              Ready to lock a confidential batch?
            </h2>
          </div>
          <div className="row">
            <Link href="/employer" className="btn">
              Launch Employer Dashboard
            </Link>
            <Link href="/employer" className="btn btn-secondary">
              Load sample Q4 payroll
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
