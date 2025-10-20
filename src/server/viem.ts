// src/server/viem.ts
import { createPublicClient, createWalletClient, http } from "viem";
import { baseSepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";

// --- Load env ---
const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL ||
  process.env.RPC_URL ||
  "https://sepolia.base.org";

const OP_PK = process.env.OPERATOR_PK as `0x${string}`;

if (!OP_PK?.startsWith("0x") || OP_PK.length !== 66) {
  console.error(
    "❌ OPERATOR_PK is missing or invalid. It must be 0x followed by 64 hex characters."
  );
  throw new Error("Invalid OPERATOR_PK");
}

// ✅ Convert to Account object
const operatorAccount = privateKeyToAccount(OP_PK);

// --- Clients ---
export const publicClient = createPublicClient({
  chain: baseSepolia,
  transport: http(RPC_URL),
});

export const walletClient = createWalletClient({
  chain: baseSepolia,
  account: operatorAccount, // <--- critical: this tells viem to sign locally
  transport: http(RPC_URL),
});

console.log("✅ Operator wallet loaded:", operatorAccount.address);