import fs from "node:fs";
import path from "node:path";
import {
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import {
  batchIdToField,
  buildPayoutMerkleTree,
  bytesToHexString,
  createClaimCredential,
  decimalToBytes32,
  fieldToBytes32,
  generateClaimProof,
  randomFieldElement,
  serializeProofForSoroban,
} from "../src";

const TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";
const TESTNET_RPC = "https://soroban-testnet.stellar.org";
const REFLECTOR_PULSE_TESTNET = "CAVLP5DH2GJPZMVO7IJY4CVOD5MWEFTJFVPD2YY2FQXOQHRGHK4D6HLP";
const REFLECTOR_TESTNET_ASSET = "CAWH4XMRQL7AJZCXEJVRHHMT6Y7ZPFCQCSKLIFJL3AVIQNC5TSVWKQOR";

function readEnvFile(): Record<string, string> {
  const root = path.resolve(import.meta.dirname, "../../..");
  const filePath = path.join(root, ".env");
  if (!fs.existsSync(filePath)) return {};
  const envMap: Record<string, string> = {};
  for (const raw of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).replace(/^export\s+/, "").trim();
    let value = line.slice(eq + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    envMap[key] = value;
  }
  return envMap;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const envFile = readEnvFile();
  const read = (key: string): string => (process.env[key] ?? envFile[key] ?? "").trim();
  const secret = read("STELLAR_DEPLOYER_SECRET_KEY");
  const publicKey = read("STELLAR_DEPLOYER_PUBLIC_KEY");
  const verifierId = read("STELLAR_VERIFIER_CONTRACT_ID");
  const escrowHookId = read("STELLAR_ESCROW_CONTRACT_ID");
  if (!secret || !publicKey || !verifierId || !escrowHookId) {
    throw new Error("Missing deployer/contract configuration in .env or environment");
  }
  const keypair = Keypair.fromSecret(secret);
  if (keypair.publicKey() !== publicKey) throw new Error("Deployer keypair mismatch");
  const server = new rpc.Server(TESTNET_RPC);
  const contract = new Contract(verifierId);

  async function submitCall(method: string, args: xdr.ScVal[]): Promise<{ hash: string; explorerUrl: string }> {
    const account = await server.getAccount(publicKey);
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: TESTNET_PASSPHRASE,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(60)
      .build();
    const prepared = await server.prepareTransaction(tx);
    prepared.sign(keypair);
    const sent = await server.sendTransaction(prepared);
    if (sent.status === "ERROR") {
      throw new Error(`${method} submission failed: ${JSON.stringify(sent.errorResult ?? sent.status)}`);
    }
    const hash = sent.hash;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const result = await server.getTransaction(hash);
      if (result.status === rpc.Api.GetTransactionStatus.SUCCESS) {
        return { hash, explorerUrl: `https://stellar.expert/explorer/testnet/tx/${hash}` };
      }
      if (result.status === rpc.Api.GetTransactionStatus.FAILED) {
        throw new Error(`${method} transaction ${hash} failed`);
      }
      await sleep(1000);
    }
    throw new Error(`${method} transaction ${hash} timed out`);
  }

  async function simulate(method: string, args: xdr.ScVal[], targetId: string): Promise<unknown> {
    const account = await server.getAccount(publicKey);
    const target = new Contract(targetId);
    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: TESTNET_PASSPHRASE,
    })
      .addOperation(target.call(method, ...args))
      .setTimeout(30)
      .build();
    const simulation = await server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(simulation) || !simulation.result) {
      throw new Error(`simulate ${method} failed`);
    }
    return scValToNative(simulation.result.retval);
  }

  const batchId = `batch-live-${Date.now()}`;
  const amounts = [12_600_000_000n, 12_180_000_000n, 11_655_000_000n];
  const totalStroops = amounts.reduce((sum, amount) => sum + amount, 0n);
  const batchIdField = batchIdToField(batchId);
  const leaves = amounts.map((amount) => ({
    secret: randomFieldElement(),
    amountUsdcStroops: amount,
    kycVerified: true,
    batchId: batchIdField,
  }));
  const tree = buildPayoutMerkleTree(leaves);
  const rootHex = bytesToHexString(fieldToBytes32(tree.root));
  const firstLeaf = leaves[0];
  if (!firstLeaf) throw new Error("missing leaf");
  const pathProof = tree.getProof(0);
  const credential = createClaimCredential({
    batchId,
    invoiceId: "INV-LIVE-001",
    recipientLabel: "Live Testnet Contractor",
    amountUsdcStroops: firstLeaf.amountUsdcStroops,
    secret: firstLeaf.secret,
    merkleRoot: tree.root,
    pathElements: pathProof.pathElements,
    pathIndices: pathProof.pathIndices,
  });
  const recipientAddress = StrKey.encodeContract(Buffer.alloc(32, 0x77));
  const buildDir = path.resolve(import.meta.dirname, "../../../circom/build");
  const bundle = await generateClaimProof({
    credential,
    recipientAddress,
    artifacts: {
      wasm: path.join(buildDir, "payroll_compliance_js", "payroll_compliance.wasm"),
      zkey: path.join(buildDir, "payroll_compliance_final.zkey"),
    },
  });
  const proofBytes = serializeProofForSoroban(bundle.proof);
  const publicInputBuffer = new Uint8Array(4 * 32);
  bundle.publicSignals.forEach((signal, index) => {
    publicInputBuffer.set(decimalToBytes32(signal), index * 32);
  });
  const nullifierHex = BigInt(bundle.nullifierHash).toString(16).padStart(64, "0");

  console.log(`Batch: ${batchId}`);
  console.log(`Merkle root: ${rootHex}`);
  const commit = await submitCall("commit_batch", [
    new Address(publicKey).toScVal(),
    nativeToScVal(batchId, { type: "string" }),
    nativeToScVal(Buffer.from(rootHex, "hex"), { type: "bytes" }),
    new Address(escrowHookId).toScVal(),
    nativeToScVal(totalStroops, { type: "i128" }),
  ]);
  console.log(`commit_batch tx: ${commit.explorerUrl}`);

  const claim = await submitCall("verify_claim", [
    nativeToScVal(batchId, { type: "string" }),
    nativeToScVal(Buffer.from(proofBytes), { type: "bytes" }),
    nativeToScVal(Buffer.from(publicInputBuffer), { type: "bytes" }),
    new Address(recipientAddress).toScVal(),
  ]);
  console.log(`verify_claim tx: ${claim.explorerUrl}`);

  const nullifierUsed = await simulate(
    "is_nullifier_used",
    [nativeToScVal(Buffer.from(nullifierHex, "hex"), { type: "bytes" })],
    verifierId,
  );
  const releaseCount = await simulate("release_count", [], escrowHookId);
  console.log(`Nullifier used on-chain: ${String(nullifierUsed)}`);
  console.log(`Escrow release hook count: ${String(releaseCount)}`);

  // Live Reflector Pulse query on Stellar Testnet (crypto asset feed available on Testnet).
  const reflectorContract = new Contract(REFLECTOR_PULSE_TESTNET);
  const assetScVal = xdr.ScVal.scvVec([
    xdr.ScVal.scvSymbol("Stellar"),
    new Address(REFLECTOR_TESTNET_ASSET).toScVal(),
  ]);
  const account = await server.getAccount(publicKey);
  const priceTx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: TESTNET_PASSPHRASE,
  })
    .addOperation(reflectorContract.call("lastprice", assetScVal))
    .setTimeout(30)
    .build();
  const priceSim = await server.simulateTransaction(priceTx);
  let reflectorQuote: unknown = null;
  if (rpc.Api.isSimulationSuccess(priceSim) && priceSim.result) {
    const native = scValToNative(priceSim.result.retval);
    if (native && typeof native === "object" && "price" in native && "timestamp" in native) {
      const price = BigInt(String(native.price));
      reflectorQuote = {
        oracle: REFLECTOR_PULSE_TESTNET,
        asset: REFLECTOR_TESTNET_ASSET,
        base: "USD",
        decimals: 14,
        priceRaw: price.toString(),
        priceUsd: (Number(price) / 1e14).toString(),
        timestamp: Number(native.timestamp),
      };
    }
  }
  console.log(`Reflector live quote: ${JSON.stringify(reflectorQuote)}`);

  const evidence = {
    network: "testnet",
    passphrase: TESTNET_PASSPHRASE,
    verifierContractId: verifierId,
    escrowHookContractId: escrowHookId,
    employerAddress: publicKey,
    batchId,
    merkleRootHex: rootHex,
    totalStroops: totalStroops.toString(),
    recipientAddress,
    amountUsdcStroops: bundle.amountUsdcStroops,
    nullifierHash: bundle.nullifierHash,
    commitTxHash: commit.hash,
    commitExplorerUrl: commit.explorerUrl,
    claimTxHash: claim.hash,
    claimExplorerUrl: claim.explorerUrl,
    nullifierUsed,
    releaseCount,
    reflectorQuote,
  };
  const outPath = path.resolve(import.meta.dirname, "../../../.scratch/compliant-confidential-payroll/fixes/08-live-testnet-evidence.json");
  fs.writeFileSync(outPath, `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(`Wrote live evidence to ${outPath}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
