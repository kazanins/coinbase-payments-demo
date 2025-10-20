import { NextApiRequest, NextApiResponse } from "next";
import { publicClient, walletClient } from "@/server/viem";
import { USDC, REFUND_COLLECTOR } from "@/shared/constants";
import { parseGwei } from "viem";

const ERC20_ABI = [
  {
    name: "approve",
    stateMutability: "nonpayable",
    type: "function",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();

  try {
    const operator = walletClient.account!.address as `0x${string}`;

    // 1) Get a fresh pending nonce for the operator
    let nonce = await publicClient.getTransactionCount({
      address: operator,
      blockTag: "pending",
    });

    // 2) Suggest fees & add a small bump to avoid "underpriced replacement"
    //    If estimateFeesPerGas isn't supported by your RPC, you can fall back to getGasPrice.
    let maxFeePerGas: bigint | undefined;
    let maxPriorityFeePerGas: bigint | undefined;
    try {
      const fees = await publicClient.estimateFeesPerGas();
      // add tiny bump on top of suggested fees
      maxPriorityFeePerGas = fees.maxPriorityFeePerGas
        ? fees.maxPriorityFeePerGas + parseGwei("0.2")
        : parseGwei("0.2");
      maxFeePerGas = fees.maxFeePerGas
        ? fees.maxFeePerGas + parseGwei("0.4")
        : undefined;
    } catch {
      const gp = await publicClient.getGasPrice();
      maxPriorityFeePerGas = gp + parseGwei("0.2");
      maxFeePerGas = gp + parseGwei("0.4");
    }

    // helper to send approve with explicit nonce/fees
    const sendApprove = async (amount: bigint, thisNonce: number) => {
      const hash = await walletClient.writeContract({
        address: USDC,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [REFUND_COLLECTOR, amount],
        // force EIP-1559 params so replacements always bump
        maxFeePerGas,
        maxPriorityFeePerGas,
        nonce: thisNonce,
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      return { hash, status: receipt.status };
    };

    // 3) Approve 0 (reset) with nonce N
    const step0 = await sendApprove(0n, nonce);

    // 4) Approve MAX with nonce N+1
    nonce += 1;
    // Using the max uint256 (same as unlimited)
    const MAX = 2n ** 256n - 1n;
    const step1 = await sendApprove(MAX, nonce);

    return res.status(200).json({
      operator,
      refundCollector: REFUND_COLLECTOR,
      steps: [
        { amount: "0", ...step0 },
        { amount: MAX.toString(), ...step1 },
      ],
    });
  } catch (e: any) {
    return res.status(400).json({ error: e?.message || String(e) });
  }
}