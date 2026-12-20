import crypto from "node:crypto";
import { Keypair, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";
import { z } from "zod";
import { getConfig } from "../config";

export type EscrowDeployInput = {
  batchId: string;
  totalStroops: string;
  employerAddress: string;
  itemCount: number;
};

export type EscrowDeployResult = {
  adapter: string;
  escrowContractId: string;
  deployTxHash: string;
  fundTxHash: string;
  explorerUrl: string;
};

export type EscrowReleaseInput = {
  escrowContractId: string;
  recipientAddress: string;
  amountStroops: string;
  claimRefHex: string;
  batchId: string;
};

export type EscrowReleaseResult = {
  txHash: string;
  explorerUrl: string;
};

export type EscrowRefundInput = {
  escrowContractId: string;
  batchId: string;
  amountStroops: string;
  employerAddress?: string;
};

export type EscrowRefundResult = {
  txHash: string;
  explorerUrl: string;
};

export type EscrowAdapter = {
  name: string;
  deployAndFund(input: EscrowDeployInput): Promise<EscrowDeployResult>;
  releaseClaim(input: EscrowReleaseInput): Promise<EscrowReleaseResult>;
  refundEscrow(input: EscrowRefundInput): Promise<EscrowRefundResult>;
};

function randomTxHash(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function testnetExplorerTxUrl(txHash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${txHash}`;
}

const STUB_EMPLOYER_ADDRESS = StrKey.encodeContract(Buffer.alloc(32, 0x42));
const STUB_ESCROW_CONTRACT_ID = StrKey.encodeContract(Buffer.alloc(32, 0x99));

export const stubEscrowAdapter: EscrowAdapter = {
  name: "stub-trustless-work",
  async deployAndFund(input) {
    const deployTxHash = randomTxHash();
    const fundTxHash = randomTxHash();
    void input;
    return {
      adapter: "stub-trustless-work",
      escrowContractId: STUB_ESCROW_CONTRACT_ID,
      deployTxHash,
      fundTxHash,
      explorerUrl: testnetExplorerTxUrl(fundTxHash),
    };
  },
  async releaseClaim(input) {
    void input;
    const txHash = randomTxHash();
    const explorerUrl = testnetExplorerTxUrl(txHash);
    return { txHash, explorerUrl };
  },
  async refundEscrow(input) {
    void input;
    const txHash = randomTxHash();
    const explorerUrl = testnetExplorerTxUrl(txHash);
    return { txHash, explorerUrl };
  },
};

const TrustlessWorkTxResponseSchema = z.object({
  status: z.string().optional(),
  message: z.string().optional(),
  unsignedTransaction: z.string().optional(),
  contractId: z.string().optional(),
  txHash: z.string().optional(),
  hash: z.string().optional(),
});

async function trustlessWorkPost(
  pathName: string,
  body: unknown,
  apiUrl: string,
  apiKey: string,
): Promise<z.infer<typeof TrustlessWorkTxResponseSchema>> {
  const response = await fetch(`${apiUrl.replace(/\/$/, "")}${pathName}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(apiKey ? { "x-api-key": apiKey } : {}),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Trustless Work ${pathName} failed (${response.status}): ${text.slice(0, 400)}`);
  }
  const json: unknown = await response.json();
  return TrustlessWorkTxResponseSchema.parse(json);
}

function signAndSubmitUnsignedXdr(unsignedXdr: string, secretKey: string, networkPassphrase: string): string {
  const tx = TransactionBuilder.fromXDR(unsignedXdr, networkPassphrase);
  const keypair = Keypair.fromSecret(secretKey);
  tx.sign(keypair);
  return tx.toXDR();
}

export function createLiveTrustlessWorkAdapter(options: {
  apiUrl: string;
  apiKey: string;
  escrowFactory: string;
  employerAddress: string;
  employerSecret: string;
  networkPassphrase: string;
}): EscrowAdapter {
  const requireConfig = () => {
    if (!options.apiKey) {
      throw new Error("Trustless Work live adapter requires trustless_work.api_key");
    }
    if (!options.employerSecret) {
      throw new Error("Trustless Work live adapter requires stellar.deployer_secret_key");
    }
  };
  return {
    name: "trustless-work-rest-testnet",
    async deployAndFund(input) {
      requireConfig();
      const deployBody = {
        signer: options.employerAddress,
        issuer: options.employerAddress,
        approver: options.employerAddress,
        releaseSigner: options.employerAddress,
        disputeResolver: options.employerAddress,
        platformAddress: options.escrowFactory || options.employerAddress,
        platformFee: 0,
        title: `Confidential payroll ${input.batchId}`,
        description: "Confidential ZK payroll batch escrow",
        trustline: { symbol: "USDC", address: getConfig().stellar.usdcAssetIssuer },
        milestones: [
          {
            description: `Batch ${input.batchId} ZK claim release`,
            status: "pending",
            amount: Number(input.totalStroops) / 10_000_000,
            receiver: options.employerAddress,
          },
        ],
      };
      const deploy = await trustlessWorkPost(
        "/deployer/single-release",
        deployBody,
        options.apiUrl,
        options.apiKey,
      );
      let contractId = deploy.contractId ?? "";
      let deployTxHash = deploy.txHash ?? deploy.hash ?? "";
      if (deploy.unsignedTransaction) {
        const signed = signAndSubmitUnsignedXdr(
          deploy.unsignedTransaction,
          options.employerSecret,
          options.networkPassphrase,
        );
        const sent = await trustlessWorkPost(
          "/helper/send-transaction",
          { signedXdr: signed },
          options.apiUrl,
          options.apiKey,
        );
        deployTxHash = sent.txHash ?? sent.hash ?? signed.slice(0, 64);
      }
      if (!contractId) {
        throw new Error("Trustless Work deploy response did not include contractId");
      }
      const fund = await trustlessWorkPost(
        "/escrow/single-release/fund-escrow",
        {
          contractId,
          amount: Number(input.totalStroops) / 10_000_000,
          signer: options.employerAddress,
        },
        options.apiUrl,
        options.apiKey,
      );
      let fundTxHash = fund.txHash ?? fund.hash ?? "";
      if (fund.unsignedTransaction) {
        const signed = signAndSubmitUnsignedXdr(
          fund.unsignedTransaction,
          options.employerSecret,
          options.networkPassphrase,
        );
        const sent = await trustlessWorkPost(
          "/helper/send-transaction",
          { signedXdr: signed },
          options.apiUrl,
          options.apiKey,
        );
        fundTxHash = sent.txHash ?? sent.hash ?? signed.slice(0, 64);
      }
      contractId = contractId || `unresolved-${input.batchId}`;
      return {
        adapter: "trustless-work-rest-testnet",
        escrowContractId: contractId,
        deployTxHash,
        fundTxHash,
        explorerUrl: testnetExplorerTxUrl(fundTxHash),
      };
    },
    async releaseClaim(input) {
      requireConfig();
      const response = await trustlessWorkPost(
        "/escrow/single-release/release-funds",
        {
          contractId: input.escrowContractId,
          releaseSigner: options.employerAddress,
        },
        options.apiUrl,
        options.apiKey,
      );
      let txHash = response.txHash ?? response.hash ?? "";
      if (response.unsignedTransaction) {
        const signed = signAndSubmitUnsignedXdr(
          response.unsignedTransaction,
          options.employerSecret,
          options.networkPassphrase,
        );
        const sent = await trustlessWorkPost(
          "/helper/send-transaction",
          { signedXdr: signed },
          options.apiUrl,
          options.apiKey,
        );
        txHash = sent.txHash ?? sent.hash ?? txHash;
      }
      const explorerUrl = testnetExplorerTxUrl(txHash);
      return { txHash, explorerUrl };
    },
    async refundEscrow(input) {
      requireConfig();
      const response = await trustlessWorkPost(
        "/escrow/single-release/cancel-escrow",
        {
          contractId: input.escrowContractId,
          signer: options.employerAddress,
        },
        options.apiUrl,
        options.apiKey,
      );
      let txHash = response.txHash ?? response.hash ?? "";
      if (response.unsignedTransaction) {
        const signed = signAndSubmitUnsignedXdr(
          response.unsignedTransaction,
          options.employerSecret,
          options.networkPassphrase,
        );
        const sent = await trustlessWorkPost(
          "/helper/send-transaction",
          { signedXdr: signed },
          options.apiUrl,
          options.apiKey,
        );
        txHash = sent.txHash ?? sent.hash ?? txHash;
      }
      if (!txHash) {
        throw new Error("Trustless Work refund response did not include a transaction hash");
      }
      return { txHash, explorerUrl: testnetExplorerTxUrl(txHash) };
    },
  };
}

export function getEscrowAdapter(): EscrowAdapter {
  const config = getConfig();
  if (config.trustlessWork.adapterMode === "live") {
    return createLiveTrustlessWorkAdapter({
      apiUrl: config.trustlessWork.apiUrl,
      apiKey: config.trustlessWork.apiKey,
      escrowFactory: config.trustlessWork.escrowFactory,
      employerAddress: config.stellar.deployerPublicKey || STUB_EMPLOYER_ADDRESS,
      employerSecret: config.stellar.deployerSecretKey,
      networkPassphrase: config.stellar.networkPassphrase,
    });
  }
  return stubEscrowAdapter;
}
