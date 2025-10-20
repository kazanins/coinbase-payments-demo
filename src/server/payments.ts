// payments.ts
import { ethers } from "ethers";
import { AUTH_CAPTURE_ESCROW_ABI } from "./authCaptureEscrow.abi";

// ====== constants ======
export const ESCROW_ADDR = "0xBdEA0D1bcC5966192B070Fdf62aB4EF5b4420cff";
export const ERC3009_COLLECTOR_ADDR = "0x0E3dF9510de65469C4518D7843919c0b8C7A7757";

// Choose network
// Base mainnet: 8453, Base Sepolia: 84532
export const CHAIN_ID = 84532; // <-- set to 8453 for mainnet

// Your token (USDC) on this chain
export const TOKEN_ADDR = "<USDC_TOKEN_ADDRESS_ON_THIS_CHAIN>";

// Pull these by calling token.name() and token.version() (or from explorer)
export const EIP712_NAME = "<token name e.g., 'USD Coin'>";     // read from token
export const EIP712_VERSION = "<token version e.g., '2'>";       // read from token

// ====== shared tuple builder ======
export type PaymentInfo = {
  operator: string;
  payer: string;
  receiver: string;
  token: string;
  maxAmount: bigint;              // in token base units
  preApprovalExpiry: number;      // unix seconds
  authorizationExpiry: number;    // unix seconds
  refundExpiry: number;           // unix seconds
  minFeeBps: number;              // e.g., 0
  maxFeeBps: number;              // e.g., 0 or 500 (5%)
  feeReceiver: string;            // can be 0x0 if unused (then capture can set any)
  salt: bigint;                   // random 256-bit
};

export function asTuple(p: PaymentInfo): any[] {
  return [
    p.operator, p.payer, p.receiver, p.token,
    p.maxAmount,
    p.preApprovalExpiry, p.authorizationExpiry, p.refundExpiry,
    p.minFeeBps, p.maxFeeBps, p.feeReceiver, p.salt
  ];
}

// ====== core contracts ======
export function escrow(providerOrSigner: ethers.Provider | ethers.Signer) {
  return new ethers.Contract(ESCROW_ADDR, AUTH_CAPTURE_ESCROW_ABI, providerOrSigner);
}

// ====== helper: compute ERC-3009 nonce ======
// The collector uses getHash(PaymentInfo) with payer temporarily set to 0x0.
// We mimic that: pass a copy of PaymentInfo where payer = 0x000...0 to escrow.getHash(...)
export async function getErc3009Nonce(
  provider: ethers.Provider,
  p: PaymentInfo
): Promise<string> {
  const zeroPayer = { ...p, payer: ethers.ZeroAddress };
  const e = escrow(provider);
  const nonce: string = await e.getHash(asTuple(zeroPayer));
  return nonce; // bytes32 hex string
}

// ====== helper: build and sign ReceiveWithAuthorization ======
export async function signReceiveWithAuthorization(params: {
  signer: ethers.Signer;     // payer's signer (EOA for simplest case)
  token: string;             // USDC address
  domainName: string;        // token name() -- e.g., "USD Coin"
  domainVersion: string;     // token version() -- e.g., "2"
  chainId: number;
  from: string;              // payer
  to: string;                // MUST be the ERC3009 collector (it pulls to itself first)
  value: bigint;             // maxAmount
  validAfter: bigint;        // usually 0n
  validBefore: bigint;       // equal to preApprovalExpiry in PaymentInfo
  nonce: string;             // bytes32 from getErc3009Nonce(...)
}): Promise<string> {
  const domain = {
    name: params.domainName,
    version: params.domainVersion,
    chainId: params.chainId,
    verifyingContract: params.token
  };

  const types = {
    ReceiveWithAuthorization: [
      { name: "from",        type: "address" },
      { name: "to",          type: "address" },
      { name: "value",       type: "uint256" },
      { name: "validAfter",  type: "uint256" },
      { name: "validBefore", type: "uint256" },
      { name: "nonce",       type: "bytes32" }
    ]
  };

  const message = {
    from: params.from,
    to: params.to,
    value: params.value,
    validAfter: params.validAfter,
    validBefore: params.validBefore,
    nonce: params.nonce
  };

  // ethers v6
  // returns 0x… signature (collectorData)
  return await (params.signer as any).signTypedData(domain, types, message);
}

// ====== flows ======
export async function flow_authorize(args: {
  signer: ethers.Signer;        // operator signer
  provider: ethers.Provider;
  p: PaymentInfo;               // with payer set to the shopper
  amount: bigint;               // amount to authorize (<= maxAmount)
}): Promise<ethers.TransactionResponse> {
  const e = escrow(args.signer);
  const nonce = await getErc3009Nonce(args.provider, args.p);

  const signature = await signReceiveWithAuthorization({
    signer: args.signer.provider!.getSigner(args.p.payer), // if you actually have payer's signer here; 
    // In practice the front-end calls this with the payer's wallet, not the operator signer.
    token: args.p.token,
    domainName: EIP712_NAME,
    domainVersion: EIP712_VERSION,
    chainId: CHAIN_ID,
    from: args.p.payer,
    to: ERC3009_COLLECTOR_ADDR,
    value: args.p.maxAmount,
    validAfter: 0n,
    validBefore: BigInt(args.p.preApprovalExpiry),
    nonce
  });

  // call authorize; fee is applied only on capture
  return await e.authorize(
    asTuple(args.p),
    args.amount,
    ERC3009_COLLECTOR_ADDR,
    signature
  );
}

export async function flow_capture(args: {
  signer: ethers.Signer;     // operator signer
  p: PaymentInfo;
  amount: bigint;
  feeBps: number;            // must be within [minFeeBps, maxFeeBps]
  feeReceiver: string;       // should match p.feeReceiver unless p.feeReceiver == 0x0
}) {
  const e = escrow(args.signer);
  return await e.capture(asTuple(args.p), args.amount, args.feeBps, args.feeReceiver);
}

export async function flow_charge(args: {
  signer: ethers.Signer;     // operator signer
  provider: ethers.Provider;
  p: PaymentInfo;
  amount: bigint;
  feeBps: number;
  feeReceiver: string;
}) {
  const e = escrow(args.signer);
  const nonce = await getErc3009Nonce(args.provider, args.p);
  const signature = await signReceiveWithAuthorization({
    signer: args.signer.provider!.getSigner(args.p.payer), // front-end uses payer's wallet
    token: args.p.token,
    domainName: EIP712_NAME,
    domainVersion: EIP712_VERSION,
    chainId: CHAIN_ID,
    from: args.p.payer,
    to: ERC3009_COLLECTOR_ADDR,
    value: args.p.maxAmount,
    validAfter: 0n,
    validBefore: BigInt(args.p.preApprovalExpiry),
    nonce
  });

  return await e.charge(
    asTuple(args.p),
    args.amount,
    ERC3009_COLLECTOR_ADDR,
    signature,
    args.feeBps,
    args.feeReceiver
  );
}

export async function flow_refund(args: {
  signer: ethers.Signer;     // operator signer
  p: PaymentInfo;
  amount: bigint;
  // For refunds, the operator supplies tokens (or uses refund collector that pulls from external liquidity).
  // With ERC3009PaymentCollector you can pass an empty signature if not pulling payer tokens.
}) {
  const e = escrow(args.signer);
  const emptySig = "0x";
  return await e.refund(asTuple(args.p), args.amount, ERC3009_COLLECTOR_ADDR, emptySig);
}