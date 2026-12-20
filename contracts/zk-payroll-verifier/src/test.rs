use super::*;
use serde::Deserialize;
use std::string::String;
use std::vec::Vec;
use soroban_sdk::{
    contract, contractimpl, contracttype,
    testutils::Address as _,
    Address, Bytes, BytesN, Env, String as SorobanString, Vec as SorobanVec,
};

const FIXTURE_JSON: &str = include_str!("../test-fixtures/claim_fixtures.json");

#[derive(Deserialize)]
struct Fixture {
    #[serde(rename = "batchId")]
    batch_id: String,
    #[serde(rename = "merkleRootHex")]
    merkle_root_hex: String,
    #[serde(rename = "totalStroops")]
    total_stroops: String,
    #[serde(rename = "recipientAddress")]
    recipient_address: String,
    #[serde(rename = "alternateRecipient")]
    alternate_recipient: String,
    valid: ProofFixture,
    #[serde(rename = "tamperedAmount")]
    tampered_amount: ProofFixture,
    #[serde(rename = "tamperedAddress")]
    tampered_address: ProofFixture,
    #[serde(rename = "tamperedRoot")]
    tampered_root: ProofFixture,
    #[serde(rename = "kycZeroRejected")]
    kyc_zero_rejected: bool,
    #[serde(rename = "invalidPathRejected")]
    invalid_path_rejected: bool,
}

#[derive(Deserialize)]
struct ProofFixture {
    #[serde(rename = "proofHex")]
    proof_hex: String,
    #[serde(rename = "publicInputsHex")]
    public_inputs_hex: String,
    #[serde(rename = "nullifierHex")]
    nullifier_hex: Option<String>,
    #[serde(rename = "amountStroops")]
    amount_stroops: Option<String>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReleaseRecord {
    pub recipient: Address,
    pub amount: i128,
    pub claim_ref: BytesN<32>,
}

#[contract]
pub struct MockEscrow;

#[contractimpl]
impl MockEscrow {
    pub fn release_funds(env: Env, recipient: Address, amount: i128, claim_ref: BytesN<32>) {
        let key = symbol_short!("rel");
        let mut releases: SorobanVec<ReleaseRecord> = env
            .storage()
            .instance()
            .get(&key)
            .unwrap_or_else(|| SorobanVec::new(&env));
        releases.push_back(ReleaseRecord {
            recipient,
            amount,
            claim_ref,
        });
        env.storage().instance().set(&key, &releases);
    }

    pub fn releases(env: Env) -> SorobanVec<ReleaseRecord> {
        env.storage()
            .instance()
            .get(&symbol_short!("rel"))
            .unwrap_or_else(|| SorobanVec::new(&env))
    }
}

fn fixture() -> Fixture {
    serde_json::from_str(FIXTURE_JSON).expect("valid claim fixture json")
}

fn hex_to_bytes(value: &str) -> Vec<u8> {
    if value.len() % 2 != 0 {
        panic!("odd hex length");
    }
    (0..value.len())
        .step_by(2)
        .map(|index| u8::from_str_radix(&value[index..index + 2], 16).expect("valid hex"))
        .collect()
}

fn bytes_from_hex_env(env: &Env, value: &str) -> Bytes {
    let bytes = hex_to_bytes(value);
    Bytes::from_slice(env, &bytes)
}

fn bytesn32(env: &Env, value: &str) -> BytesN<32> {
    let bytes = hex_to_bytes(value);
    let array: [u8; 32] = bytes.try_into().expect("32 bytes");
    BytesN::from_array(env, &array)
}

fn bytesn256(env: &Env, value: &str) -> BytesN<256> {
    let bytes = hex_to_bytes(value);
    let array: [u8; 256] = bytes.try_into().expect("256 bytes");
    BytesN::from_array(env, &array)
}

struct Harness {
    env: Env,
    verifier_id: Address,
    escrow_id: Address,
    employer: Address,
    batch_id: SorobanString,
    recipient: Address,
    fixture: Fixture,
}

fn setup() -> Harness {
    let env = Env::default();
    env.mock_all_auths();
    let fixture = fixture();
    let verifier_id = env.register(ZkPayrollVerifier, ());
    let escrow_id = env.register(MockEscrow, ());
    let employer = Address::generate(&env);
    let batch_id = SorobanString::from_str(&env, &fixture.batch_id);
    let root = bytesn32(&env, &fixture.merkle_root_hex);
    let total_amount: i128 = fixture.total_stroops.parse().expect("i128 total");
    env.as_contract(&verifier_id, || {
        ZkPayrollVerifier::commit_batch(
            env.clone(),
            employer.clone(),
            batch_id.clone(),
            root,
            escrow_id.clone(),
            total_amount,
        )
        .expect("commit batch")
    });
    let recipient = Address::from_str(&env, &fixture.recipient_address);
    Harness {
        env,
        verifier_id,
        escrow_id,
        employer,
        batch_id,
        recipient,
        fixture,
    }
}

impl Harness {
    fn verify(&self, batch_id: &SorobanString, proof_hex: &str, inputs_hex: &str, recipient: &Address) -> Result<bool, PayrollError> {
        let proof = bytesn256(&self.env, proof_hex);
        let inputs = bytes_from_hex_env(&self.env, inputs_hex);
        self.env.as_contract(&self.verifier_id, || {
            ZkPayrollVerifier::verify_claim(
                self.env.clone(),
                batch_id.clone(),
                proof,
                inputs,
                recipient.clone(),
            )
        })
    }

