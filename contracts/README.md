# Cryptid Smart Contracts (Immutable Notary)

Cryptid uses Polygon Amoy strictly as a **zero-PII cryptographic notary** for faculty-approved achievements and certifications. No student emails, roll numbers, raw files, or ledger balances are ever placed on-chain—only deterministic SHA-256 digests.

Two compatible Solidity contracts are included:
- **`blockchain/contracts/CryptidRegistry.sol` (Primary):** Supports string digest anchoring (`anchorHash(string,address)` / `verifyHash(string)`), `bytes32` UUID-to-digest mapping (`achievementHashes(bytes32)`), and Soulbound ERC-1155 category badges.
- **`contracts/AchievementAnchor.sol` (Minimal Zero-Dependency Notary):** Lightweight standalone contract exposing `anchorHash(bytes32,bytes32)` and `achievementHashes(bytes32)` for Remix deployment.

## Environment Variables

### Backend (`server/.env` / `docker-compose.yml`)
```env
POLYGON_AMOY_RPC_URL="https://rpc-amoy.polygon.technology"
BLOCKCHAIN_PRIVATE_KEY="0x..."
CRYPTID_REGISTRY_ADDRESS="0xYourDeployedContractAddress"
# Optional if using standalone AchievementAnchor.sol instead:
ANCHOR_CONTRACT_ADDRESS=""
```

### Frontend (`client/.env`)
```env
VITE_POLYGON_RPC_URL="https://rpc-amoy.polygon.technology"
VITE_CRYPTID_REGISTRY_ADDRESS="0xYourDeployedContractAddress"
VITE_ANCHOR_CONTRACT_ADDRESS="0xYourDeployedContractAddress"
```
