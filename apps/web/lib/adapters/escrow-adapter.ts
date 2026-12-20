import crypto from "node:crypto";
import { Keypair, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";
import { z } from "zod";
import { getConfig } from "../config";
import { getTreasuryWallet } from "../fystack/service";
import { createSorobanPayoutEscrowAdapter } from "./soroban-payout-escrow-adapter";
import { formatStroops, parseDecimal } from "../fx/math";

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
  fundingDestination?: string;
  deferredFunding?: boolean;
};

export type EscrowFundInput = {
  escrowContractId: string;
  amountStroops: string;
  employerAddress: string;
  batchId?: string;
};

export type EscrowFundResult = {
  txHash: string;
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
  fundEscrow?(input: EscrowFundInput): Promise<EscrowFundResult>;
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
  unsignedXdr: z.string().optional(),
  contractId: z.string().optional(),
  txHash: z.string().optional(),
  hash: z.string().optional(),
  ledger: z.number().optional(),
  code: z.string().optional(),
  detail: z.string().optional(),
  title: z.string().optional(),
});

const TrustlessWorkEscrowDetailSchema = z
  .object({
    escrow: z
      .object({
        balance: z.union([z.string(), z.number()]),
      })
      .passthrough(),
    deposits: z
      .array(
        z
          .object({
            txHash: z.string().optional(),
          })
          .passthrough(),
      )
      .optional(),
  })
  .passthrough();

function isTrustlessWorkV2Api(apiUrl: string): boolean {
  try {
    return new URL(apiUrl).hostname.toLowerCase() === "beta.api.trustlesswork.com";
  } catch {
    return false;
  }
}

async function submitTrustlessWorkXdr(params: {
  unsignedXdr: string;
  secretKey: string;
  networkPassphrase: string;
  apiUrl: string;
  apiKey: string;
  v2: boolean;
}): Promise<{ txHash: string; contractId?: string }> {
  const signed = signAndSubmitUnsignedXdr(
    params.unsignedXdr,
    params.secretKey,
    params.networkPassphrase,
  );
  const path = params.v2 ? "/stellar/send-transaction" : "/helper/send-transaction";
  const sent = await trustlessWorkPost(path, { signedXdr: signed }, params.apiUrl, params.apiKey);
  return {
    txHash: sent.txHash ?? sent.hash ?? signed.slice(0, 64),
    ...(sent.contractId ? { contractId: sent.contractId } : {}),
  };
}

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

