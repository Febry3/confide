#![no_std]

#[cfg(test)]
extern crate std;

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, Address, Bytes, BytesN, Env,
    String as SorobanString, Vec as SorobanVec,
};

mod vk_generated;

#[cfg(test)]
mod test;

use soroban_sdk::crypto::bn254::{Bn254G1Affine, Bn254G2Affine, Bn254Fr};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum PayrollError {
    InvalidProofLength = 1,
    InvalidPublicInputCount = 2,
    VerificationFailed = 3,
    VkNotSet = 4,
    NullifierAlreadyUsed = 5,
    BatchAlreadyExists = 6,
    BatchNotFound = 7,
    RootNotCommitted = 8,
    RecipientBindingMismatch = 9,
    InvalidAmount = 10,
    BatchCancelled = 11,
    Unauthorized = 12,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Vk,
    VerifyCount,
    Batch(SorobanString),
    Nullifier(BytesN<32>),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BatchInfo {
    pub merkle_root: BytesN<32>,
    pub escrow_contract: Address,
    pub total_amount: i128,
    pub active: bool,
    pub employer: Address,
    pub cancelled: bool,
}

#[soroban_sdk::contractclient(name = "EscrowReleaseClient")]
pub trait EscrowRelease {
    fn release_funds(env: Env, recipient: Address, amount: i128, claim_ref: BytesN<32>);
}

#[contract]
pub struct ZkPayrollVerifier;

#[contractimpl]
impl ZkPayrollVerifier {
    /// Stores the embedded BN254 Groth16 verification key generated from Ticket 04 artifacts.
    pub fn __constructor(env: Env) {
        let vk = Bytes::from_slice(&env, vk_generated::VERIFICATION_KEY);
        env.storage().instance().set(&DataKey::Vk, &vk);
        env.storage().instance().set(&DataKey::VerifyCount, &0u64);
    }

    pub fn verification_key_len(env: Env) -> u32 {
        let vk: Bytes = env
            .storage()
            .instance()
            .get(&DataKey::Vk)
            .unwrap_or_else(|| Bytes::new(&env));
        vk.len()
    }

    /// Commits only a batch Merkle root and non-sensitive escrow linkage on-chain.
    /// No salaries, recipient labels, or claim secrets are stored.
    pub fn commit_batch(
        env: Env,
        employer: Address,
        batch_id: SorobanString,
        merkle_root: BytesN<32>,
        escrow_contract: Address,
        total_amount: i128,
    ) -> Result<(), PayrollError> {
        employer.require_auth();
        if total_amount <= 0 {
            return Err(PayrollError::InvalidAmount);
        }
        let key = DataKey::Batch(batch_id.clone());
        if env.storage().persistent().has(&key) {
            return Err(PayrollError::BatchAlreadyExists);
        }
        let info = BatchInfo {
            merkle_root: merkle_root.clone(),
            escrow_contract,
            total_amount,
            active: true,
            employer,
            cancelled: false,
        };
        env.storage().persistent().set(&key, &info);
        env.events()
            .publish((symbol_short!("commit"), batch_id), (merkle_root, total_amount));
        Ok(())
    }

    /// Verifies a Groth16 claim proof against committed batch root, anti-replay nullifier,
    /// bound recipient address, and bound exact USDC stroops amount. On success records the
    /// nullifier and invokes the escrow release trigger for the bound recipient/amount.
    pub fn verify_claim(
        env: Env,
        batch_id: SorobanString,
        proof: BytesN<256>,
        public_inputs: Bytes,
        recipient: Address,
    ) -> Result<bool, PayrollError> {
        if public_inputs.len() != 128 {
            return Err(PayrollError::InvalidPublicInputCount);
        }

        let info: BatchInfo = env
            .storage()
            .persistent()
            .get(&DataKey::Batch(batch_id.clone()))
            .ok_or(PayrollError::BatchNotFound)?;
        if info.cancelled {
            return Err(PayrollError::BatchCancelled);
        }
        if !info.active {
            return Err(PayrollError::BatchNotFound);
        }

        let root_bytes = slice_bytesn::<32>(&env, &public_inputs, 0)?;
        if root_bytes != info.merkle_root {
            return Err(PayrollError::RootNotCommitted);
        }
        let nullifier = slice_bytesn::<32>(&env, &public_inputs, 32)?;
        let nullifier_key = DataKey::Nullifier(nullifier.clone());
        if env.storage().persistent().has(&nullifier_key) {
            return Err(PayrollError::NullifierAlreadyUsed);
        }
        let recipient_field_bytes = slice_bytesn::<32>(&env, &public_inputs, 64)?;
        let amount_bytes = slice_bytesn::<32>(&env, &public_inputs, 96)?;
        let amount = bytes32_to_i128(&amount_bytes)?;

        // Bind the actual recipient Stellar address to the proof's recipientAddress public input.
        let recipient_hash = env
            .crypto()
            .sha256(&recipient.to_string().to_bytes())
            .to_bytes();
        let expected_binding = Bn254Fr::from_bytes(recipient_hash);
        let provided_binding = Bn254Fr::from_bytes(recipient_field_bytes.clone());
        if expected_binding != provided_binding {
            return Err(PayrollError::RecipientBindingMismatch);
        }

        verify_groth16(&env, &proof, &public_inputs)?;

        env.storage().persistent().set(&nullifier_key, &true);
        let count: u64 = env
            .storage()
            .instance()
            .get(&DataKey::VerifyCount)
            .unwrap_or(0);
        env.storage()
            .instance()
            .set(&DataKey::VerifyCount, &(count + 1));

        EscrowReleaseClient::new(&env, &info.escrow_contract).release_funds(
            &recipient,
            &amount,
            &nullifier,
        );

        env.events().publish(
            (symbol_short!("claim"), batch_id),
            (nullifier, recipient, amount),
        );
        Ok(true)
    }

    /// Employer-authorized cancellation of a committed batch. Marks the batch cancelled so
    /// subsequent claims fail with `BatchCancelled`; already-spent nullifiers and escrow
    /// releases remain untouched so completed payouts are never reversed.
    pub fn cancel_batch(
        env: Env,
        employer: Address,
        batch_id: SorobanString,
    ) -> Result<(), PayrollError> {
        let key = DataKey::Batch(batch_id.clone());
        let mut info: BatchInfo = env
            .storage()
            .persistent()
            .get(&key)
            .ok_or(PayrollError::BatchNotFound)?;
        if info.cancelled {
            return Err(PayrollError::BatchCancelled);
        }
        if employer != info.employer {
            return Err(PayrollError::Unauthorized);
        }
        info.employer.require_auth();
        info.cancelled = true;
        info.active = false;
        env.storage().persistent().set(&key, &info);
        env.events()
            .publish((symbol_short!("cancel"), batch_id), (employer,));
        Ok(())
    }

    pub fn is_nullifier_used(env: Env, nullifier: BytesN<32>) -> bool {
        env.storage()
            .persistent()
            .has(&DataKey::Nullifier(nullifier))
    }

    pub fn get_batch_root(env: Env, batch_id: SorobanString) -> Option<BytesN<32>> {
        env.storage()
            .persistent()
            .get::<DataKey, BatchInfo>(&DataKey::Batch(batch_id))
            .map(|info| info.merkle_root)
    }

    pub fn get_batch_info(env: Env, batch_id: SorobanString) -> Option<BatchInfo> {
        env.storage()
            .persistent()
            .get(&DataKey::Batch(batch_id))
    }

    pub fn verify_count(env: Env) -> u64 {
        env.storage()
            .instance()
            .get(&DataKey::VerifyCount)
            .unwrap_or(0)
    }
}

fn slice_bytesn<const N: usize>(
    _env: &Env,
    data: &Bytes,
    start: u32,
) -> Result<BytesN<N>, PayrollError> {
    let slice = data.slice(start..start + N as u32);
    BytesN::<N>::try_from(&slice).map_err(|_| PayrollError::InvalidPublicInputCount)
}

fn bytes32_to_i128(bytes: &BytesN<32>) -> Result<i128, PayrollError> {
    let arr = bytes.to_array();
    for byte in arr.iter().take(16) {
        if *byte != 0 {
            return Err(PayrollError::InvalidAmount);
        }
    }
    let mut value: u128 = 0;
    for byte in arr.iter().skip(16) {
        value = (value << 8) | (*byte as u128);
    }
    let amount = i128::try_from(value).map_err(|_| PayrollError::InvalidAmount)?;
    if amount <= 0 {
        return Err(PayrollError::InvalidAmount);
    }
    Ok(amount)
}

fn verify_groth16(env: &Env, proof: &BytesN<256>, public_inputs: &Bytes) -> Result<(), PayrollError> {
    let vk: Bytes = env
        .storage()
        .instance()
        .get(&DataKey::Vk)
        .ok_or(PayrollError::VkNotSet)?;
    let expected_vk_len = 452 + 5 * 64;
    if vk.len() != expected_vk_len {
        return Err(PayrollError::VkNotSet);
    }

    let proof_arr = proof.to_array();
    let a_arr: [u8; 64] = to_array_64(&proof_arr[0..64])?;
    let b_arr: [u8; 128] = to_array_128(&proof_arr[64..192])?;
    let c_arr: [u8; 64] = to_array_64(&proof_arr[192..256])?;

    let bn254 = env.crypto().bn254();
    let a = Bn254G1Affine::from_bytes(BytesN::from_array(env, &a_arr));
    let b = Bn254G2Affine::from_bytes(BytesN::from_array(env, &b_arr));
    let c = Bn254G1Affine::from_bytes(BytesN::from_array(env, &c_arr));

    let alpha = Bn254G1Affine::from_bytes(slice_bytesn::<64>(env, &vk, 0)?);
    let beta = Bn254G2Affine::from_bytes(slice_bytesn::<128>(env, &vk, 64)?);
    let gamma = Bn254G2Affine::from_bytes(slice_bytesn::<128>(env, &vk, 192)?);
    let delta = Bn254G2Affine::from_bytes(slice_bytesn::<128>(env, &vk, 320)?);

    let ic_count = u32::from_be_bytes([
        vk.get(448).unwrap_or(0),
        vk.get(449).unwrap_or(0),
        vk.get(450).unwrap_or(0),
        vk.get(451).unwrap_or(0),
    ]);
    if ic_count < 5 {
        return Err(PayrollError::VkNotSet);
    }

    let mut vk_x = Bn254G1Affine::from_bytes(slice_bytesn::<64>(env, &vk, 452)?);
    let num_inputs = public_inputs.len() / 32;
    for i in 0..num_inputs {
        let fr_bytes = slice_bytesn::<32>(env, public_inputs, i * 32)?;
        let fr = Bn254Fr::from_bytes(fr_bytes);
        let ic_offset = 452 + (i + 1) * 64;
        let ic_point = Bn254G1Affine::from_bytes(slice_bytesn::<64>(env, &vk, ic_offset)?);
        let term = bn254.g1_mul(&ic_point, &fr);
        vk_x = bn254.g1_add(&vk_x, &term);
    }

    let neg_a = -a;
    let g1 = SorobanVec::from_array(env, [neg_a, alpha, vk_x, c]);
    let g2 = SorobanVec::from_array(env, [b, beta, gamma, delta]);
    if !bn254.pairing_check(g1, g2) {
        return Err(PayrollError::VerificationFailed);
    }
    Ok(())
}

fn to_array_64(slice: &[u8]) -> Result<[u8; 64], PayrollError> {
    slice.try_into().map_err(|_| PayrollError::InvalidProofLength)
}

fn to_array_128(slice: &[u8]) -> Result<[u8; 128], PayrollError> {
    slice.try_into().map_err(|_| PayrollError::InvalidProofLength)
}
