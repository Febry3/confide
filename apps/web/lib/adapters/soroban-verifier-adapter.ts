import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  StrKey,
  Transaction,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import type { Account } from "@stellar/stellar-sdk";
import { z } from "zod";
import {
  Groth16ProofSchema,
  PublicSignalsSchema,
  recipientAddressToField,
  verifyClaimProofLocally,
} from "@payroll/zk-compliance";
import { getCircuitArtifactsDir, getConfig } from "../config";
import { getDb } from "../db/client";
import { getBatchById } from "../db/repositories/batches";
import { isNullifierSpent } from "../db/repositories/batches";
import { testnetExplorerTxUrl } from "./escrow-adapter";

export type CommitRootInput = {
  batchId: string;
  merkleRootHex: string;
  employerAddress: string;
  escrowContractId: string;
  totalAmountStroops: string;
};

export type CommitRootResult = {
  adapter: string;
  contractId: string;
  txHash: string;
  explorerUrl: string;
};

export type VerifyClaimInput = {
  batchId: string;
  proof: unknown;
  publicSignals: readonly string[];
  recipientAddress: string;
  merkleRootHex: string;
};

export type VerifyClaimResult = {
  accepted: boolean;
  code?: string;
  message?: string;
  txHash?: string;
  explorerUrl?: string;
};

export type CancelBatchInput = {
  batchId: string;
  employerAddress: string;
};

export type CancelBatchResult = {
  accepted: boolean;
  code?: string;
  message?: string;
  txHash?: string;
  explorerUrl?: string;
};

export type SorobanVerifierAdapter = {
  name: string;
  contractId: string;
  commitRoot(input: CommitRootInput): Promise<CommitRootResult>;
  verifyClaim(input: VerifyClaimInput): Promise<VerifyClaimResult>;
  cancelBatch(input: CancelBatchInput): Promise<CancelBatchResult>;
  isNullifierUsed(nullifierHex: string): Promise<boolean>;
};

const STUB_VERIFIER_CONTRACT_ID = StrKey.encodeContract(Buffer.alloc(32, 0x55));

function randomTxHash(): string {
  return crypto.randomBytes(32).toString("hex");
}

function loadVerificationKey(): unknown {
  const vkPath = path.join(getCircuitArtifactsDir(), "verification_key.json");
  const raw: unknown = JSON.parse(fs.readFileSync(vkPath, "utf8"));
  return raw;
}

function fieldToHex32(field: bigint): string {
  return field.toString(16).padStart(64, "0");
}

export const stubSorobanVerifierAdapter: SorobanVerifierAdapter = {
  name: "stub-soroban-rpc",
  contractId: STUB_VERIFIER_CONTRACT_ID,
  async commitRoot(input) {
    if (!/^[0-9a-f]{64}$/.test(input.merkleRootHex)) {
      throw new Error("Invalid merkleRootHex for commit");
    }
    const txHash = randomTxHash();
    return {
      adapter: "stub-soroban-rpc",
      contractId: STUB_VERIFIER_CONTRACT_ID,
      txHash,
      explorerUrl: testnetExplorerTxUrl(txHash),
    };
  },
  async verifyClaim(input) {
    const parsedProof = Groth16ProofSchema.safeParse(input.proof);
    const parsedSignals = PublicSignalsSchema.safeParse(input.publicSignals);
    if (!parsedProof.success || !parsedSignals.success) {
      return { accepted: false, code: "INVALID_PROOF_FORMAT", message: "Proof payload is malformed" };
    }
    const db = await getDb();
    const batch = await getBatchById(db, input.batchId);
    if (!batch) {
      return { accepted: false, code: "BATCH_NOT_FOUND", message: "Batch not found" };
    }
    if (batch.cancelledAt) {
      return { accepted: false, code: "BATCH_CANCELLED", message: "Batch has been cancelled" };
    }
    if (batch.merkleRootHex !== input.merkleRootHex) {
      return { accepted: false, code: "ROOT_NOT_COMMITTED", message: "Merkle root is not committed" };
    }
    if (parsedSignals.data[0] !== batch.merkleRootDecimal) {
      return { accepted: false, code: "ROOT_NOT_COMMITTED", message: "Proof root does not match committed root" };
    }
    const expectedRecipientField = fieldToHex32(recipientAddressToField(input.recipientAddress)).replace(/^0+/, "");
    const proofRecipientField = BigInt(parsedSignals.data[2]).toString(16).padStart(64, "0").replace(/^0+/, "");
    if (expectedRecipientField !== proofRecipientField) {
      return { accepted: false, code: "RECIPIENT_BINDING_MISMATCH", message: "Recipient address does not match proof public input" };
    }
    const nullifierHex = BigInt(parsedSignals.data[1]).toString(16).padStart(64, "0");
    if (await isNullifierSpent(db, nullifierHex)) {
      return { accepted: false, code: "NULLIFIER_ALREADY_USED", message: "Already claimed" };
    }
    const valid = await verifyClaimProofLocally({
      verificationKey: loadVerificationKey(),
      proof: parsedProof.data,
      publicSignals: [...parsedSignals.data],
    });
    if (!valid) {
      return { accepted: false, code: "VERIFICATION_FAILED", message: "Groth16 verification failed" };
    }
    const txHash = randomTxHash();
    return {
      accepted: true,
      txHash,
      explorerUrl: testnetExplorerTxUrl(txHash),
    };
  },
  async isNullifierUsed(nullifierHex) {
    const db = await getDb();
    return isNullifierSpent(db, nullifierHex);
  },
  async cancelBatch(input) {
    const db = await getDb();
    const batch = await getBatchById(db, input.batchId);
    if (!batch) {
      return { accepted: false, code: "BATCH_NOT_FOUND", message: "Batch not found" };
    }
    if (batch.cancelledAt) {
      return { accepted: false, code: "BATCH_CANCELLED", message: "Batch is already cancelled" };
    }
    if (input.employerAddress.trim() === "") {
      return {
        accepted: false,
        code: "UNAUTHORIZED",
        message: "Employer authorization is required to cancel a batch",
      };
    }
    const txHash = randomTxHash();
    return {
      accepted: true,
      txHash,
      explorerUrl: testnetExplorerTxUrl(txHash),
    };
  },
};

