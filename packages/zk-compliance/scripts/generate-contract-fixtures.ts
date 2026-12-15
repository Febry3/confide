import fs from "node:fs";
import path from "node:path";
import { StrKey } from "@stellar/stellar-sdk";
import {
  batchIdToField,
  buildCircuitInput,
  buildPayoutMerkleTree,
  bytesToHexString,
  computeNullifierHash,
  createClaimCredential,
  decimalToBytes32,
  generateCircuitProof,
  generateClaimProof,
  recipientAddressToField,
  serializeProofForSoroban,
  serializePublicInputs,
} from "../src";

const rootDir = path.resolve(import.meta.dirname, "../../..");
const buildDir = path.join(rootDir, "circom", "build");
const artifacts = {
  wasm: path.join(buildDir, "payroll_compliance_js", "payroll_compliance.wasm"),
  zkey: path.join(buildDir, "payroll_compliance_final.zkey"),
};

function hex(bytes: Uint8Array): string {
  return bytesToHexString(bytes);
}

function concatPublicInputs(signals: readonly string[]): Uint8Array {
  const parts = serializePublicInputs(signals);
  const out = new Uint8Array(parts.length * 32);
  parts.forEach((part, index) => out.set(part, index * 32));
  return out;
}

async function main() {
  const recipientAddress = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM";
  const alternateRecipient = StrKey.encodeContract(Buffer.alloc(32, 7));
  if (!StrKey.isValidContract(recipientAddress) || !StrKey.isValidContract(alternateRecipient)) {
    throw new Error("Invalid contract address fixture");
  }

  const batchId = "batch-contract-seam-001";
  const batchIdField = batchIdToField(batchId);
  const amounts = [12_600_000_000n, 12_180_000_000n, 11_655_000_000n];
  const secrets = [111111111n, 222222222n, 333333333n];
  const leaves = secrets.map((secret, index) => ({
    secret,
    amountUsdcStroops: amounts[index] ?? 0n,
    kycVerified: true,
    batchId: batchIdField,
  }));
  const tree = buildPayoutMerkleTree(leaves);
  const index = 0;
  const selected = leaves[index];
  if (!selected) throw new Error("missing fixture leaf");
  const proof = tree.getProof(index);
  const credential = createClaimCredential({
    batchId,
    invoiceId: "INV-CONTRACT-001",
    recipientLabel: "Contract Seam Contractor",
    amountUsdcStroops: selected.amountUsdcStroops,
    secret: selected.secret,
    merkleRoot: tree.root,
    pathElements: proof.pathElements,
    pathIndices: proof.pathIndices,
  });
  const bundle = await generateClaimProof({ credential, recipientAddress, artifacts });
  const totalStroops = amounts.reduce((sum, amount) => sum + amount, 0n);
  const proofHex = hex(serializeProofForSoroban(bundle.proof));
  const publicInputs = serializePublicInputs(bundle.publicSignals);
  const validPublicInputsHex = hex(concatPublicInputs(bundle.publicSignals));
  const tamperedAmountSignals = [
    bundle.publicSignals[0],
    bundle.publicSignals[1],
    bundle.publicSignals[2],
    (BigInt(bundle.publicSignals[3]) + 1n).toString(),
  ];
  const alternateAddressField = recipientAddressToField(alternateRecipient).toString();
  const tamperedAddressSignals = [
    bundle.publicSignals[0],
    bundle.publicSignals[1],
    alternateAddressField,
    bundle.publicSignals[3],
  ];
  const tamperedRootSignals = [
    (BigInt(bundle.publicSignals[0]) + 1n).toString(),
    bundle.publicSignals[1],
    bundle.publicSignals[2],
    bundle.publicSignals[3],
  ];

  let kycZeroRejected = false;
  let kycZeroError = "";
  try {
    const input = buildCircuitInput(credential, recipientAddress);
    await generateCircuitProof({ ...input, kycVerified: 0 }, artifacts);
  } catch (error) {
    kycZeroRejected = true;
    kycZeroError = error instanceof Error ? error.message : String(error);
  }

  let invalidPathRejected = false;
  let invalidPathError = "";
  try {
    const input = buildCircuitInput(credential, recipientAddress);
    const first = input.pathElements[0];
    if (!first) throw new Error("missing path element");
    await generateCircuitProof(
      {
        ...input,
        pathElements: input.pathElements.map((value, idx) =>
          idx === 0 ? (BigInt(value) + 1n).toString() : value,
        ),
      },
      artifacts,
    );
  } catch (error) {
    invalidPathRejected = true;
    invalidPathError = error instanceof Error ? error.message : String(error);
  }

  const fixture = {
    batchId,
    merkleRootHex: hex(publicInputs[0] ?? new Uint8Array(32)),
    totalStroops: totalStroops.toString(),
    recipientAddress,
    alternateRecipient,
    valid: {
      proofHex,
      publicInputsHex: validPublicInputsHex,
      publicSignals: bundle.publicSignals,
      recipientFieldHex: hex(publicInputs[2] ?? new Uint8Array(32)),
      nullifierHex: hex(publicInputs[1] ?? new Uint8Array(32)),
      amountStroops: bundle.amountUsdcStroops,
    },
    tamperedAmount: {
      proofHex,
      publicInputsHex: hex(concatPublicInputs(tamperedAmountSignals)),
    },
    tamperedAddress: {
      proofHex,
      publicInputsHex: hex(concatPublicInputs(tamperedAddressSignals)),
    },
    tamperedRoot: {
      proofHex,
      publicInputsHex: hex(concatPublicInputs(tamperedRootSignals)),
    },
    kycZeroRejected,
    kycZeroError,
    invalidPathRejected,
    invalidPathError,
    nullifierDecimal: computeNullifierHash(credential.secret, credential.batchIdField).toString(),
    recipientFieldDecimal: recipientAddressToField(recipientAddress).toString(),
    amountBytes32Hex: hex(decimalToBytes32(bundle.amountUsdcStroops)),
  };

  const outPath = path.join(
    rootDir,
    "contracts",
    "zk-payroll-verifier",
    "test-fixtures",
    "claim_fixtures.json",
  );
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(fixture, null, 2)}\n`);
  console.log(`Wrote contract fixture to ${outPath}`);
  if (!kycZeroRejected || !invalidPathRejected) {
    throw new Error("Expected circuit to reject kycVerified=0 and invalid Merkle path");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
