// src/server/db.ts
// Dev-only in-memory store for PaymentInfo tuples keyed by orderId.
// Replace with a real DB when you’re ready.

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

const paymentInfoByOrderId = new Map<string, PaymentInfoTuple>();

export function savePaymentInfo(orderId: string, tuple: PaymentInfoTuple) {
  paymentInfoByOrderId.set(orderId, tuple);
}

export function getPaymentInfo(orderId: string): PaymentInfoTuple | undefined {
  return paymentInfoByOrderId.get(orderId);
}