async function trustlessWorkGet(
  pathName: string,
  apiUrl: string,
  apiKey: string,
): Promise<unknown> {
  const response = await fetch(`${apiUrl.replace(/\/$/, "")}${pathName}`, {
    method: "GET",
    headers: {
      ...(apiKey ? { "x-api-key": apiKey } : {}),
    },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Trustless Work ${pathName} failed (${response.status}): ${text.slice(0, 400)}`);
  }
  return response.json();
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
  const useV2 = isTrustlessWorkV2Api(options.apiUrl);
  return {
    name: useV2 ? "trustless-work-core-v2-testnet" : "trustless-work-rest-testnet",
    async deployAndFund(input) {
      requireConfig();
      if (useV2) {
        const amount = Number(input.totalStroops) / 10_000_000;
        const unusedRole = () => Keypair.random().publicKey();
        const treasuryWallet = await getTreasuryWallet();
        const deployBody = {
          signer: options.employerAddress,
          engagementId: input.batchId,
          title: `Confidential payroll ${input.batchId}`,
          description: "Confidential ZK payroll batch escrow",
          roles: {
            approvers: [options.employerAddress],
            serviceProviders: [options.employerAddress],
            platform: options.escrowFactory || options.employerAddress,
            releaseSigners: [options.employerAddress],
            disputeResolvers: [unusedRole()],
            receiver: treasuryWallet.stellarAddress,
            admin: unusedRole(),
            observers: [],
          },
          amount,
          platformFee: 0,
          milestones: [
            {
              description: `Batch ${input.batchId} ZK claim release`,
              status: "pending",
              approvalsTarget: 1,
            },
          ],
          trustline: { symbol: "USDC", address: getConfig().stellar.usdcAssetIssuer },
        };
        const deploy = await trustlessWorkPost(
          "/escrow/single-release/v2/deploy",
          deployBody,
          options.apiUrl,
          options.apiKey,
        );
        const unsignedXdr = deploy.unsignedXdr ?? deploy.unsignedTransaction;
        if (!unsignedXdr) {
          throw new Error("Trustless Work V2 deploy response did not include unsignedXdr");
        }
        const submitted = await submitTrustlessWorkXdr({
          unsignedXdr,
          secretKey: options.employerSecret,
          networkPassphrase: options.networkPassphrase,
          apiUrl: options.apiUrl,
          apiKey: options.apiKey,
          v2: true,
        });
        const contractId = deploy.contractId ?? submitted.contractId ?? "";
        if (!contractId) {
          throw new Error("Trustless Work V2 deploy response did not include contractId");
        }
        // The Fystack MPC Treasury sends the single aggregate batch total directly to the
        // deployed escrow contract; no separate Trustless Work fund transaction is needed.
        return {
          adapter: "trustless-work-core-v2-testnet",
          escrowContractId: contractId,
          deployTxHash: submitted.txHash,
          fundTxHash: submitted.txHash,
          explorerUrl: testnetExplorerTxUrl(submitted.txHash),
          fundingDestination: options.employerAddress,
          deferredFunding: true,
        };
      }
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
    async fundEscrow(input) {
      requireConfig();
      if (!useV2) {
        throw new Error("fundEscrow is only required for Trustless Work V2 deferred funding");
      }
      const required = parseDecimal(formatStroops(BigInt(input.amountStroops)));
      const readExistingFunding = async (): Promise<{ txHash: string; explorerUrl: string } | null> => {
        const raw = await trustlessWorkGet(
          `/escrows/${encodeURIComponent(input.escrowContractId)}`,
          options.apiUrl,
          options.apiKey,
        );
        const parsed = TrustlessWorkEscrowDetailSchema.parse(raw);
        const balance = parseDecimal(
          typeof parsed.escrow.balance === "number"
            ? parsed.escrow.balance.toString()
            : parsed.escrow.balance,
        );
        const funded =
          balance.numerator * required.denominator >= required.numerator * balance.denominator;
        if (!funded) return null;
        const depositTxHash = parsed.deposits?.find((deposit) => deposit.txHash)?.txHash;
        if (!depositTxHash) return null;
        return {
          txHash: depositTxHash,
          explorerUrl: testnetExplorerTxUrl(depositTxHash),
        };
      };

      const existingFunding = await readExistingFunding();
      if (existingFunding) return existingFunding;

      try {
        const response = await trustlessWorkPost(
          "/escrow/single-release/v2/fund",
          {
            contractId: input.escrowContractId,
            signer: options.employerAddress,
            amount: Number(input.amountStroops) / 10_000_000,
          },
          options.apiUrl,
          options.apiKey,
        );
        const unsignedXdr = response.unsignedXdr ?? response.unsignedTransaction;
        if (!unsignedXdr) {
          throw new Error("Trustless Work V2 fund response did not include unsignedXdr");
        }
        const submitted = await submitTrustlessWorkXdr({
          unsignedXdr,
          secretKey: options.employerSecret,
          networkPassphrase: options.networkPassphrase,
          apiUrl: options.apiUrl,
          apiKey: options.apiKey,
          v2: true,
        });
        return {
          txHash: submitted.txHash,
          explorerUrl: testnetExplorerTxUrl(submitted.txHash),
        };
      } catch (error) {
        const fundedAfterRace = await readExistingFunding().catch(() => null);
        if (fundedAfterRace) return fundedAfterRace;
        throw error;
      }
    },
    async releaseClaim(input) {
      requireConfig();
      if (useV2) {
        const response = await trustlessWorkPost(
          "/escrow/single-release/v2/release-funds",
          {
            contractId: input.escrowContractId,
            releaseSigner: options.employerAddress,
          },
          options.apiUrl,
          options.apiKey,
        );
        const unsignedXdr = response.unsignedXdr ?? response.unsignedTransaction;
        if (!unsignedXdr) {
          throw new Error("Trustless Work V2 release response did not include unsignedXdr");
        }
        const submitted = await submitTrustlessWorkXdr({
          unsignedXdr,
          secretKey: options.employerSecret,
          networkPassphrase: options.networkPassphrase,
          apiUrl: options.apiUrl,
          apiKey: options.apiKey,
          v2: true,
        });
        return {
          txHash: submitted.txHash,
          explorerUrl: testnetExplorerTxUrl(submitted.txHash),
        };
      }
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
      if (useV2) {
        throw new Error(
          "Trustless Work V2 beta does not expose a direct cancel-escrow endpoint; use the verifier cancellation flow and handle any residual escrow balance through dispute resolution.",
        );
      }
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
  if (config.stellar.adapterMode === "live" && config.stellar.escrowContractId.trim() !== "") {
    return createSorobanPayoutEscrowAdapter({
      rpcUrl: config.stellar.rpcUrl,
      networkPassphrase: config.stellar.networkPassphrase,
      contractId: config.stellar.escrowContractId,
      deployTxHash: config.stellar.escrowDeployTxHash,
      employerAddress: config.stellar.deployerPublicKey,
      deployerPublicKey: config.stellar.deployerPublicKey,
      deployerSecretKey: config.stellar.deployerSecretKey,
    });
  }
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