function hexToBytesN<const N extends number>(hex: string, size: N): xdr.ScVal {
  void size;
  const bytes = Buffer.from(hex, "hex");
  return nativeToScVal(bytes, { type: "bytes" });
}

function buildBytes32ScVal(hex: string): xdr.ScVal {
  return hexToBytesN(hex, 32);
}

export type LiveSorobanRpcClient = {
  getAccount(address: string): Promise<Account>;
  prepareTransaction(tx: Transaction): Promise<Transaction>;
  sendTransaction(tx: Transaction): Promise<{ hash: string }>;
  getTransaction(hash: string): Promise<{ status: rpc.Api.GetTransactionStatus }>;
  simulateTransaction(tx: Transaction): Promise<rpc.Api.SimulateTransactionResponse>;
};

export type LiveSorobanVerifierDependencies = {
  rpcClient?: LiveSorobanRpcClient;
  loadBatch?: (
    batchId: string,
  ) => Promise<{ merkleRootHex: string; merkleRootDecimal: string } | null>;
};

export function createLiveSorobanVerifierAdapter(
  options: {
    rpcUrl: string;
    networkPassphrase: string;
    contractId: string;
    deployerSecretKey: string;
    deployerPublicKey: string;
  },
  dependencies: LiveSorobanVerifierDependencies = {},
): SorobanVerifierAdapter {
  const server: LiveSorobanRpcClient =
    dependencies.rpcClient ??
    new rpc.Server(options.rpcUrl, {
      allowHttp: options.rpcUrl.startsWith("http://"),
    });
  const loadBatchFn =
    dependencies.loadBatch ??
    (async (batchId: string) => {
      const db = await getDb();
      const batch = await getBatchById(db, batchId);
      return batch
        ? { merkleRootHex: batch.merkleRootHex, merkleRootDecimal: batch.merkleRootDecimal }
        : null;
    });
  const requireDeployer = () => {
    if (!options.contractId) {
      throw new Error("Live Soroban adapter requires stellar.verifier_contract_id");
    }
    if (!options.deployerSecretKey || !options.deployerPublicKey) {
      throw new Error("Live Soroban adapter requires stellar.deployer_secret_key and deployer_public_key");
    }
  };

  async function submitInvocation(method: string, args: xdr.ScVal[], sign: boolean): Promise<string> {
    requireDeployer();
    const sourcePublicKey = sign
      ? options.deployerPublicKey
      : options.deployerPublicKey || "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
    let account: Account;
    try {
      account = await server.getAccount(sourcePublicKey);
    } catch {
      if (!sign) {
        const { Account: StellarAccount } = await import("@stellar/stellar-sdk");
        account = new StellarAccount(sourcePublicKey, "0");
      } else {
        throw new Error(`Source account ${sourcePublicKey} not found on Testnet`);
      }
    }
    const contract = new Contract(options.contractId);
    const baseTx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: options.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(60)
      .build();
    const prepared = await server.prepareTransaction(baseTx);
    if (sign) {
      prepared.sign(Keypair.fromSecret(options.deployerSecretKey));
    }
    const submission = await server.sendTransaction(prepared);
    const hash = submission.hash;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const result = await server.getTransaction(hash);
      if (result.status === rpc.Api.GetTransactionStatus.SUCCESS) return hash;
      if (result.status === rpc.Api.GetTransactionStatus.FAILED) {
        throw new Error(`Soroban transaction ${hash} failed`);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    throw new Error(`Timed out waiting for Soroban transaction ${hash}`);
  }

  async function simulateRead(method: string, args: xdr.ScVal[]): Promise<unknown> {
    requireDeployer();
    const sourcePublicKey = options.deployerPublicKey;
    const account = await server.getAccount(sourcePublicKey);
    const contract = new Contract(options.contractId);
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: options.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();
    const simulation = await server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(simulation) || !simulation.result) return null;
    return scValToNative(simulation.result.retval);
  }

  return {
    name: "soroban-rpc-testnet",
    get contractId() {
      return options.contractId;
    },
    async commitRoot(input) {
      const args = [
        new Address(input.employerAddress).toScVal(),
        nativeToScVal(input.batchId, { type: "string" }),
        buildBytes32ScVal(input.merkleRootHex),
        new Address(input.escrowContractId).toScVal(),
        nativeToScVal(BigInt(input.totalAmountStroops), { type: "i128" }),
      ];
      const txHash = await submitInvocation("commit_batch", args, true);
      return {
        adapter: "soroban-rpc-testnet",
        contractId: options.contractId,
        txHash,
        explorerUrl: testnetExplorerTxUrl(txHash),
      };
    },
    async verifyClaim(input) {
      const parsedProof = Groth16ProofSchema.safeParse(input.proof);
      const parsedSignals = PublicSignalsSchema.safeParse(input.publicSignals);
      if (!parsedProof.success || !parsedSignals.success) {
        return { accepted: false, code: "INVALID_PROOF_FORMAT", message: "Proof payload is malformed" };
      }
      const batch = await loadBatchFn(input.batchId);
      if (!batch) {
        return { accepted: false, code: "BATCH_NOT_FOUND", message: "Batch not found" };
      }
      const proofHex = serializeProofForTx(parsedProof.data);
      const publicInputHex = serializePublicInputsHex(parsedSignals.data);
      const args = [
        nativeToScVal(input.batchId, { type: "string" }),
        nativeToScVal(Buffer.from(proofHex, "hex"), { type: "bytes" }),
        nativeToScVal(Buffer.from(publicInputHex, "hex"), { type: "bytes" }),
        new Address(input.recipientAddress).toScVal(),
      ];
      try {
        const txHash = await submitInvocation("verify_claim", args, true);
        return { accepted: true, txHash, explorerUrl: testnetExplorerTxUrl(txHash) };
      } catch (error) {
        return {
          accepted: false,
          code: "CONTRACT_REJECTED",
          message: error instanceof Error ? error.message : "Contract rejected claim",
        };
      }
    },
    async isNullifierUsed(nullifierHex) {
      const result = await simulateRead("is_nullifier_used", [buildBytes32ScVal(nullifierHex)]);
      return result === true;
    },
    async cancelBatch(input) {
      const args = [
        new Address(input.employerAddress).toScVal(),
        nativeToScVal(input.batchId, { type: "string" }),
      ];
      try {
        const txHash = await submitInvocation("cancel_batch", args, true);
        return {
          accepted: true,
          txHash,
          explorerUrl: testnetExplorerTxUrl(txHash),
        };
      } catch (error) {
        return {
          accepted: false,
          code: "CONTRACT_REJECTED",
          message: error instanceof Error ? error.message : "Contract rejected cancel",
        };
      }
    },
  };
}

