import Link from "next/link";
import { ArrowRight, Code2 } from "lucide-react";
import { DoodleDottedArc, DoodleSparkle } from "./Doodles";

const snippetLines: ReadonlyArray<ReadonlyArray<{ readonly text: string; readonly tone?: string }>> = [
  [
    { text: "import", tone: "text-[#9DB8FF]" },
    { text: " { buildMerkleTree, proveClaim, verifyOnSoroban } " },
    { text: "from", tone: "text-[#9DB8FF]" },
    { text: " " },
    { text: '"@payroll/zk-compliance"', tone: "text-[#8FE0D4]" },
    { text: ";" },
  ],
  [{ text: " " }],
  [
    { text: "const", tone: "text-[#9DB8FF]" },
    { text: " tree = " },
    { text: "buildMerkleTree", tone: "text-[#C7BCFF]" },
    { text: "(leaves);" },
  ],
  [
    { text: "const", tone: "text-[#9DB8FF]" },
    { text: " proof = " },
    { text: "await", tone: "text-[#9DB8FF]" },
    { text: " " },
    { text: "proveClaim", tone: "text-[#C7BCFF]" },
    { text: "({ tree, leaf });" },
  ],
  [
    { text: "const", tone: "text-[#9DB8FF]" },
    { text: " ok = " },
    { text: "await", tone: "text-[#9DB8FF]" },
    { text: " " },
    { text: "verifyOnSoroban", tone: "text-[#C7BCFF]" },
    { text: "(proof, { root, nullifier });" },
  ],
];

export default function BuilderBand() {
  return (
    <section aria-labelledby="builder-heading" className="bg-white px-4 py-10 sm:px-6 lg:py-16">
      <div className="relative mx-auto overflow-hidden rounded-[28px] bg-[#0B1626] text-[#EAF1FA] sm:rounded-[36px]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
          <DoodleDottedArc className="absolute -right-6 -top-8 w-36 text-white/[0.12]" />
          <DoodleSparkle className="absolute bottom-8 left-8 w-8 text-white/[0.12]" />
          <DoodleSparkle className="absolute left-[46%] top-8 hidden w-4 text-white/10 lg:block" />
        </div>
        <div className="relative grid gap-10 px-6 py-12 sm:px-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-center lg:gap-14 lg:px-14 lg:py-16">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[12px] font-medium text-[#A9BCD4]">
              <Code2 size={13} aria-hidden="true" />
              Reusable builder SDK
            </span>
            <h2
              id="builder-heading"
              className="m-0 mt-5 max-w-[480px] text-[clamp(30px,3.8vw,48px)] font-[600] leading-[1.04] tracking-[-0.045em] text-white"
            >
              Build confidential payouts into your own app.
            </h2>
            <p className="m-0 mt-5 max-w-[420px] text-[15.5px] leading-[1.65] text-[#A9BCD4]">
              Merkle builder, browser Groth16 prover and Soroban verifier bindings in one package.
            </p>
            <Link
              href="/dashboard/privacy"
              className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13.5px] font-semibold text-[#0B1626] transition-transform duration-200 hover:-translate-y-0.5"
            >
              Inspect the privacy explorer
              <ArrowRight size={15} aria-hidden="true" />
            </Link>

          </div>

          <div className="overflow-hidden rounded-[22px] border border-white/10 bg-white/[0.045] shadow-[0_30px_60px_-30px_rgba(0,0,0,0.65)]">
            <div className="flex items-center gap-3 border-b border-white/10 px-5 py-3.5">
              <div className="flex gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              </div>
              <span className="ml-1 text-[12px] font-medium text-[#A9BCD4]">prove-and-verify.ts</span>
            </div>
            <pre className="m-0 overflow-x-auto px-5 py-5 font-ds-sans text-[12.5px] leading-[1.9] text-[#DCE7F5] sm:px-6 sm:text-[13px]">
              {snippetLines.map((line, lineIndex) => (
                <div key={lineIndex} className="min-h-[1.9em] whitespace-pre">
                  {line.map((token, tokenIndex) => (
                    <span key={tokenIndex} className={token.tone}>
                      {token.text}
                    </span>
                  ))}
                </div>
              ))}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
