"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { Icon } from "@/components/design-system/icons";
import {
  connectPasskeyWalletSession,
  type PasskeyWalletSession,
} from "@/lib/wallet/passkey-wallet-client";
import { formatStroops } from "@/lib/fx/math";
import { ui } from "@/lib/ds-ui";
import { connectFreighterWallet } from "@/lib/claim/freighter-adapter";
import { toast } from "@/components/design-system/sonner";

type WalletStep = 1 | 2 | 3;

const WALLET_STEPS: ReadonlyArray<{ step: WalletStep; label: string; description: string }> = [
  { step: 1, label: "Connect wallet", description: "Passkey authentication" },
  { step: 2, label: "Transfer details", description: "Recipient and amount" },
  { step: 3, label: "Review and send", description: "Confirm USDC transfer" },
];

function parseUsdcToStroops(input: string): string {
  const value = input.trim();
  if (!/^\d+(?:\.\d{1,7})?$/.test(value)) {
    throw new Error("Enter a positive USDC amount with up to 7 decimal places");
  }
  const [whole = "0", fraction = ""] = value.split(".");
  const stroops = BigInt(whole) * 10_000_000n + BigInt(`${fraction}0000000`.slice(0, 7));
  if (stroops <= 0n) throw new Error("Amount must be greater than 0");
  return stroops.toString();
}

