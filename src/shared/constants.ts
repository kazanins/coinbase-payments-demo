export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 84532); // Base Sepolia
export const USDC = process.env.NEXT_PUBLIC_USDC as `0x${string}`;
export const ESCROW = process.env.NEXT_PUBLIC_ESCROW as `0x${string}`;
export const ERC3009_COLLECTOR = process.env.NEXT_PUBLIC_ERC3009_COLLECTOR as `0x${string}`;
export const REFUND_COLLECTOR = process.env.REFUND_COLLECTOR as `0x${string}`;
export const MERCHANT_PAYOUT = process.env.MERCHANT_PAYOUT as `0x${string}`;

// 4 products (USDC has 6 decimals)
export const SKUS = {
  A: { label: "0.01 USDC", amount: 10_000n, scenario: "charge" },
  B: { label: "0.02 USDC", amount: 20_000n, scenario: "authorize_expire_reclaim" },
  C: { label: "0.03 USDC", amount: 30_000n, scenario: "charge_refund" },
  D: { label: "0.04 USDC", amount: 40_000n, scenario: "authorize_capture" },
} as const;

export const SIG_WINDOW_SECS = 5 * 60; // 5 minutes