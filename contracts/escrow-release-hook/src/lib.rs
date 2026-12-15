#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, Address, BytesN, Env, Vec};

/// Minimal Testnet escrow release receiver used behind the ZK verifier's
/// `release_funds(recipient, amount, claim_ref)` hook for the live end-to-end demo.
/// Production deployments point the verifier at the Trustless Work escrow contract
/// adapter instead.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReleaseRecord {
    pub recipient: Address,
    pub amount: i128,
    pub claim_ref: BytesN<32>,
}

#[contract]
pub struct EscrowReleaseHook;

#[contractimpl]
impl EscrowReleaseHook {
    pub fn release_funds(env: Env, recipient: Address, amount: i128, claim_ref: BytesN<32>) {
        let key = symbol_short!("rel");
        let mut releases: Vec<ReleaseRecord> = env
            .storage()
            .instance()
            .get(&key)
            .unwrap_or_else(|| Vec::new(&env));
        releases.push_back(ReleaseRecord {
            recipient,
            amount,
            claim_ref,
        });
        env.storage().instance().set(&key, &releases);
        env.events()
            .publish((symbol_short!("release"),), (amount,));
    }

    pub fn release_count(env: Env) -> u32 {
        let releases: Vec<ReleaseRecord> = env
            .storage()
            .instance()
            .get(&symbol_short!("rel"))
            .unwrap_or_else(|| Vec::new(&env));
        releases.len()
    }

    pub fn get_releases(env: Env) -> Vec<ReleaseRecord> {
        env.storage()
            .instance()
            .get(&symbol_short!("rel"))
            .unwrap_or_else(|| Vec::new(&env))
    }
}
