"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ExternalLink, Wallet } from "@/components/design-system/icon-compat";
import {
  connectPasskeyWalletSession,
  type PasskeyWalletSession,
} from "@/lib/wallet/passkey-wallet-client";
import { formatStroops } from "@/lib/fx/math";
import { ui } from "@/lib/ds-ui";
import { connectFreighterWallet } from "@/lib/claim/freighter-adapter";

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
  const [connecting, setConnecting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const [balanceStroops, setBalanceStroops] = useState<string | null>(null);
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [freighterLoading, setFreighterLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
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
      setError(err instanceof Error ? err.message : "Could not read USDC balance");
    } finally {
      setRefreshing(false);
    }
  }, []);

  async function handleConnect() {
    setConnecting(true);
    setError(null);
    setStatus(null);
    setTxHash(null);
    try {
      const session = await connectPasskeyWalletSession();
      sessionRef.current = session;
      setAddress(session.address);
      await refreshBalance(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Passkey connection failed");
    } finally {
      setConnecting(false);
    }
  }

  async function handleRefresh() {
    const session = sessionRef.current;
    if (!session) return;
    setError(null);
    await refreshBalance(session);
  }

  async function handleSend(event: React.FormEvent) {
    event.preventDefault();
    const session = sessionRef.current;
    if (!session) return;
    setSending(true);
    setError(null);
    setStatus(null);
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
      setStatus(`Sent ${formatStroops(BigInt(amountStroops))} USDC to ${recipient.trim()}`);
      setAmount("");
      await refreshBalance(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "USDC transfer failed");
    } finally {
      setSending(false);
    }
  }

  async function handleConnectFreighter() {
    setFreighterLoading(true);
    setError(null);
    setStatus(null);
    try {
      const connected = await connectFreighterWallet();
      setRecipient(connected.address);
      setStatus(`Connected Freighter Testnet wallet ${connected.address}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect Freighter");
    } finally {
      setFreighterLoading(false);
    }
  }

  async function handleCopyAddress() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setStatus("Wallet address copied");
    } catch {
      setStatus("Copy unavailable; select the address manually");
    }
  }

  return (
    <main
      data-ready={hydrated ? "true" : "false"}
      className="mx-auto max-w-[1040px] px-4 pb-16 pt-10 sm:px-7"
      aria-label="Passkey wallet"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div>
          <p className={ui.eyebrow}>Contractor smart wallet · Stellar Testnet</p>
          <h1 className="mb-2 mt-2 text-[clamp(28px,3.6vw,42px)] font-[560] leading-[1.02] tracking-[-0.05em] text-ds-ink">
            Passkey Wallet
          </h1>
          <p className="m-0 max-w-[680px] text-[13.5px] text-ds-muted">
            Reconnect with your device passkey, check your USDC balance, and send Testnet USDC to a
            Freighter wallet. No seed phrase is needed.
          </p>
        </div>
        <Link href="/my-payouts" className={ui.btnSecondary}>
          My Payouts
        </Link>
      </div>

      {error ? (
        <p role="alert" className={`${ui.alertBase} ${ui.alertError} mb-4`}>
          {error}
        </p>
      ) : null}
      {status ? (
        <p role="status" className={`${ui.alertBase} ${ui.alertSuccess} mb-4`}>
          {status}
        </p>
      ) : null}

      <section className={ui.card} aria-labelledby="wallet-connect-heading">
        <div className={ui.sectionHead}>
          <div className={ui.sectionHeadLeft}>
            <span className={ui.stepIndex}>01</span>
            <div>
              <h2 id="wallet-connect-heading" className={ui.stepTitle}>
                Connect Passkey Wallet
              </h2>
              <p className={ui.stepDesc}>
                Authenticate with the passkey created on this browser origin.
              </p>
            </div>
          </div>
        </div>
        {!address ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleConnect()}
              disabled={connecting}
              data-testid="wallet-connect"
              className={ui.btn}
            >
              <Wallet size={14} /> {connecting ? "Waiting for passkey…" : "Sign in with Passkey"}
            </button>
            <span className="text-[12px] text-ds-muted">
              Use the same origin where you claimed your payout.
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className={ui.batchField}>
                <div className={ui.batchFieldLabel}>Smart wallet address</div>
                <div className="break-all text-[12px] font-medium text-ds-ink" data-testid="wallet-address">
                  {address}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyAddress()}
                  className="mt-2 text-[11.5px] font-medium text-ds-blue hover:underline"
                >
                  Copy address
                </button>
              </div>
              <div className={ui.batchField}>
                <div className={ui.batchFieldLabel}>USDC balance</div>
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <span className="text-[22px] font-semibold tabular-nums text-ds-ink" data-testid="wallet-usdc-balance">
                    {balanceStroops === null ? "Loading…" : `${formatStroops(BigInt(balanceStroops))} USDC`}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRefresh()}
                    disabled={refreshing}
                    className={`${ui.btnSmallSecondary} px-2.5 py-1.5 text-[11.5px]`}
                  >
                    {refreshing ? "Refreshing…" : "Refresh balance"}
                  </button>
                </div>
                {balanceStroops !== null ? (
                  <div className="mt-1 text-[10.5px] text-ds-faint">
                    {balanceStroops} stroops · Stellar Testnet USDC
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className={`${ui.card} mt-4`} aria-labelledby="wallet-send-heading">
        <div className={ui.sectionHead}>
          <div className={ui.sectionHeadLeft}>
            <span className={ui.stepIndex}>02</span>
            <div>
              <h2 id="wallet-send-heading" className={ui.stepTitle}>
                Send USDC to Freighter
              </h2>
              <p className={ui.stepDesc}>
                The Freighter account must be on Stellar Testnet and already have a USDC trustline.
              </p>
            </div>
          </div>
        </div>
        <form onSubmit={(event) => void handleSend(event)} className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)_auto] sm:items-end">
          <div className="grid gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-ds-muted">Recipient Freighter address (G...)</span>
              <button
                type="button"
                onClick={() => void handleConnectFreighter()}
                disabled={freighterLoading || sending}
                data-testid="wallet-connect-freighter"
                className="inline-flex items-center gap-2 rounded-[9px] border border-[#533ABB]/25 bg-[#533ABB]/5 px-2.5 py-1.5 text-[11.5px] font-semibold text-[#432f9c] transition-colors hover:bg-[#533ABB]/10 disabled:opacity-50"
              >
                <img
                  src="/freighter-logo.svg"
                  alt=""
                  width={18}
                  height={18}
                  className="h-[18px] w-[18px] rounded-[4px]"
                />
                {freighterLoading ? "Connecting Freighter…" : "Connect Freighter"}
              </button>
            </div>
            <input
              type="text"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              placeholder="G..."
              disabled={!address || sending}
              data-testid="wallet-recipient"
              className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-3 py-2 text-[12.5px] text-ds-ink placeholder:text-ds-faint disabled:opacity-50"
            />
          </div>
          <label className="grid gap-1.5 text-[12px] font-medium text-ds-muted">
            Amount (USDC)
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
              disabled={!address || sending}
              data-testid="wallet-amount"
              className="rounded-[10px] border border-ds-line-strong/80 bg-ds-surface px-3 py-2 text-[12.5px] tabular-nums text-ds-ink placeholder:text-ds-faint disabled:opacity-50"
            />
          </label>
          <button
            type="submit"
            disabled={!address || sending || recipient.trim() === "" || amount.trim() === ""}
            data-testid="wallet-send"
            className={`${ui.btn} disabled:opacity-50`}
          >
            {sending ? "Sending…" : "Send USDC"}
          </button>
        </form>
        <p className="m-0 mt-3 text-[11.5px] text-ds-muted">
          The transfer is signed with your passkey and submitted through the OpenZeppelin relayer —
          your smart wallet does not need XLM for gas.
        </p>
        {txHash ? (
          <p className="mb-0 mt-3 flex flex-wrap items-center gap-2 text-[12px] text-ds-green" role="status">
            <CheckCircle2 size={14} /> Transfer confirmed.
            <a
              href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
              target="_blank"
              rel="noreferrer"
              className={`${ui.explorerLink} inline-flex items-center gap-1`}
            >
              View transaction <ExternalLink size={11} />
            </a>
          </p>
        ) : null}
      </section>
    </main>
  );
}
