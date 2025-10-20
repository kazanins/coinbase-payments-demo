import { NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";
import { randomBytes } from "crypto";
import { createPublicClient, http } from "viem";
import { baseSepolia } from "viem/chains";

import {
  CHAIN_ID,
  USDC,
  ERC3009_COLLECTOR,
  SIG_WINDOW_SECS,
  SKUS,
  MERCHANT_PAYOUT,
} from "@/shared/constants";
import { AUTH_CAPTURE_ESCROW_ABI } from "@/abi/authCaptureEscrow.abi";
import { walletClient } from "@/server/viem";

const Body = z.object({
  sku: z.enum(["A", "B", "C", "D"]),
  payer: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
});

const publicClient = createPublicClient({
  chain: baseSepolia,
  transport: http(process.env.NEXT_PUBLIC_RPC_URL || process.env.RPC_URL),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();

  const { sku, payer } = Body.parse(req.body);
  const amount = SKUS[sku].amount; // bigint amount in USDC (6dp)

  // Read USDC EIP-712 domain name/version
  const [name, version] = await Promise.all([
    publicClient
      .readContract({
        address: USDC,
        abi: [{ name: "name", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "string", name: "" }] }],
        functionName: "name",
      })
      .catch(() => "USD Coin"),
    publicClient
      .readContract({
        address: USDC,
        abi: [{ name: "version", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "string", name: "" }] }],
        functionName: "version",
      })
      .catch(() => "2"),
  ]);

  const now = Math.floor(Date.now() / 1000);
  const preApprovalExpiry   = BigInt(now + SIG_WINDOW_SECS);
  const authorizationExpiry = BigInt(now + SIG_WINDOW_SECS + 1800);
  const refundExpiry        = BigInt(now + SIG_WINDOW_SECS + 3600);

  const operator = walletClient.account!.address as `0x${string}`;
  const zeroPayer = "0x0000000000000000000000000000000000000000" as const;
  const feeZero   = "0x0000000000000000000000000000000000000000" as const;

  // IMPORTANT: keep this salt and reuse on submit
  const salt = BigInt("0x" + randomBytes(32).toString("hex"));

  // Build PaymentInfo with payer ZEROED only for nonce calculation
  const paymentInfoForNonce = [
    operator,
    zeroPayer,
    MERCHANT_PAYOUT,
    USDC,
    amount,
    preApprovalExpiry,
    authorizationExpiry,
    refundExpiry,
    0,
    0,
    feeZero,
    salt,
  ] as const;

  // Nonce = escrow.getHash(paymentInfo with payer=0x0)
  const nonce: `0x${string}` = await publicClient.readContract({
    address: process.env.NEXT_PUBLIC_ESCROW as `0x${string}`,
    abi: AUTH_CAPTURE_ESCROW_ABI,
    functionName: "getHash",
    args: [paymentInfoForNonce],
  });

  const order = {
    orderId: crypto.randomUUID(),
    sku,
    payer: payer as `0x${string}`,
    amount: amount.toString(),     // strings over the wire
    expiresAt: Number(preApprovalExpiry),
    salt: salt.toString(),         // carry this through to submit
  };

  const domain = {
    name: String(name),
    version: String(version),
    chainId: CHAIN_ID,
    verifyingContract: USDC,
  };

  const types = {
    ReceiveWithAuthorization: [
      { name: "from",        type: "address" },
      { name: "to",          type: "address" },
      { name: "value",       type: "uint256" },
      { name: "validAfter",  type: "uint256" },
      { name: "validBefore", type: "uint256" },
      { name: "nonce",       type: "bytes32" },
    ],
  };

  // Provide a message template so the client signs exactly these values
  const messageTemplate = {
    from: order.payer,
    to: ERC3009_COLLECTOR,
    value: amount.toString(),
    validAfter: "0",
    validBefore: String(order.expiresAt),
    nonce,
  };

  return res.status(200).json({
    order,
    domain,
    types,
    typesName: "ReceiveWithAuthorization",
    primaryType: "ReceiveWithAuthorization",
    messageTemplate,
  });
}