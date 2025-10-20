import { NextApiRequest, NextApiResponse } from "next";
import { publicClient, walletClient } from "@/server/viem";
import { AUTH_CAPTURE_ESCROW_ABI } from "@/abi/authCaptureEscrow.abi";
import { ESCROW, USDC, MERCHANT_PAYOUT } from "@/shared/constants";

// Minimal ERC-20 ABI
const ERC20_ABI = [
  {
    name: "balanceOf",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    name: "decimals",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
] as const;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const operator = walletClient.account!.address as `0x${string}`;

    // 1) Locate TokenStore for this operator
    const tokenStore = (await publicClient.readContract({
      address: ESCROW,
      abi: AUTH_CAPTURE_ESCROW_ABI,
      functionName: "getTokenStore",
      args: [operator],
    })) as `0x${string}`;

    // 2) Decimals (USDC)
    const usdcDecimals = (await publicClient.readContract({
      address: USDC,
      abi: ERC20_ABI,
      functionName: "decimals",
    })) as number;

    // 3) Balances
    const [
      // TokenStore
      tsEth,
      tsUsdc,
      // Operator
      opEth,
      opUsdc,
      // Merchant
      mEth,
      mUsdc,
    ] = await Promise.all([
      publicClient.getBalance({ address: tokenStore }),
      publicClient.readContract({ address: USDC, abi: ERC20_ABI, functionName: "balanceOf", args: [tokenStore] }),
      publicClient.getBalance({ address: operator }),
      publicClient.readContract({ address: USDC, abi: ERC20_ABI, functionName: "balanceOf", args: [operator] }),
      publicClient.getBalance({ address: MERCHANT_PAYOUT }),
      publicClient.readContract({ address: USDC, abi: ERC20_ABI, functionName: "balanceOf", args: [MERCHANT_PAYOUT] }),
    ]);

    res.status(200).json({
      operator: {
        address: operator,
        balances: {
          ethWei: opEth.toString(),
          usdcUnits: opUsdc.toString(),
          usdcDecimals,
        },
      },
      tokenStore: {
        address: tokenStore,
        balances: {
          ethWei: tsEth.toString(),
          usdcUnits: tsUsdc.toString(),
          usdcDecimals,
        },
      },
      merchant: {
        address: MERCHANT_PAYOUT,
        balances: {
          ethWei: mEth.toString(),
          usdcUnits: mUsdc.toString(),
          usdcDecimals,
        },
      },
    });
  } catch (e: any) {
    console.error("token-store error:", e);
    res.status(500).json({ error: e?.message || String(e) });
  }
}