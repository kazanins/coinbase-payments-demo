import type { NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";

import { publicClient, walletClient } from "@/server/viem";
import { ESCROW, USDC, MERCHANT_PAYOUT } from "@/shared/constants";
import { AUTH_CAPTURE_ESCROW_ABI } from "@/abi/authCaptureEscrow.abi";
import { savePaymentInfo, type PaymentInfoTuple } from "@/server/db";

const Body = z.object({
  order: z.object({
    orderId: z.string(),
    sku: z.string(),
    payer: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
    amount: z.union([z.string(), z.number()]).transform((v) => BigInt(v)),
    expiresAt: z.number(),
    salt: z.string().or(z.number()).transform((v) => BigInt(v)),
  }),
  erc3009Sig: z.string(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();

  try {
    const { order, erc3009Sig } = Body.parse(req.body);

    const operator = walletClient.account!.address as `0x${string}`;

    const paymentInfo: PaymentInfoTuple = [
      operator,
      order.payer as `0x${string}`,
      MERCHANT_PAYOUT as `0x${string}`,
      USDC as `0x${string}`,
      order.amount,
      BigInt(order.expiresAt),           // preApprovalExpiry
      BigInt(order.expiresAt + 1800),    // authorizationExpiry
      BigInt(order.expiresAt + 3600),    // refundExpiry
      0,
      0,
      "0x0000000000000000000000000000000000000000",
      order.salt,                        // reuse salt from create-order
    ];

    // Save for later capture/refund/reclaim
    savePaymentInfo(order.orderId, paymentInfo);

    // authorize(paymentInfo, amount, tokenCollector, collectorData)
    const hash = await walletClient.writeContract({
      address: ESCROW,
      abi: AUTH_CAPTURE_ESCROW_ABI,
      functionName: "authorize",
      args: [
        paymentInfo,
        order.amount,
        process.env.NEXT_PUBLIC_ERC3009_COLLECTOR as `0x${string}`,
        erc3009Sig,
      ],
    });

    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    return res.status(200).json({ hash, status: receipt.status, stored: true });
  } catch (e: any) {
    return res.status(400).json({ error: e?.message || String(e) });
  }
}