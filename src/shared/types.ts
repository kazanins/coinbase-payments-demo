export type Order = {
  orderId: string;
  sku: keyof typeof import("./constants").SKUS;
  payer: `0x${string}`;
  amount: bigint;
  expiresAt: number; // unix seconds
};

export type Erc3009Message = {
  from: `0x${string}`;
  to: `0x${string}`;
  value: bigint;
  validAfter: number;
  validBefore: number;
  nonce: `0x${string}`; // 32-byte hex
};

export type Erc712Domain = {
  name: string;      // USDC EIP-712 name
  version: string;   // USDC EIP-712 version
  chainId: number;   // 84532
  verifyingContract: `0x${string}`; // USDC
};

// The EIP-3009 typed-data "TransferWithAuthorization"
export const Erc3009Types = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;