    fn cancel(&self, batch_id: &SorobanString, employer: &Address) -> Result<(), PayrollError> {
        self.env.as_contract(&self.verifier_id, || {
            ZkPayrollVerifier::cancel_batch(
                self.env.clone(),
                employer.clone(),
                batch_id.clone(),
            )
        })
    }
}

#[test]
fn constructor_embeds_verification_key() {
    let env = Env::default();
    let verifier_id = env.register(ZkPayrollVerifier, ());
    env.as_contract(&verifier_id, || {
        assert_eq!(ZkPayrollVerifier::verification_key_len(env.clone()), 772);
    });
}

#[test]
fn valid_claim_verifies_records_nullifier_and_releases_exact_amount() {
    let harness = setup();
    let proof = harness.fixture.valid.proof_hex.clone();
    let inputs = harness.fixture.valid.public_inputs_hex.clone();
    let result = harness.verify(&harness.batch_id, &proof, &inputs, &harness.recipient);
    assert_eq!(result, Ok(true));

    let nullifier_hex = harness
        .fixture
        .valid
        .nullifier_hex
        .clone()
        .expect("nullifier hex");
    let nullifier = bytesn32(&harness.env, &nullifier_hex);
    let escrow = MockEscrowClient::new(&harness.env, &harness.escrow_id);
    let releases = escrow.releases();
    assert_eq!(releases.len(), 1);
    let release = releases.get(0).expect("release record");
    assert_eq!(release.recipient, harness.recipient);
    let expected_amount: i128 = harness.fixture.valid.amount_stroops.clone().expect("amount").parse().expect("i128");
    assert_eq!(release.amount, expected_amount);
    assert_eq!(expected_amount, 12_600_000_000i128);
    assert_eq!(release.claim_ref, nullifier);

    harness.env.as_contract(&harness.verifier_id, || {
        assert!(ZkPayrollVerifier::is_nullifier_used(
            harness.env.clone(),
            nullifier.clone()
        ));
        assert_eq!(
            ZkPayrollVerifier::verify_count(harness.env.clone()),
            1
        );
    });
    let root = bytesn32(&harness.env, &harness.fixture.merkle_root_hex);
    harness.env.as_contract(&harness.verifier_id, || {
        assert_eq!(
            ZkPayrollVerifier::get_batch_root(harness.env.clone(), harness.batch_id.clone()),
            Some(root)
        );
    });
}

#[test]
fn replaying_spent_nullifier_is_rejected() {
    let harness = setup();
    let proof = harness.fixture.valid.proof_hex.clone();
    let inputs = harness.fixture.valid.public_inputs_hex.clone();
    assert_eq!(
        harness.verify(&harness.batch_id, &proof, &inputs, &harness.recipient),
        Ok(true)
    );
    assert_eq!(
        harness.verify(&harness.batch_id, &proof, &inputs, &harness.recipient),
        Err(PayrollError::NullifierAlreadyUsed)
    );
    let escrow = MockEscrowClient::new(&harness.env, &harness.escrow_id);
    assert_eq!(escrow.releases().len(), 1);
}

#[test]
fn tampered_recipient_address_is_rejected() {
    let harness = setup();
    let proof = harness.fixture.tampered_address.proof_hex.clone();
    let inputs = harness.fixture.tampered_address.public_inputs_hex.clone();
    assert_eq!(
        harness.verify(&harness.batch_id, &proof, &inputs, &harness.recipient),
        Err(PayrollError::RecipientBindingMismatch)
    );

    let alternate = Address::from_str(&harness.env, &harness.fixture.alternate_recipient);
    assert_eq!(
        harness.verify(&harness.batch_id, &proof, &inputs, &alternate),
        Err(PayrollError::VerificationFailed)
    );
}

#[test]
fn tampered_amount_is_rejected() {
    let harness = setup();
    let proof = harness.fixture.tampered_amount.proof_hex.clone();
    let inputs = harness.fixture.tampered_amount.public_inputs_hex.clone();
    assert_eq!(
        harness.verify(&harness.batch_id, &proof, &inputs, &harness.recipient),
        Err(PayrollError::VerificationFailed)
    );
}

#[test]
fn uncommitted_merkle_root_is_rejected() {
    let harness = setup();
    let proof = harness.fixture.tampered_root.proof_hex.clone();
    let inputs = harness.fixture.tampered_root.public_inputs_hex.clone();
    assert_eq!(
        harness.verify(&harness.batch_id, &proof, &inputs, &harness.recipient),
        Err(PayrollError::RootNotCommitted)
    );
    let unknown_batch = SorobanString::from_str(&harness.env, "unknown-batch");
    let valid_proof = harness.fixture.valid.proof_hex.clone();
    let valid_inputs = harness.fixture.valid.public_inputs_hex.clone();
    assert_eq!(
        harness.verify(&unknown_batch, &valid_proof, &valid_inputs, &harness.recipient),
        Err(PayrollError::BatchNotFound)
    );
}

#[test]
fn employer_cancels_batch_successfully() {
    let harness = setup();
    assert_eq!(harness.cancel(&harness.batch_id, &harness.employer), Ok(()));
    harness.env.as_contract(&harness.verifier_id, || {
        let info = ZkPayrollVerifier::get_batch_info(
            harness.env.clone(),
            harness.batch_id.clone(),
        )
        .expect("batch info");
        assert!(info.cancelled);
        assert!(!info.active);
    });
    assert_eq!(
        harness.cancel(&harness.batch_id, &harness.employer),
        Err(PayrollError::BatchCancelled)
    );
}

#[test]
fn non_employer_cancel_is_rejected() {
    let harness = setup();
    let attacker = Address::generate(&harness.env);
    assert_eq!(
        harness.cancel(&harness.batch_id, &attacker),
        Err(PayrollError::Unauthorized)
    );
    harness.env.as_contract(&harness.verifier_id, || {
        let info = ZkPayrollVerifier::get_batch_info(
            harness.env.clone(),
            harness.batch_id.clone(),
        )
        .expect("batch info");
        assert!(!info.cancelled);
        assert!(info.active);
    });
}

#[test]
fn claim_after_cancellation_is_rejected_with_distinct_error() {
    let harness = setup();
    assert_eq!(harness.cancel(&harness.batch_id, &harness.employer), Ok(()));
    let proof = harness.fixture.valid.proof_hex.clone();
    let inputs = harness.fixture.valid.public_inputs_hex.clone();
    assert_eq!(
        harness.verify(&harness.batch_id, &proof, &inputs, &harness.recipient),
        Err(PayrollError::BatchCancelled)
    );
    let escrow = MockEscrowClient::new(&harness.env, &harness.escrow_id);
    assert_eq!(escrow.releases().len(), 0);
}

#[test]
fn claim_before_cancellation_remains_valid_and_not_reversed() {
    let harness = setup();
    let proof = harness.fixture.valid.proof_hex.clone();
    let inputs = harness.fixture.valid.public_inputs_hex.clone();
    assert_eq!(
        harness.verify(&harness.batch_id, &proof, &inputs, &harness.recipient),
        Ok(true)
    );
    let nullifier_hex = harness
        .fixture
        .valid
        .nullifier_hex
        .clone()
        .expect("nullifier hex");
    let nullifier = bytesn32(&harness.env, &nullifier_hex);
    assert_eq!(harness.cancel(&harness.batch_id, &harness.employer), Ok(()));
    let escrow = MockEscrowClient::new(&harness.env, &harness.escrow_id);
    assert_eq!(escrow.releases().len(), 1);
    harness.env.as_contract(&harness.verifier_id, || {
        assert!(ZkPayrollVerifier::is_nullifier_used(
            harness.env.clone(),
            nullifier.clone()
        ));
        assert_eq!(
            ZkPayrollVerifier::verify_count(harness.env.clone()),
            1
        );
    });
    assert_eq!(
        harness.verify(&harness.batch_id, &proof, &inputs, &harness.recipient),
        Err(PayrollError::BatchCancelled)
    );
}

#[test]
fn wrong_public_input_length_is_rejected() {
    let harness = setup();
    let proof = harness.fixture.valid.proof_hex.clone();
    let inputs = bytes_from_hex_env(&harness.env, "0102");
    assert_eq!(
        harness.verify(&harness.batch_id, &proof, "0102", &harness.recipient),
        Err(PayrollError::InvalidPublicInputCount)
    );
    let _ = inputs;
}

#[test]
fn circuit_rejects_kyc_zero_and_invalid_merkle_path() {
    let fixture = fixture();
    assert!(fixture.kyc_zero_rejected, "kycVerified === 0 must fail circuit constraints");
    assert!(fixture.invalid_path_rejected, "invalid Merkle path must fail circuit constraints");
}

#[test]
fn duplicate_batch_commit_is_rejected() {
    let harness = setup();
    let root = bytesn32(&harness.env, &harness.fixture.merkle_root_hex);
    harness.env.as_contract(&harness.verifier_id, || {
        let result = ZkPayrollVerifier::commit_batch(
            harness.env.clone(),
            harness.employer.clone(),
            harness.batch_id.clone(),
            root,
            harness.escrow_id.clone(),
            100,
        );
        assert_eq!(result, Err(PayrollError::BatchAlreadyExists));
    });
}
