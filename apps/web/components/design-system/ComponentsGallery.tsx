"use client";

import { useState } from "react";
import { Badge, Button, Card, Input, SegmentedControl, Select, Textarea, Toggle, cn } from "./primitives";
import { DotMatrix } from "./charts";
import { SectionShell, SmallLabel, StoryCard, type PushToast } from "./StoryParts";
import { Icon } from "./icons";

const matrixValues = [
  0.1, 0.2, 0.1, 0.3, 0.2, 0.4, 0.2, 0.1, 0.2, 0.35, 0.25, 0.2, 0.3, 0.55, 0.8, 0.65, 0.45, 0.3, 0.25, 0.2, 0.15,
  0.2, 0.1, 0.15,
];

function CheckRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded-[5px] border-ds-line-strong"
        style={{ accentColor: "var(--color-ds-blue)" }}
      />
      <span className="min-w-0">
        <span className="block text-[13px] font-medium leading-snug text-ds-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-[11.5px] leading-snug text-ds-muted">{description}</span> : null}
      </span>
    </label>
  );
}

function ControlsDemo({ pushToast }: { pushToast: PushToast }) {
  const [recipient, setRecipient] = useState("Maya Chen");
  const [wallet, setWallet] = useState("GDKRY7GNU3CJQX6FMT2BIPW5ELSZAHOV4DKRY7GNU3CJQX6FMT2BIPW5");
  const [currency, setCurrency] = useState("CLP");
  const [amount, setAmount] = useState("1250000");
  const [note, setNote] = useState("Design milestone · due 20 Dec 2026");
  const [autoConvert, setAutoConvert] = useState(true);
  const [notify, setNotify] = useState(false);
  const [kycVerified, setKycVerified] = useState(true);
  const [taxId, setTaxId] = useState(true);
  const [search, setSearch] = useState("");
  const [speed, setSpeed] = useState<"standard" | "instant" | "scheduled">("standard");

  const walletValid = wallet.length === 0 || /^[GC][A-Z2-7]{10,}$/.test(wallet);
  const amountNumber = Number(amount);
  const amountInvalid = amount.length > 0 && (!Number.isFinite(amountNumber) || amountNumber <= 0);

  return (
    <>
      <SectionShell
        id="controls"
        index="07"
        eyebrow="Components"
        title="Inputs & controls"
        description="Fields are quiet until touched: a white well, a soft inner shadow and a blue focus ring. Validation is text plus color, never color alone."
      >
        <div className="space-y-4">
          <StoryCard
            title="Recipient form"
            description="Controlled inputs with inline validation and a live state readout. Try clearing the wallet field or editing the amount."
            meta="Live"
          >
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => event.preventDefault()}>
                <div className="sm:col-span-2">
                  <label htmlFor="ds-recipient" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
                    Recipient name
                  </label>
                  <Input
                    id="ds-recipient"
                    value={recipient}
                    onChange={(event) => setRecipient(event.target.value)}
                    placeholder="e.g. Maya Chen"
                    autoComplete="off"
                  />
                </div>

                <div>
                  <label htmlFor="ds-wallet" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
                    Stellar wallet
                  </label>
                  <Input
                    id="ds-wallet"
                    value={wallet}
                    invalid={!walletValid}
                    onChange={(event) => setWallet(event.target.value.toUpperCase())}
                    placeholder="G… or C… smart wallet"
                    className="font-ds-mono text-[12px] tracking-[-0.01em]"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <p
                    className={cn(
                      "mb-0 mt-1.5 text-[11.5px] leading-snug",
                      walletValid ? "text-ds-faint" : "text-ds-red",
                    )}
                  >
                    {walletValid
                      ? "G… for an existing account, C… for a Passkey smart wallet."
                      : "Enter a valid Stellar public key or contract address (G… / C…)."}
                  </p>
                </div>

                <div>
                  <label htmlFor="ds-currency" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
                    Local currency
                  </label>
                  <div className="relative">
                    <Select
                      id="ds-currency"
                      value={currency}
                      onChange={(event) => setCurrency(event.target.value)}
                    >
                      <option value="CLP">CLP — Chilean peso</option>
                      <option value="TRY">TRY — Turkish lira</option>
                      <option value="IDR">IDR — Indonesian rupiah</option>
                      <option value="USD">USD — US dollar</option>
                    </Select>
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ds-faint">
                      <Icon name="chevron-down" size={15} />
                    </span>
                  </div>
                  <p className="mb-0 mt-1.5 text-[11.5px] leading-snug text-ds-faint">
                    Priced to USDC via Reflector at lock time.
                  </p>
                </div>

                <div>
                  <label htmlFor="ds-amount" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
                    Local amount
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-ds-mono text-[11px] text-ds-faint">
                      {currency}
                    </span>
                    <Input
                      id="ds-amount"
                      value={amount}
                      invalid={amountInvalid}
                      onChange={(event) => setAmount(event.target.value.replace(/[^\d.]/g, ""))}
                      inputMode="decimal"
                      className="pl-[52px] text-right font-ds-mono text-[12.5px] tabular-nums"
                    />
                  </div>
                  <p
                    className={cn(
                      "mb-0 mt-1.5 text-[11.5px] leading-snug",
                      amountInvalid ? "text-ds-red" : "text-ds-faint",
                    )}
                  >
                    {amountInvalid ? "Amount must be greater than zero." : "Integer units in the local currency."}
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="ds-note" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
                    Milestone note <span className="font-normal text-ds-faint">(optional)</span>
                  </label>
                  <Textarea
                    id="ds-note"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    rows={3}
                    placeholder="What is this payout for?"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:col-span-2">
                  <Button
                    variant="primary"
                    leadingIcon={<Icon name="check" size={16} />}
                    onClick={() =>
                      pushToast({
                        tone: "success",
                        title: "Recipient saved",
                        message: `${recipient || "Unnamed recipient"} · ${currency} ${amountNumber.toLocaleString("en-US")}`,
                      })
                    }
                  >
                    Save recipient
                  </Button>
                  <Button variant="ghost" onClick={() => setWallet("")}>
                    Clear wallet
                  </Button>
                </div>
              </form>

              <div className="flex flex-col gap-4">
                <Card className="rounded-[18px] bg-ds-surface p-4 shadow-none">
                  <div className="flex items-center justify-between gap-2">
                    <SmallLabel>Live state</SmallLabel>
                    <Badge tone={walletValid && !amountInvalid ? "green" : "red"} dot>
                      {walletValid && !amountInvalid ? "Valid" : "Check fields"}
                    </Badge>
                  </div>
                  <dl className="mb-0 mt-3 space-y-2.5">
                    {[
                      ["recipient", recipient || "—"],
                      ["wallet", wallet ? `${wallet.slice(0, 8)}…${wallet.slice(-6)}` : "—"],
                      ["local", `${currency} ${amount || "0"}`],
                      ["rail", speed],
                    ].map(([key, value]) => (
                      <div key={key} className="flex items-baseline justify-between gap-3">
                        <dt className="font-ds-mono text-[10.5px] text-ds-faint">{key}</dt>
                        <dd className="m-0 truncate font-ds-mono text-[11px] text-ds-ink-soft">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>
                <Card className="rounded-[18px] bg-ds-surface p-4 shadow-none">
                  <SmallLabel>Payout options</SmallLabel>
                  <div className="mt-3 space-y-3.5">
                    <Toggle
                      checked={autoConvert}
                      onChange={setAutoConvert}
                      label="Auto-convert to USDC"
                      description="Use the freshest Reflector quote."
                    />
                    <Toggle
                      checked={notify}
                      onChange={setNotify}
                      label="Email receipt"
                      description="Send a private claim link to the recipient."
                    />
                  </div>
                </Card>
              </div>
            </div>
          </StoryCard>

          <div className="grid gap-4 lg:grid-cols-3">
            <StoryCard title="Search" description="Icon-prefixed field with controlled value." meta="Default">
              <label htmlFor="ds-search" className="sr-only">
                Search recipients
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ds-faint">
                  <Icon name="search" size={16} />
                </span>
                <Input
                  id="ds-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search recipients, invoices…"
                  className="pl-9"
                />
              </div>
              <p className="mb-0 mt-2 text-[11.5px] text-ds-muted">
                {search.trim() ? `Searching for “${search.trim()}”` : "Try typing “Maya” or an invoice ID."}
              </p>
            </StoryCard>

            <StoryCard title="Checkboxes & radios" description="Native semantics, 16px hit target, blue accent." meta="Selected">
              <div className="space-y-3">
                <CheckRow
                  label="KYC verified"
                  description="Required before a payout leaf can be created."
                  checked={kycVerified}
                  onChange={setKycVerified}
                />
                <CheckRow
                  label="Tax ID on file"
                  description="Stored off-chain; never published."
                  checked={taxId}
                  onChange={setTaxId}
                />
                <fieldset className="m-0 border-0 p-0 pt-1">
                  <legend className="mb-2 p-0 text-[11.5px] font-medium text-ds-muted">Payout rail</legend>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {(["standard", "instant"] as const).map((rail) => (
                      <label key={rail} className="flex cursor-pointer items-center gap-2 text-[13px] text-ds-ink">
                        <input
                          type="radio"
                          name="ds-rail"
                          value={rail}
                          checked={speed === rail}
                          onChange={() => setSpeed(rail)}
                          className="h-4 w-4 cursor-pointer"
                          style={{ accentColor: "var(--color-ds-blue)" }}
                        />
                        <span className="capitalize">{rail}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            </StoryCard>

            <StoryCard title="States & segmented" description="Error, disabled and a sliding segmented control." meta="Interactive">
              <div className="space-y-3.5">
                <div>
                  <label htmlFor="ds-cap" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
                    Policy cap (USD)
                  </label>
                  <Input id="ds-cap" defaultValue="12500" invalid />
                  <p className="mb-0 mt-1.5 text-[11.5px] text-ds-red">Exceeds the $10,000 single-payout policy cap.</p>
                </div>
                <div>
                  <label htmlFor="ds-disabled" className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">
                    Escrow contract ID
                  </label>
                  <Input id="ds-disabled" value="CBFG…4KQ2" disabled readOnly className="font-ds-mono text-[11.5px]" />
                </div>
                <div>
                  <span className="mb-1.5 block text-[12.5px] font-medium text-ds-ink">Payout speed</span>
                  <SegmentedControl
                    label="Payout speed"
                    value={speed}
                    onChange={setSpeed}
                    options={[
                      { value: "standard", label: "Standard" },
                      { value: "instant", label: "Instant" },
                      { value: "scheduled", label: "Scheduled" },
                    ]}
                    className="w-full"
                  />
                </div>
              </div>
            </StoryCard>
          </div>
        </div>
      </SectionShell>
    </>
  );
}

function BadgesSection() {
  return (
    <SectionShell
      id="badges"
      index="08"
      eyebrow="Components"
      title="Badges & status"
      description="Pills communicate state at a glance. Use a leading dot when the badge reflects a live workflow state; omit it for static metadata."
    >
      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <StoryCard title="Status tones" description="Seven tones, each with a soft fill, hairline border and text-safe ink." meta="7 tones">
          <div className="flex flex-wrap gap-2.5">
            <Badge>Draft</Badge>
            <Badge tone="blue" dot>
              In review
            </Badge>
            <Badge tone="green" dot>
              Settled
            </Badge>
            <Badge tone="amber" dot>
              Needs review
            </Badge>
            <Badge tone="orange" dot>
              Funding
            </Badge>
            <Badge tone="red" dot>
              Blocked
            </Badge>
            <Badge tone="violet" dot>
              Proof verified
            </Badge>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-ds-line bg-ds-surface px-2.5 py-1 font-ds-mono text-[10.5px] text-ds-muted">
              12 rows
            </span>
            <span className="rounded-full border border-ds-line bg-ds-surface px-2.5 py-1 font-ds-mono text-[10.5px] text-ds-muted">
              3 warnings
            </span>
            <span className="rounded-full border border-ds-line bg-ds-surface px-2.5 py-1 font-ds-mono text-[10.5px] text-ds-muted">
              0 errors
            </span>
            <span className="rounded-full bg-ds-ink px-2.5 py-1 font-ds-mono text-[10.5px] text-white">v0.1</span>
          </div>
        </StoryCard>

        <StoryCard title="Inline usage" description="Badges sit on the same baseline as the row title, never floating alone." meta="Composite">
          <div className="overflow-hidden rounded-[16px] border border-ds-line bg-ds-surface">
            <div className="flex items-center justify-between gap-3 border-b border-ds-line/70 px-4 py-3">
              <div>
                <p className="m-0 text-[13px] font-[560] text-ds-ink">Q4 Contractor Payroll</p>
                <p className="m-0 mt-0.5 font-ds-mono text-[10.5px] text-ds-faint">#8f2a…c19e · 3 rows</p>
              </div>
              <Badge tone="orange" dot>
                Funding
              </Badge>
            </div>
            <div className="divide-y divide-ds-line/60">
              {[
                { id: "INV-CLP-001", amount: "1,260.00 USDC", tone: "green" as const, label: "KYC verified" },
                { id: "INV-TRY-002", amount: "2,400.00 USDC", tone: "green" as const, label: "KYC verified" },
                { id: "INV-IDR-003", amount: "1,150.00 USDC", tone: "red" as const, label: "MISSING_KYC" },
              ].map((row) => (
                <div key={row.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="m-0 font-ds-mono text-[11.5px] text-ds-ink-soft">{row.id}</p>
                    <p className="m-0 mt-0.5 font-ds-mono text-[10.5px] text-ds-faint">{row.amount}</p>
                  </div>
                  <Badge tone={row.tone}>{row.label}</Badge>
                </div>
              ))}
            </div>
          </div>
        </StoryCard>
      </div>
    </SectionShell>
  );
}

function SurfacesSection({ pushToast }: { pushToast: PushToast }) {
  const [copied, setCopied] = useState(false);

  async function copyRoot() {
    try {
      await navigator.clipboard.writeText("0x1ab67f11a719");
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      pushToast({ tone: "success", title: "Merkle root copied", message: "0x1ab67f11…a719 is on your clipboard." });
    } catch {
      setCopied(false);
      pushToast({ tone: "error", title: "Copy failed", message: "Select the root manually: 0x1ab67f11…a719" });
    }
  }

  return (
    <SectionShell
      id="surfaces"
      index="09"
      eyebrow="Components"
      title="Cards & tables"
      description="Bento cards carry one metric, one object or one decision each. Tables stay airy, left-align text, right-align tabular numbers and attach status to the row."
    >
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Card interactive className="flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-ds-orange-soft text-ds-orange-ink">
                  <Icon name="wallet" size={16} />
                </span>
                <span className="text-[13px] font-medium text-ds-muted">Protected volume</span>
              </div>
              <Badge tone="green">↗ 8.2%</Badge>
            </div>
            <p className="mb-0 mt-5 text-[34px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink">
              $48,250<span className="text-[22px] text-ds-muted">.00</span>
            </p>
            <p className="mb-0 mt-1.5 text-[12.5px] text-ds-muted">Across 4 active batches</p>
            <div className="mt-auto pt-6">
              <DotMatrix
                values={matrixValues}
                tone="orange"
                label="Protected volume trend over the last 24 days, peaking mid-period"
                className="max-w-[260px]"
              />
            </div>
          </Card>

          <Card interactive className="flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="blue" dot>
                Funding
              </Badge>
              <span className="font-ds-mono text-[10.5px] text-ds-faint">Batch #8f2a…c19e</span>
            </div>
            <h4 className="mb-0 mt-4 text-[17px] font-[560] tracking-[-0.025em] text-ds-ink">
              Q4 Contractor Payroll
            </h4>
            <p className="mb-0 mt-1 text-[12.5px] text-ds-muted">3 recipients · CLP, TRY, IDR</p>
            <dl className="mb-0 mt-4 divide-y divide-ds-line/70 border-y border-ds-line/70">
              {[
                ["Escrow", "Trustless Work"],
                ["Proof", "Groth16 · BN254"],
                ["On-chain", "Root + nullifier only"],
              ].map(([key, value]) => (
                <div key={key} className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-[12px] text-ds-muted">{key}</dt>
                  <dd className="m-0 text-[12px] font-medium text-ds-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4 w-full"
              trailingIcon={<Icon name="arrow-right" size={14} />}
              onClick={() =>
                pushToast({ tone: "info", title: "Opening batch preview", message: "Pattern preview only — no funds move." })
              }
            >
              View batch
            </Button>
          </Card>

          <Card interactive className="flex flex-col md:col-span-2 xl:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-ds-violet-soft text-ds-violet">
                  <Icon name="shield" size={16} />
                </span>
                <span className="text-[13px] font-medium text-ds-muted">ZK compliance</span>
              </div>
              <Badge tone="green" dot>
                Verified
              </Badge>
            </div>
            <div className="mt-5 space-y-3">
              {[
                ["Merkle root", "0x1ab67f11…a719"],
                ["Nullifier", "19402…88213"],
                ["Commitment", "Root + nullifier only"],
              ].map(([key, value]) => (
                <div key={key}>
                  <SmallLabel>{key}</SmallLabel>
                  <p className="m-0 mt-1 break-all font-ds-mono text-[11.5px] text-ds-ink-soft">{value}</p>
                </div>
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="mt-4 w-fit"
              leadingIcon={<Icon name={copied ? "check" : "copy"} size={14} />}
              onClick={() => void copyRoot()}
            >
              {copied ? "Copied root" : "Copy Merkle root"}
            </Button>
          </Card>
        </div>

        <StoryCard
          title="Recent batches table"
          description="Hairline row dividers, 44px rows, right-aligned tabular amounts and a status attached to every record."
          meta="Responsive scroll"
          stage="plain"
          stageClassName="p-0 sm:p-0"
        >
          <div className="ds-scrollbar-none overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-ds-line">
                  {["Batch", "Reference", "Amount", "Status", "Rail / proof"].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className={cn(
                        "px-5 py-3 font-ds-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ds-faint sm:first:pl-6",
                        heading === "Amount" && "text-right",
                      )}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    name: "Q4 Contractor Payroll",
                    ref: "#8f2a…c19e",
                    amount: "$36,435.00",
                    tone: "green" as const,
                    status: "Settled",
                    rail: "Trustless Work · ZK",
                  },
                  {
                    name: "Design retainer — Nov",
                    ref: "#a12c…9f04",
                    amount: "$4,800.00",
                    tone: "blue" as const,
                    status: "In review",
                    rail: "Awaiting approval",
                  },
                  {
                    name: "Translation vendor",
                    ref: "#77de…1b62",
                    amount: "$2,150.00",
                    tone: "amber" as const,
                    status: "Needs KYC",
                    rail: "Blocked on row 3",
                  },
                  {
                    name: "Audit milestone",
                    ref: "#c4b0…8e11",
                    amount: "$4,865.00",
                    tone: "orange" as const,
                    status: "Funding",
                    rail: "Fystack → escrow",
                  },
                ].map((row) => (
                  <tr
                    key={row.ref}
                    className="border-b border-ds-line/70 transition-colors duration-150 last:border-b-0 hover:bg-ds-surface-soft"
                  >
                    <td className="px-5 py-3.5 sm:first:pl-6">
                      <span className="text-[13px] font-medium text-ds-ink">{row.name}</span>
                    </td>
                    <td className="px-5 py-3.5 font-ds-mono text-[11px] text-ds-muted">{row.ref}</td>
                    <td className="px-5 py-3.5 text-right font-ds-mono text-[12px] tabular-nums text-ds-ink">
                      {row.amount}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={row.tone} dot>
                        {row.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-[12.5px] text-ds-muted">{row.rail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ds-line px-5 py-3.5 text-[11.5px] text-ds-muted sm:px-6">
            <span>4 batches · updated 2 min ago</span>
            <span className="font-ds-mono text-[11px] tabular-nums text-ds-ink">Total $48,250.00</span>
          </div>
        </StoryCard>

        <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          <StoryCard title="Alerts & anomalies" description="Inline notices pair an icon with a plain-language sentence." meta="Semantic tints">
            <div className="space-y-2.5">
              <div className="flex items-start gap-3 rounded-[14px] border border-ds-red/20 bg-ds-red-soft px-3.5 py-3">
                <span className="mt-0.5 text-ds-red">
                  <Icon name="alert" size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="m-0 text-[12.5px] font-medium text-ds-red">MISSING_KYC · INV-IDR-003</p>
                  <p className="mb-0 mt-0.5 text-[12px] leading-relaxed text-ds-red/90">
                    Recipient has no verified KYC flag. Approval stays blocked until this row is resolved.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    pushToast({ tone: "success", title: "Row resolved (preview)", message: "INV-IDR-003 KYC flag set to verified." })
                  }
                >
                  Resolve
                </Button>
              </div>
              <div className="flex items-start gap-3 rounded-[14px] border border-ds-amber/20 bg-ds-amber-soft px-3.5 py-3">
                <span className="mt-0.5 text-ds-amber">
                  <Icon name="alert" size={16} />
                </span>
                <div className="min-w-0">
                  <p className="m-0 text-[12.5px] font-medium text-ds-amber">MATH_MISMATCH · INV-TRY-002</p>
                  <p className="mb-0 mt-0.5 text-[12px] leading-relaxed text-[#7a5200]">
                    Line items differ from the invoice total by 120 TRY. Review before FX pricing.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-[14px] border border-ds-green/20 bg-ds-green-soft px-3.5 py-3">
                <span className="mt-0.5 text-ds-green">
                  <Icon name="check-circle" size={16} />
                </span>
                <div className="min-w-0">
                  <p className="m-0 text-[12.5px] font-medium text-ds-green">Batch approved · ready for pricing</p>
                  <p className="mb-0 mt-0.5 text-[12px] leading-relaxed text-[#116233]">
                    Reflector FX quotes can now be fetched for 3 recipients.
                  </p>
                </div>
              </div>
            </div>
          </StoryCard>

          <StoryCard title="Empty state" description="Teach the next action instead of only announcing absence." meta="Zero rows">
            <div className="flex h-full min-h-[210px] flex-col items-center justify-center rounded-[16px] border border-dashed border-ds-line-strong bg-ds-surface/60 px-5 py-8 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-[14px] border border-ds-line bg-ds-surface text-ds-muted shadow-ds-card">
                <Icon name="file" size={19} />
              </span>
              <p className="mb-0 mt-3.5 text-[14px] font-[560] text-ds-ink">No audited rows yet</p>
              <p className="mb-0 mt-1 max-w-[280px] text-[12.5px] leading-relaxed text-ds-muted">
                Upload a payroll CSV or vendor invoice. The AI auditor is read-only and never holds keys.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-4"
                leadingIcon={<Icon name="plus" size={14} />}
                onClick={() =>
                  pushToast({ tone: "info", title: "Upload is mocked here", message: "Use the Employer Dashboard for the live flow." })
                }
              >
                Add payroll file
              </Button>
            </div>
          </StoryCard>
        </div>
      </div>
    </SectionShell>
  );
}

export function ComponentsGallery({ pushToast }: { pushToast: PushToast }) {
  return (
    <>
      <SectionShell
        id="buttons"
        index="06"
        eyebrow="Components"
        title="Buttons"
        description="One decisive action per region. Ink is the default primary, blue accent is reserved for the commit step in a workflow, and everything else recedes."
      >
        <div className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
          <StoryCard
            title="Variants, sizes & states"
            description="Every button uses a 12px radius, 1px inset highlight and a gentle press scale."
            meta="Live"
          >
            <div className="space-y-6">
              <div>
                <SmallLabel>Hierarchy</SmallLabel>
                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                  <Button
                    variant="primary"
                    leadingIcon={<Icon name="check" size={16} />}
                    onClick={() => pushToast({ tone: "success", title: "Batch approved", message: "3 rows cleared for Reflector FX pricing." })}
                  >
                    Approve batch
                  </Button>
                  <Button
                    variant="accent"
                    leadingIcon={<Icon name="lock" size={16} />}
                    onClick={() => pushToast({ tone: "info", title: "Ready to lock", message: "Preview action — no transaction was signed." })}
                  >
                    Lock batch escrow
                  </Button>
                  <Button variant="secondary">Load sample Q4</Button>
                  <Button variant="ghost">Cancel</Button>
                  <Button variant="danger">Reject row</Button>
                </div>
              </div>

              <div>
                <SmallLabel>Sizes & icon-only</SmallLabel>
                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                  <Button variant="primary" size="sm">
                    Small · 32
                  </Button>
                  <Button variant="primary" size="md">
                    Medium · 40
                  </Button>
                  <Button variant="primary" size="lg">
                    Large · 44
                  </Button>
                  <span aria-hidden="true" className="mx-1 h-6 w-px bg-ds-line" />
                  <Button variant="secondary" size="sm" iconOnly aria-label="Search">
                    <Icon name="search" size={15} />
                  </Button>
                  <Button variant="soft" size="md" iconOnly aria-label="Notifications">
                    <Icon name="bell" size={16} />
                  </Button>
                  <Button
                    variant="secondary"
                    size="lg"
                    iconOnly
                    aria-label="Copy claim link"
                    onClick={() => pushToast({ tone: "success", title: "Claim link copied", message: "Private link is on your clipboard." })}
                  >
                    <Icon name="copy" size={17} />
                  </Button>
                </div>
              </div>

              <div>
                <SmallLabel>States</SmallLabel>
                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                  <Button
                    variant="accent"
                    loading
                    leadingIcon={<Icon name="shield" size={16} />}
                  >
                    Generating proof…
                  </Button>
                  <Button variant="primary" disabled>
                    Approve batch
                  </Button>
                  <Button variant="secondary" disabled>
                    Load sample Q4
                  </Button>
                </div>
              </div>
            </div>
          </StoryCard>

          <StoryCard
            title="Anatomy"
            description="An icon clarifies the verb; it never replaces the label on a primary action."
            meta="Spec"
            stage="plain"
          >
            <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-ds-line-strong bg-ds-surface-soft px-4 py-7">
              <Button
                variant="accent"
                leadingIcon={<Icon name="lock" size={16} />}
                trailingIcon={<Icon name="arrow-right" size={16} />}
                onClick={() => pushToast({ tone: "info", title: "Escrow lock preview", message: "Anatomy sample — no transaction signed." })}
              >
                Lock batch escrow
              </Button>
              <div className="mt-5 grid w-full grid-cols-2 gap-2">
                {[
                  ["Height", "40px"],
                  ["Radius", "12px"],
                  ["Icon gap", "8px"],
                  ["Press scale", "0.975"],
                ].map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between rounded-[10px] border border-ds-line bg-ds-surface px-2.5 py-1.5">
                    <span className="text-[11px] text-ds-muted">{key}</span>
                    <span className="font-ds-mono text-[10.5px] text-ds-ink">{value}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 space-y-2 text-[12px] leading-relaxed">
              <p className="m-0 flex gap-2 text-ds-ink-soft">
                <span className="font-ds-mono text-ds-green">Do</span>
                Keep one primary or accent action per card or section.
              </p>
              <p className="m-0 flex gap-2 text-ds-muted">
                <span className="font-ds-mono text-ds-red">Don’t</span>
                Use icon-only buttons without an aria-label or tooltip.
              </p>
            </div>
          </StoryCard>
        </div>
      </SectionShell>

      <ControlsDemo pushToast={pushToast} />
      <BadgesSection />
      <SurfacesSection pushToast={pushToast} />
    </>
  );
}
