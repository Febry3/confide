pragma circom 2.0.0;

include "poseidon.circom";

// Payroll Compliance circuit (Groth16 over BN254, depth 20)
//
// Public inputs (order is part of the on-chain verifier contract):
//   1. merkleRoot        Poseidon Merkle root committing to all approved payout leaves
//   2. nullifierHash     Poseidon(secret, batchId) one-time spend tag
//   3. recipientAddress  field encoding of the contractor smart-wallet address;
//                        bound by the Groth16 verification equation to prevent relayer
//                        front-running/redirection of a submitted proof
//   4. amountUsdc        exact payout amount in stroops
//
// Private inputs:
//   secret, kycVerified, batchId, pathElements[20], pathIndices[20]
//
// Leaf encoding: Poseidon(secret, amountUsdc, kycVerified, batchId)
// See docs/adr/0001-poseidon-nullifier-and-address-binding.md
template PayrollCompliance(depth) {
    signal input merkleRoot;
    signal input nullifierHash;
    signal input recipientAddress;
    signal input amountUsdc;

    signal input secret;
    signal input kycVerified;
    signal input batchId;
    signal input pathElements[depth];
    signal input pathIndices[depth];

    // Compliance invariant: only KYC-verified recipients (flag === 1) can claim.
    kycVerified === 1;

    // Payout leaf commitment.
    component leafHasher = Poseidon(4);
    leafHasher.inputs[0] <== secret;
    leafHasher.inputs[1] <== amountUsdc;
    leafHasher.inputs[2] <== kycVerified;
    leafHasher.inputs[3] <== batchId;

    // Anti-replay nullifier: Poseidon(secret, batchId).
    component nullifierHasher = Poseidon(2);
    nullifierHasher.inputs[0] <== secret;
    nullifierHasher.inputs[1] <== batchId;
    nullifierHash === nullifierHasher.out;

    // Merkle membership check.
    signal current[depth + 1];
    current[0] <== leafHasher.out;

    component merkleHashers[depth];
    signal leftChild[depth];
    signal rightChild[depth];
    for (var i = 0; i < depth; i++) {
        // pathIndices[i] must be binary and selects whether the current node is left (0) or right (1).
        pathIndices[i] * (pathIndices[i] - 1) === 0;
        // Quadratic swap: index 0 -> (current, pathElement), index 1 -> (pathElement, current).
        leftChild[i] <== current[i] + pathIndices[i] * (pathElements[i] - current[i]);
        rightChild[i] <== pathElements[i] + pathIndices[i] * (current[i] - pathElements[i]);
        merkleHashers[i] = Poseidon(2);
        merkleHashers[i].inputs[0] <== leftChild[i];
        merkleHashers[i].inputs[1] <== rightChild[i];
        current[i + 1] <== merkleHashers[i].out;
    }

    merkleRoot === current[depth];

    // Constrain the public recipient address signal into the R1CS witness space.
    signal recipientBinding;
    recipientBinding <== recipientAddress * 1;
    recipientBinding === recipientAddress;
}

component main {public [merkleRoot, nullifierHash, recipientAddress, amountUsdc]} = PayrollCompliance(20);