export default function PasskeyWallet() {
  const [hydrated, setHydrated] = useState(false);
  const [step, setStep] = useState<WalletStep>(1);
  const [connecting, setConnecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const [balanceStroops, setBalanceStroops] = useState<string | null>(null);
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [freighterLoading, setFreighterLoading] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [sentAmountLabel, setSentAmountLabel] = useState("");
  const sessionRef = useRef<PasskeyWalletSession | null>(null);

  useEffect(() => {
    setHydrated(true);
  }, []);

  const refreshBalance = useCallback(async (session: PasskeyWalletSession) => {
    setRefreshing(true);
    try {
      const balance = await session.getUsdcBalanceStroops();
      setBalanceStroops(balance);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not read USDC balance");
    } finally {
      setRefreshing(false);
    }
  }, []);

  async function handleConnect() {
    setConnecting(true);
    setTxHash(null);
    try {
      const session = await connectPasskeyWalletSession();
      sessionRef.current = session;
      setAddress(session.address);
      await refreshBalance(session);
      toast.success("Passkey wallet connected");
      setStep(2);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Passkey connection failed");
    } finally {
      setConnecting(false);
    }
  }

  async function handleRefresh() {
    const session = sessionRef.current;
    if (!session) return;
    await refreshBalance(session);
  }

  function handleContinueToReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!address) {
      toast.error("Connect your passkey wallet first");
      setStep(1);
      return;
    }
    if (recipient.trim() === "") {
      toast.error("Enter a recipient Freighter address");
      return;
    }
    try {
      const amountStroops = parseUsdcToStroops(amount);
      if (balanceStroops !== null && BigInt(amountStroops) > BigInt(balanceStroops)) {
        throw new Error("Amount exceeds your wallet USDC balance");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Enter a valid USDC amount");
      return;
    }
    setTxHash(null);
    setStep(3);
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const session = sessionRef.current;
    if (!session) return;
    setSending(true);
    setTxHash(null);
    try {
      const amountStroops = parseUsdcToStroops(amount);
      if (balanceStroops !== null && BigInt(amountStroops) > BigInt(balanceStroops)) {
        throw new Error("Amount exceeds your wallet USDC balance");
      }
      const result = await session.sendUsdcTransfer({
        recipient,
        amountStroops,
      });
      setTxHash(result.txHash);
      setSentAmountLabel(amount.trim());
      toast.success(
        `Transfer confirmed · sent ${formatStroops(BigInt(amountStroops))} USDC to ${recipient.trim()}`,
      );
      setAmount("");
      await refreshBalance(session);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "USDC transfer failed");
    } finally {
      setSending(false);
    }
  }

  async function handleConnectFreighter() {
    setFreighterLoading(true);
    try {
      const connected = await connectFreighterWallet();
      setRecipient(connected.address);
      toast.success(`Connected Freighter Testnet wallet ${connected.address}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not connect Freighter");
    } finally {
      setFreighterLoading(false);
    }
  }

  async function handleCopyAddress() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      toast.success("Wallet address copied");
    } catch {
      toast.info("Copy unavailable; select the address manually");
    }
  }

  function resetTransfer() {
    setTxHash(null);
    setSentAmountLabel("");
    setRecipient("");
    setAmount("");
    setStep(2);
  }

  const formattedBalance =
    balanceStroops === null ? "Loading…" : `${formatStroops(BigInt(balanceStroops))} USDC`;
  const maxReachableStep: WalletStep = address ? 3 : 1;

  return (
    <main
      data-ready={hydrated ? "true" : "false"}
      className="mx-auto max-w-[920px] px-4 pb-20 pt-10 sm:px-7"
      aria-label="Passkey wallet"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className={ui.eyebrow}>Contractor smart wallet · Stellar Testnet</p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em] text-ds-ink">
            Passkey Wallet
          </h1>
          <p className="m-0 max-w-[680px] text-[13.5px] leading-relaxed text-ds-muted">
            Reconnect with your device passkey, check your USDC balance, and send Testnet USDC to a
            Freighter wallet. No seed phrase is needed.
          </p>
        </div>
        <Link href="/my-payouts" className={ui.btnSecondary}>
          <Icon name="receipt" size={14} /> My Payouts
        </Link>
      </div>

      <div className="mb-5 flex flex-wrap gap-2" aria-label="Wallet safeguards">
        <span className={ui.chip}>
          <Icon name="shield" size={12} /> No seed phrase
        </span>
        <span className={ui.chip}>
          <Icon name="sparkles" size={12} /> Passkey biometrics
        </span>
        <span className={ui.chipAccent}>
          <Icon name="wallet" size={12} /> $0 gas via OpenZeppelin Relayer
        </span>
      </div>

      <section className="overflow-hidden rounded-[16px] border border-ds-line bg-ds-surface shadow-ds-card">
        <ol
          className="grid grid-cols-3 border-b border-ds-line bg-ds-surface-soft"
          aria-label="Wallet transfer progress"
        >
          {WALLET_STEPS.map((item) => {
            const active = step === item.step;
            const complete = step > item.step || (item.step === 1 && Boolean(address) && step > 1);
            const reachable =
              item.step <= maxReachableStep &&
              (item.step !== 3 || step === 3 || Boolean(txHash));
            return (
              <li
                key={item.step}
                className={`relative border-r border-ds-line last:border-r-0 ${
                  active ? "bg-ds-surface" : ""
                }`}
              >
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => {
                    if (reachable) {
                      setTxHash(null);
                      setStep(item.step);
                    }
                  }}
                  aria-current={active ? "step" : undefined}
                  className={`flex w-full items-start gap-2.5 px-3 py-3.5 text-left transition-colors sm:gap-3 sm:px-5 sm:py-4 ${
                    reachable ? "hover:bg-ds-surface" : "cursor-default"
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[11.5px] font-medium ${
                      complete
                        ? "border-ds-green/20 bg-ds-green-soft text-ds-green"
                        : active
                          ? "border-ds-blue bg-ds-blue text-white"
                          : "border-ds-line bg-ds-surface text-ds-faint"
                    }`}
                  >
                    {complete ? <Icon name="check" size={13} /> : item.step}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block truncate text-[12.5px] font-medium ${
                        active ? "text-ds-ink" : complete ? "text-ds-ink-soft" : "text-ds-muted"
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="mt-0.5 hidden truncate text-[11px] text-ds-faint sm:block">
                      {item.description}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="p-5 sm:p-6">
          {step === 1 ? (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-ds-blue-soft text-ds-blue">
                    <Icon name="wallet" size={18} />
                  </span>
                  <div>
                    <p className="m-0 text-[11.5px] font-medium text-ds-faint">Step 1 of 3</p>
                    <h2
                      id="wallet-connect-heading"
                      className="mb-1 mt-0.5 text-[18px] font-[560] tracking-[-0.03em] text-ds-ink"
                    >
                      Connect Passkey Wallet
                    </h2>
                    <p className="m-0 text-[12.5px] leading-relaxed text-ds-muted">
                      Authenticate with the passkey created on this browser origin.
                    </p>
                  </div>
                </div>
                <span
                  className={
                    address
                      ? "inline-flex items-center gap-1.5 rounded-full border border-ds-green/15 bg-ds-green-soft px-2.5 py-1 text-[11px] font-medium text-ds-green"
                      : "inline-flex items-center gap-1.5 rounded-full border border-ds-line bg-ds-surface-soft px-2.5 py-1 text-[11px] font-medium text-ds-muted"
                  }
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${address ? "bg-ds-green" : "bg-ds-faint"}`}
                  />
                  {address ? "Connected" : "Not connected"}
                </span>
              </div>

              {!address ? (
                <div className="mt-5 rounded-[12px] border border-dashed border-ds-line-strong/80 bg-ds-surface-soft p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border border-ds-line bg-ds-surface text-ds-blue">
                      <Icon name="shield" size={17} />
                    </span>
                    <div>
                      <h3 className="m-0 text-[14px] font-[560] text-ds-ink">
                        No wallet connected yet
                      </h3>
                      <p className="m-0 mt-1 text-[12px] leading-relaxed text-ds-muted">
                        Sign in with Face ID, Touch ID or Windows Hello to unlock your smart wallet.
                        The same origin where you claimed your payout is required.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleConnect()}
                    disabled={connecting}
                    data-testid="wallet-connect"
                    className={`${ui.btnAccent} mt-4 w-full`}
                  >
                    <Icon name="wallet" size={14} />{" "}
                    {connecting ? "Waiting for passkey…" : "Sign in with Passkey"}
                  </button>
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  <div className="rounded-[12px] border border-ds-green/15 bg-ds-green-soft p-4">
                    <div className="text-[11.5px] font-medium text-ds-green">USDC balance</div>
                    <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <div
                          className="text-[32px] font-[560] leading-none tracking-[-0.045em] tabular-nums text-ds-ink"
                          data-testid="wallet-usdc-balance"
                        >
                          {formattedBalance}
                        </div>
                        {balanceStroops !== null ? (
                          <div className="mt-1.5 text-[11px] tabular-nums text-ds-muted">
                            {balanceStroops} stroops · Stellar Testnet USDC
                          </div>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRefresh()}
                        disabled={refreshing}
                        className={`${ui.btnSmallSecondary} bg-ds-surface`}
                      >
                        <Icon name="refresh" size={12} />{" "}
                        {refreshing ? "Refreshing…" : "Refresh balance"}
                      </button>
                    </div>
                  </div>
                  <div className="rounded-[12px] border border-ds-line bg-ds-surface-soft p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11.5px] font-medium text-ds-muted">
                        Smart wallet address
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyAddress()}
                        className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-ds-blue hover:underline"
                      >
                        <Icon name="copy" size={12} /> Copy address
                      </button>
                    </div>
                    <div
                      className="mt-2 break-all text-[12px] font-medium leading-relaxed text-ds-ink"
                      data-testid="wallet-address"
                    >
                      {address}
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className={ui.btnAccent}
                    >
                      Continue to transfer <Icon name="arrow-right" size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {step === 2 ? (
            <form onSubmit={handleContinueToReview}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-ds-teal-soft text-ds-teal-ink">
                  <Icon name="send" size={18} />
                </span>
                <div>
                  <p className="m-0 text-[11.5px] font-medium text-ds-faint">Step 2 of 3</p>
                  <h2
                    id="wallet-send-heading"
                    className="mb-1 mt-0.5 text-[18px] font-[560] tracking-[-0.03em] text-ds-ink"
                  >
                    Send USDC to Freighter
                  </h2>
                  <p className="m-0 text-[12.5px] leading-relaxed text-ds-muted">
                    Enter the recipient address and amount. The Freighter account must be on Stellar
                    Testnet and already have a USDC trustline.
                  </p>
                </div>
              </div>

              {address ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-ds-line bg-ds-surface-soft px-3.5 py-2.5 text-[11.5px]">
                  <span className="inline-flex min-w-0 items-center gap-2 text-ds-muted">
                    <Icon name="wallet" size={13} className="shrink-0 text-ds-blue" />
                    <span className="truncate tabular-nums text-ds-ink">{address}</span>
                  </span>
                  <span className="font-medium tabular-nums text-ds-green">{formattedBalance}</span>
                </div>
              ) : null}

              <div className="mt-4 grid gap-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="wallet-recipient"
                      className="text-[12px] font-medium text-ds-muted"
                    >
                      Recipient Freighter address (G...)
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleConnectFreighter()}
                      disabled={freighterLoading || sending}
                      data-testid="wallet-connect-freighter"
                      className="inline-flex items-center gap-1.5 rounded-[8px] border border-ds-line-strong/80 bg-ds-surface px-2.5 py-1.5 text-[11.5px] font-medium text-ds-ink transition-colors hover:bg-ds-surface-soft disabled:opacity-50"
                    >
                      <img
                        src="/freighter-logo.svg"
                        alt=""
                        width={16}
                        height={16}
                        className="h-4 w-4 rounded-[4px]"
                      />
                      {freighterLoading ? "Connecting Freighter…" : "Connect Freighter"}
                    </button>
                  </div>
                  <input
                    id="wallet-recipient"
                    type="text"
                    value={recipient}
                    onChange={(event) => setRecipient(event.target.value)}
                    placeholder="G..."
                    disabled={!address || sending}
                    data-testid="wallet-recipient"
                    className={`${ui.input} mt-1.5 h-10 disabled:opacity-50`}
                  />
                </div>

                <div>
                  <label htmlFor="wallet-amount" className="text-[12px] font-medium text-ds-muted">
                    Amount (USDC)
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="wallet-amount"
                      type="text"
                      inputMode="decimal"
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                      placeholder="0.00"
                      disabled={!address || sending}
                      data-testid="wallet-amount"
                      className={`${ui.input} h-10 pr-14 tabular-nums disabled:opacity-50`}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11.5px] font-medium text-ds-faint">
                      USDC
                    </span>
                  </div>
                  {address && balanceStroops !== null ? (
                    <p className="m-0 mt-1.5 text-[11px] tabular-nums text-ds-faint">
                      Available: {formattedBalance}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-ds-line pt-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className={ui.btnSecondary}
                >
                  <Icon name="arrow-left" size={14} /> Back
                </button>
                <button
                  type="submit"
                  disabled={!address || recipient.trim() === "" || amount.trim() === ""}
                  data-testid="wallet-continue-review"
                  className={`${ui.btnAccent} disabled:opacity-50`}
                >
                  Review transfer <Icon name="arrow-right" size={14} />
                </button>
              </div>
            </form>
          ) : null}

          {step === 3 ? (
            <form onSubmit={(event) => void handleSend(event)}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-ds-violet-soft text-ds-violet">
                  <Icon name="shield" size={18} />
                </span>
                <div>
                  <p className="m-0 text-[11.5px] font-medium text-ds-faint">Step 3 of 3</p>
                  <h2
                    id="wallet-review-heading"
                    className="mb-1 mt-0.5 text-[18px] font-[560] tracking-[-0.03em] text-ds-ink"
                  >
                    Review and Send
                  </h2>
                  <p className="m-0 text-[12.5px] leading-relaxed text-ds-muted">
                    Confirm the transfer details before signing with your passkey.
                  </p>
                </div>
              </div>

              <div className="mt-5 overflow-hidden rounded-[12px] border border-ds-line">
                <div className="flex items-start justify-between gap-4 border-b border-ds-line bg-ds-surface-soft px-4 py-3">
                  <span className="text-[11.5px] font-medium text-ds-muted">From smart wallet</span>
                  <span className="break-all text-right text-[11.5px] tabular-nums text-ds-ink">
                    {address}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4 border-b border-ds-line px-4 py-3">
                  <span className="text-[11.5px] font-medium text-ds-muted">
                    Recipient Freighter wallet
                  </span>
                  <span className="break-all text-right text-[11.5px] tabular-nums text-ds-ink">
                    {recipient.trim()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-ds-line bg-ds-green-soft px-4 py-3.5">
                  <span className="text-[11.5px] font-medium text-ds-muted">Amount to send</span>
                  <span className="text-[22px] font-[560] tracking-[-0.03em] tabular-nums text-ds-ink">
                    {txHash ? sentAmountLabel : amount.trim()} USDC
                  </span>
                </div>
                <div className="grid grid-cols-2 divide-x divide-ds-line text-[11.5px]">
                  <div className="px-4 py-3">
                    <div className="text-ds-faint">Network</div>
                    <div className="mt-0.5 font-medium text-ds-ink">Stellar Testnet</div>
                  </div>
                  <div className="px-4 py-3">
                    <div className="text-ds-faint">Gas fees</div>
                    <div className="mt-0.5 font-medium text-ds-ink">$0 · Relayer sponsored</div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-[12px] border border-ds-line bg-ds-surface-soft px-3.5 py-3">
                <Icon name="shield" size={15} className="mt-0.5 shrink-0 text-ds-green" />
                <p className="m-0 text-[11.5px] leading-relaxed text-ds-muted">
                  The transfer is signed with your passkey and submitted through the OpenZeppelin
                  relayer. Your smart wallet does not need XLM for gas.
                </p>
              </div>

              {txHash ? (
                <div
                  className="mt-4 rounded-[12px] border border-ds-green/15 bg-ds-green-soft px-3.5 py-3"
                  role="status"
                >
                  <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-ds-green">
                    <Icon name="check-circle" size={15} /> Transfer confirmed
                  </div>
                  <div className="mt-1 break-all text-[11px] tabular-nums text-ds-muted">{txHash}</div>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className={`${ui.explorerLink} mt-2 inline-flex items-center gap-1`}
                  >
                    View transaction <Icon name="external" size={11} />
                  </a>
                </div>
              ) : null}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-ds-line pt-4">
                {txHash ? (
                  <>
                    <button type="button" onClick={resetTransfer} className={ui.btnSecondary}>
                      Send another transfer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTxHash(null);
                        setStep(1);
                      }}
                      className={ui.btnSecondary}
                    >
                      Back to wallet
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      disabled={sending}
                      className={ui.btnSecondary}
                    >
                      <Icon name="arrow-left" size={14} /> Edit details
                    </button>
                    <button
                      type="submit"
                      disabled={sending}
                      data-testid="wallet-send"
                      className={`${ui.btnAccent} disabled:opacity-50`}
                    >
                      <Icon name="send" size={14} /> {sending ? "Sending USDC…" : "Send USDC"}
                    </button>
                  </>
                )}
              </div>
            </form>
          ) : null}
        </div>
      </section>
    </main>
  );
}
