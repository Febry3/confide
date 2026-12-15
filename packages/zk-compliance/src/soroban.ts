import {
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { z } from "zod";
import { hexToBytes } from "@noble/hashes/utils.js";
import { decimalToBytes32 } from "./fields";
import { serializeProofForSoroban } from "./proof";
import type { Groth16Proof, PublicSignals } from "./proof";

export const SorobanVerifierConfigSchema = z.object({
  rpcUrl: z.string().url(),
  networkPassphrase: z.string().min(1),
  contractId: z.string().min(1),
  sourceSecret: z.string().optional(),
  sourcePublicKey: z.string().optional(),
});
export type SorobanVerifierConfig = z.infer<typeof SorobanVerifierConfigSchema>;

export const OnChainClaimSchema = z.object({
  batchId: z.string().min(1),
  merkleRoot: z.string(),
  nullifierHash: z.string(),
  recipientAddress: z.string(),
  amountUsdcStroops: z.string(),
});

export function bytesToHexString(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function hexToBytesArray(hex: string): Uint8Array {
  return hexToBytes(hex);
}

export function proofToXdrArg(proof: Groth16Proof): xdr.ScVal {
  return nativeToScVal(serializeProofForSoroban(proof), { type: "bytes" });
}

export function bytes32Arg(hexOrBytes: string | Uint8Array): xdr.ScVal {
  const bytes = typeof hexOrBytes === "string" ? hexToBytesArray(hexOrBytes) : hexOrBytes;
  return nativeToScVal(bytes, { type: "bytes" });
}

/**
 * Typed read/simulation binding for the ZK Payroll Verifier contract.
 * Writes are submitted through the swappable server-side Soroban adapter; this SDK
 * binding exposes the exact argument encoding and read helpers for external builders.
 */
export class SorobanVerifierClient {
  readonly config: SorobanVerifierConfig;
  readonly server: rpc.Server;

  constructor(config: SorobanVerifierConfig) {
    this.config = SorobanVerifierConfigSchema.parse(config);
    this.server = new rpc.Server(this.config.rpcUrl, {
      allowHttp: this.config.rpcUrl.startsWith("http://"),
    });
  }

  private async simulate(method: string, args: xdr.ScVal[]): Promise<unknown> {
    const source = this.config.sourcePublicKey ?? Keypair.random().publicKey();
    let account;
    try {
      account = await this.server.getAccount(source);
    } catch {
      account = new (await import("@stellar/stellar-sdk")).Account(source, "0");
    }
    const contract = new Contract(this.config.contractId);
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: this.config.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();
    const simulation = await this.server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(simulation) || !simulation.result) {
      throw new Error(`Simulation failed for ${method}`);
    }
    return scValToNative(simulation.result.retval);
  }

  async isNullifierUsed(nullifierHashHex: string): Promise<boolean> {
    const result = await this.simulate("is_nullifier_used", [bytes32Arg(nullifierHashHex)]);
    return result === true;
  }

  async getBatchRoot(batchId: string): Promise<string | null> {
    const result = await this.simulate("get_batch_root", [
      nativeToScVal(batchId, { type: "string" }),
    ]);
    if (typeof result === "string") return result;
    if (result instanceof Uint8Array) return bytesToHexString(result);
    return null;
  }

  getClaimArgs(params: {
    batchId: string;
    proof: Groth16Proof;
    publicSignals: PublicSignals | readonly string[];
    recipientAddress: string;
  }): xdr.ScVal[] {
    const publicInputBytes = new Uint8Array(params.publicSignals.length * 32);
    params.publicSignals.forEach((signal, index) => {
      publicInputBytes.set(decimalToBytes32(signal), index * 32);
    });
    return [
      nativeToScVal(params.batchId, { type: "string" }),
      proofToXdrArg(params.proof),
      nativeToScVal(publicInputBytes, { type: "bytes" }),
      new Address(params.recipientAddress).toScVal(),
    ];
  }

  getCommitArgs(params: {
    employerAddress: string;
    batchId: string;
    merkleRootHex: string;
    escrowContractId: string;
    totalAmountStroops: string;
  }): xdr.ScVal[] {
    return [
      new Address(params.employerAddress).toScVal(),
      nativeToScVal(params.batchId, { type: "string" }),
      bytes32Arg(params.merkleRootHex),
      new Address(params.escrowContractId).toScVal(),
      nativeToScVal(BigInt(params.totalAmountStroops), { type: "i128" }),
    ];
  }
}
