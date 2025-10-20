import type { WalletClient } from "wagmi";
import { ESCROW } from "@/shared/constants";
import { AUTH_CAPTURE_ESCROW_ABI } from "@/abi/authCaptureEscrow.abi";

// Must match escrow's tuple exactly
export type PaymentInfoTuple = [
  `0x${string}`, // operator
  `0x${string}`, // payer
  `0x${string}`, // receiver
  `0x${string}`, // token
  bigint,        // maxAmount (uint120)
  bigint,        // preApprovalExpiry (uint48)
  bigint,        // authorizationExpiry (uint48)
  bigint,        // refundExpiry (uint48)
  number,        // minFeeBps (uint16)
  number,        // maxFeeBps (uint16)
  `0x${string}`, // feeReceiver
  bigint         // salt (uint256)
];

// PAYER-side reclaim call; msg.sender must be payer
export async function reclaimWithPaymentInfo(opts: {
  walletClient: WalletClient;
  paymentInfo: PaymentInfoTuple;
}) {
  const { walletClient, paymentInfo } = opts;

  const hash = await walletClient.writeContract({
    address: ESCROW,
    abi: AUTH_CAPTURE_ESCROW_ABI,
    functionName: "reclaim",
    args: [paymentInfo],
  });

  return { hash };
}

// Fetch stored tuple by orderId then reclaim
export async function reclaimByOrderId(opts: {
  walletClient: WalletClient;
  orderId: string;
}) {
  const { walletClient, orderId } = opts;

  const r = await fetch(`/api/payment-info?orderId=${encodeURIComponent(orderId)}`);
  if (!r.ok) {
    const msg = await r.text();
    throw new Error(`Failed to load paymentInfo for order ${orderId}: ${msg}`);
  }

  const { paymentInfo } = (await r.json()) as { paymentInfo: PaymentInfoTuple };
  return reclaimWithPaymentInfo({ walletClient, paymentInfo });
}