// Local serialization helpers avoid importing Node-only dependencies in the browser bundle.
function serializeProofForTx(proof: z.infer<typeof Groth16ProofSchema>): string {
  const to32 = (value: string): string => BigInt(value).toString(16).padStart(64, "0");
  const g1 = (coords: string[]): string => `${to32(coords[0] ?? "0")}${to32(coords[1] ?? "0")}`;
  const g2 = (coords: string[][]): string => {
    const x = coords[0] ?? ["0", "0"];
    const y = coords[1] ?? ["0", "0"];
    return `${to32(x[1] ?? "0")}${to32(x[0] ?? "0")}${to32(y[1] ?? "0")}${to32(y[0] ?? "0")}`;
  };
  return `${g1(proof.pi_a)}${g2(proof.pi_b)}${g1(proof.pi_c)}`;
}

function serializePublicInputsHex(signals: readonly string[]): string {
  return signals.map((signal) => BigInt(signal).toString(16).padStart(64, "0")).join("");
}

export function getSorobanVerifierAdapter(): SorobanVerifierAdapter {
  const config = getConfig();
  if (config.stellar.adapterMode === "live") {
    return createLiveSorobanVerifierAdapter({
      rpcUrl: config.stellar.rpcUrl,
      networkPassphrase: config.stellar.networkPassphrase,
      contractId: config.stellar.verifierContractId,
      deployerSecretKey: config.stellar.deployerSecretKey,
      deployerPublicKey: config.stellar.deployerPublicKey,
    });
  }
  return stubSorobanVerifierAdapter;
}

export function getVerifierContractId(): string {
  const config = getConfig();
  return config.stellar.verifierContractId || STUB_VERIFIER_CONTRACT_ID;
}
