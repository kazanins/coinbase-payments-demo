import { NextApiRequest, NextApiResponse } from "next";
import { publicClient, walletClient } from "@/server/viem";
import { USDC, REFUND_COLLECTOR } from "@/shared/constants";

const ERC20_ABI = [
  { name: "balanceOf", stateMutability: "view", type: "function",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "uint256" }] },
  { name: "allowance", stateMutability: "view", type: "function",
    inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }],
    outputs: [{ name: "", type: "uint256" }] },
  { name: "decimals", stateMutability: "view", type: "function",
    inputs: [], outputs: [{ name: "", type: "uint8" }] },
] as const;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const operator = walletClient.account!.address as `0x${string}`;
    const [bal, dec, alw] = await Promise.all([
      publicClient.readContract({ address: USDC, abi: ERC20_ABI, functionName: "balanceOf", args: [operator] }),
      publicClient.readContract({ address: USDC, abi: ERC20_ABI, functionName: "decimals" }),
      publicClient.readContract({ address: USDC, abi: ERC20_ABI, functionName: "allowance", args: [operator, REFUND_COLLECTOR] }),
    ]);
    res.status(200).json({
      operator,
      usdcBalance: bal.toString(),
      usdcDecimals: Number(dec),
      refundCollector: REFUND_COLLECTOR,
      allowance: alw.toString(),
    });
  } catch (e: any) {
    res.status(400).json({ error: e?.message || String(e) });
  }
}