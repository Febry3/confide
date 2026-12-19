import { expect, test } from "@playwright/test";
import { Account, Keypair, rpc } from "@stellar/stellar-sdk";
import type { Transaction } from "@stellar/stellar-sdk";
import { createLiveSorobanVerifierAdapter } from "../../apps/web/lib/adapters/soroban-verifier-adapter";
import type { LiveSorobanRpcClient } from "../../apps/web/lib/adapters/soroban-verifier-adapter";

const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";
const CONTRACT_ID = "CDXJPJ2YHBQYMZ4XTMJOYVSCYQ47B6ZIJRM3C3WUG7U2C5CMDXB5DR6S";
const BATCH_ID = "batch-live-signing-regression";

test.describe("Live Soroban verifier signing regression", () => {
  test("signs verify_claim with the configured Testnet fee-payer before sendTransaction", async () => {
    const feePayer = Keypair.random();
    const sentTransactions: Transaction[] = [];
    const rpcClient: LiveSorobanRpcClient = {
      async getAccount(address) {
        return new Account(address, "1");
      },
      async prepareTransaction(tx) {
        return tx;
      },
      async sendTransaction(tx) {
        sentTransactions.push(tx);
        return { hash: "ab".repeat(32) };
      },
      async getTransaction() {
        return { status: rpc.Api.GetTransactionStatus.SUCCESS };
      },
      async simulateTransaction() {
        throw new Error("simulateTransaction should not be called by verify_claim");
      },
    };

    const adapter = createLiveSorobanVerifierAdapter(
      {
        rpcUrl: "https://soroban-testnet.stellar.org",
        networkPassphrase: NETWORK_PASSPHRASE,
        contractId: CONTRACT_ID,
        deployerSecretKey: feePayer.secret(),
        deployerPublicKey: feePayer.publicKey(),
      },
      {
        rpcClient,
        loadBatch: async (batchId) =>
          batchId === BATCH_ID
            ? { merkleRootHex: "0".repeat(64), merkleRootDecimal: "1" }
            : null,
      },
    );

    const result = await adapter.verifyClaim({
      batchId: BATCH_ID,
      proof: {
        pi_a: ["1", "2", "1"],
        pi_b: [
          ["1", "2"],
          ["3", "4"],
          ["1", "0"],
        ],
        pi_c: ["1", "2", "1"],
      },
      publicSignals: ["1", "2", "3", "4"],
      recipientAddress: "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM",
      merkleRootHex: "0".repeat(64),
    });

    expect(result.accepted).toBe(true);
    expect(sentTransactions).toHaveLength(1);
    const sent = sentTransactions[0];
    expect(sent).toBeDefined();
    expect(sent?.source).toBe(feePayer.publicKey());
    expect(sent?.networkPassphrase).toBe(NETWORK_PASSPHRASE);
    expect(sent?.signatures.length ?? 0).toBeGreaterThan(0);
    expect(sent?.signatures.some((signature) => signature.hint().equals(feePayer.signatureHint()))).toBe(
      true,
    );
  });
});
