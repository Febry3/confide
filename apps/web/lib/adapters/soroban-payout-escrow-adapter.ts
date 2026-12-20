import crypto from "node:crypto";
import {
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";
import type {
  EscrowAdapter,
  EscrowDeployInput,
  EscrowDeployResult,
  EscrowFundInput,
  EscrowFundResult,
  EscrowRefundInput,
  EscrowRefundResult,
  EscrowReleaseInput,
  EscrowReleaseResult,
} from "./escrow-adapter";

function testnetExplorerTxUrl(txHash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${txHash}`;
}

function deriveFundingRef(batchId: string): Buffer {
  return crypto
    .createHash("sha256")
    .update("soroban-payout-escrow:funding:v1")
    .update("\0")
    .update(batchId)
    .digest();
}

export function createSorobanPayoutEscrowAdapter(options: {
  rpcUrl: string;
  networkPassphrase: string;
  contractId: string;
  deployTxHash: string;
  employerAddress: string;
  deployerPublicKey: string;
  deployerSecretKey: string;
}): EscrowAdapter {
  const server = new rpc.Server(options.rpcUrl, {
    allowHttp: options.rpcUrl.startsWith("http://"),
  });

  async function invokeContract(
    method: string,
    args: xdr.ScVal[],
    contractId: string,
  ): Promise<string> {
    if (!contractId) {
      throw new Error("Payout escrow contract ID is not configured");
    }
    if (!options.deployerSecretKey || !options.deployerPublicKey) {
      throw new Error("Payout escrow requires stellar.deployer_secret_key and deployer_public_key");
    }
    const account = await server.getAccount(options.deployerPublicKey);
    const contract = new Contract(contractId);
    const baseTx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: options.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(60)
      .build();
    const prepared = await server.prepareTransaction(baseTx);
    prepared.sign(Keypair.fromSecret(options.deployerSecretKey));
    const submission = await server.sendTransaction(prepared);
    const hash = submission.hash;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const result = await server.getTransaction(hash);
      if (result.status === rpc.Api.GetTransactionStatus.SUCCESS) return hash;
      if (result.status === rpc.Api.GetTransactionStatus.FAILED) {
        throw new Error(`Payout escrow transaction ${hash} failed`);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    throw new Error(`Timed out waiting for payout escrow transaction ${hash}`);
  }

  const deployTxHash = options.deployTxHash || "0".repeat(64);

  return {
    name: "soroban-payout-escrow-testnet",
    async deployAndFund(input: EscrowDeployInput): Promise<EscrowDeployResult> {
      void input;
      return {
        adapter: "soroban-payout-escrow-testnet",
        escrowContractId: options.contractId,
        deployTxHash,
        fundTxHash: deployTxHash,
        explorerUrl: testnetExplorerTxUrl(deployTxHash),
        fundingDestination: options.employerAddress,
        deferredFunding: true,
      };
    },
    async fundEscrow(input: EscrowFundInput): Promise<EscrowFundResult> {
      const amount = BigInt(input.amountStroops);
      if (amount <= 0n) {
        throw new Error("Payout escrow funding amount must be positive");
      }
      const fundingRef = deriveFundingRef(input.batchId ?? input.escrowContractId);
      const txHash = await invokeContract(
        "fund",
        [
          new Address(input.employerAddress || options.employerAddress).toScVal(),
          nativeToScVal(amount, { type: "i128" }),
          nativeToScVal(fundingRef, { type: "bytes" }),
        ],
        input.escrowContractId || options.contractId,
      );
      return {
        txHash,
        explorerUrl: testnetExplorerTxUrl(txHash),
      };
    },
    async releaseClaim(input: EscrowReleaseInput): Promise<EscrowReleaseResult> {
      void input;
      throw new Error(
        "Payout escrow settlement is performed atomically by verifier verify_claim -> release_funds",
      );
    },
    async refundEscrow(input: EscrowRefundInput): Promise<EscrowRefundResult> {
      void input;
      throw new Error("Payout escrow direct refund is not implemented in the live adapter");
    },
  };
}
