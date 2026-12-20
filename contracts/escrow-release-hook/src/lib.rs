#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short, token::TokenClient, Address, BytesN, Env,
    Vec,
};

/// Per-batch payout escrow receiver behind the ZK verifier's
/// `release_funds(recipient, amount, claim_ref)` hook.
///
/// The contract holds Stellar Testnet USDC (SEP-41 SAC) and transfers the exact
/// claim amount to the proof-bound recipient passkey smart wallet when called by
/// the authorized verifier contract.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReleaseRecord {
    pub recipient: Address,
    pub amount: i128,
    pub claim_ref: BytesN<32>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Token,
    Verifier,
    Releases,
    Claim(BytesN<32>),
    Funding(BytesN<32>),
}

#[contract]
pub struct EscrowReleaseHook;

#[contractimpl]
impl EscrowReleaseHook {
    pub fn __constructor(env: Env, token: Address, verifier: Address) {
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage().instance().set(&DataKey::Verifier, &verifier);
        env.storage()
            .instance()
            .set(&DataKey::Releases, &Vec::<ReleaseRecord>::new(&env));
    }

    pub fn escrow_token(env: Env) -> Address {
        env.storage()
            .instance()
            .get(&DataKey::Token)
            .expect("escrow token not configured")
    }

    pub fn verifier(env: Env) -> Address {
        env.storage()
            .instance()
            .get(&DataKey::Verifier)
            .expect("escrow verifier not configured")
    }

    /// Transfer the aggregate batch funding from the funder wallet into this escrow.
    /// Idempotent per funding reference so retries never double-deposit.
    pub fn fund(env: Env, funder: Address, amount: i128, funding_ref: BytesN<32>) -> bool {
        funder.require_auth();
        if amount <= 0 {
            panic!("funding amount must be positive");
        }
        let key = DataKey::Funding(funding_ref);
        if env.storage().persistent().has(&key) {
            return false;
        }
        let token: Address = env
            .storage()
            .instance()
            .get(&DataKey::Token)
            .expect("escrow token not configured");
        TokenClient::new(&env, &token).transfer(&funder, &env.current_contract_address(), &amount);
        env.storage().persistent().set(&key, &true);
        env.events()
            .publish((symbol_short!("fund"),), (funder, amount));
        true
    }

    pub fn is_funding_ref_used(env: Env, funding_ref: BytesN<32>) -> bool {
        env.storage()
            .persistent()
            .has(&DataKey::Funding(funding_ref))
    }

    /// Called by the authorized ZK verifier after proof verification and nullifier
    /// recording. Transfers the exact payout amount to the recipient smart wallet.
    pub fn release_funds(env: Env, recipient: Address, amount: i128, claim_ref: BytesN<32>) {
        let verifier: Address = env
            .storage()
            .instance()
            .get(&DataKey::Verifier)
            .expect("escrow verifier not configured");
        verifier.require_auth();
        if amount <= 0 {
            panic!("release amount must be positive");
        }
        let claim_key = DataKey::Claim(claim_ref.clone());
        if env.storage().persistent().has(&claim_key) {
            panic!("claim already released");
        }
        let token: Address = env
            .storage()
            .instance()
            .get(&DataKey::Token)
            .expect("escrow token not configured");
        TokenClient::new(&env, &token).transfer(
            &env.current_contract_address(),
            &recipient,
            &amount,
        );
        env.storage().persistent().set(&claim_key, &true);
        let mut releases: Vec<ReleaseRecord> = env
            .storage()
            .instance()
            .get(&DataKey::Releases)
            .unwrap_or_else(|| Vec::new(&env));
        releases.push_back(ReleaseRecord {
            recipient: recipient.clone(),
            amount,
            claim_ref,
        });
        env.storage().instance().set(&DataKey::Releases, &releases);
        env.events()
            .publish((symbol_short!("release"),), (recipient, amount));
    }

    pub fn release_count(env: Env) -> u32 {
        let releases: Vec<ReleaseRecord> = env
            .storage()
            .instance()
            .get(&DataKey::Releases)
            .unwrap_or_else(|| Vec::new(&env));
        releases.len()
    }

    pub fn get_releases(env: Env) -> Vec<ReleaseRecord> {
        env.storage()
            .instance()
            .get(&DataKey::Releases)
            .unwrap_or_else(|| Vec::new(&env))
    }
}
