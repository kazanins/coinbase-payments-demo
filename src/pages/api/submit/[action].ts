// src/pages/api/submit/[action].ts

import type { NextApiRequest, NextApiResponse } from "next";
import { z } from "zod";

import { publicClient, walletClient } from "@/server/viem";
import {
  ESCROW,
  USDC,
  MERCHANT_PAYOUT,
  REFUND_COLLECTOR,
} from "@/shared/constants";
import { AUTH_CAPTURE_ESCROW_ABI } from "@/abi/authCaptureEscrow.abi";
import {
  savePaymentInfo,
  getPaymentInfo,
  type PaymentInfoTuple,
} from "@/server/db";

const Body = z.object({
  order: z.object({
    orderId: z.string(),
    sku: z.string(),
    payer: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
    amount: z.union([z.string(), z.number()]).transform((v) => BigInt(v)),
    expiresAt: z.number(),
    salt: z.string().or(z.number()).transform((v) => BigInt(v)),
  }),
  erc3009Sig: z.string().optional(),
});

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") return res.status(405).end();

  const { order, erc3009Sig } = Body.parse(req.body);
  const action = String(req.query.action || "").toLowerCase();
  const operator = walletClient.account!.address as `0x${string}`;

  try {
    ////////////////////////////////////////////////////////////
    // 1️⃣ CHARGE
    ////////////////////////////////////////////////////////////
    if (action === "charge") {
      if (!erc3009Sig)
        return res.status(400).json({ error: "Missing erc3009Sig for charge" });

      const paymentInfo: PaymentInfoTuple = [
        operator,
        order.payer as `0x${string}`,
        MERCHANT_PAYOUT as `0x${string}`,
        USDC as `0x${string}`,
        order.amount,
        BigInt(order.expiresAt), // preApprovalExpiry
        BigInt(order.expiresAt + 1800), // authorizationExpiry
        BigInt(order.expiresAt + 3600), // refundExpiry
        0,
        0,
        "0x0000000000000000000000000000000000000000",
        order.salt, // reuse original salt
      ];

      savePaymentInfo(order.orderId, paymentInfo);

      const hash = await walletClient.writeContract({
        address: ESCROW,
        abi: AUTH_CAPTURE_ESCROW_ABI,
        functionName: "charge",
        args: [
          paymentInfo,
          order.amount,
          process.env.NEXT_PUBLIC_ERC3009_COLLECTOR as `0x${string}`,
          erc3009Sig,
          0,
          "0x0000000000000000000000000000000000000000",
        ],
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      return res.status(200).json({ hash, status: receipt.status, stored: true });
    }

    ////////////////////////////////////////////////////////////
    // 2️⃣ CAPTURE
    ////////////////////////////////////////////////////////////
    if (action === "capture") {
      const paymentInfo = getPaymentInfo(order.orderId);
      if (!paymentInfo)
        return res
          .status(404)
          .json({ error: "paymentInfo not found for this orderId" });

      const hash = await walletClient.writeContract({
        address: ESCROW,
        abi: AUTH_CAPTURE_ESCROW_ABI,
        functionName: "capture",
        args: [
          paymentInfo,
          order.amount,
          0,
          "0x0000000000000000000000000000000000000000",
        ],
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      return res.status(200).json({ hash, status: receipt.status });
    }

    ////////////////////////////////////////////////////////////
    // 3️⃣ REFUND
    ////////////////////////////////////////////////////////////
    if (action === "refund") {
      const paymentInfo = getPaymentInfo(order.orderId);
      if (!paymentInfo)
        return res
          .status(404)
          .json({ error: "paymentInfo not found for this orderId" });

      const hash = await walletClient.writeContract({
        address: ESCROW,
        abi: AUTH_CAPTURE_ESCROW_ABI,
        functionName: "refund",
        args: [
          paymentInfo,
          order.amount,
          REFUND_COLLECTOR, // <- from .env.local
          "0x", // no signature needed
        ],
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      return res.status(200).json({ hash, status: receipt.status });
    }

    ////////////////////////////////////////////////////////////
    // 4️⃣ UNKNOWN
    ////////////////////////////////////////////////////////////
    return res
      .status(400)
      .json({ error: `Unknown action '${action}'. Use charge | capture | refund.` });
  } catch (e: any) {
    return res.status(400).json({ error: e?.message || String(e) });
  }
}