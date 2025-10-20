import type { NextApiRequest, NextApiResponse } from "next";
import { getPaymentInfo } from "@/server/db";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") return res.status(405).end();

  const orderId = (req.query.orderId as string) || "";
  if (!orderId) return res.status(400).json({ error: "Missing orderId" });

  const paymentInfo = getPaymentInfo(orderId);
  if (!paymentInfo) return res.status(404).json({ error: "paymentInfo not found for this orderId" });

  // Return the exact tuple the payer will pass into escrow.reclaim(tuple)
  return res.status(200).json({ paymentInfo });
}