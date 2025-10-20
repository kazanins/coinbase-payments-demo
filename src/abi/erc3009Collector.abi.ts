// src/abi/erc3009Collector.abi.ts
export const ERC3009_COLLECTOR_ABI = [
  {
    "type": "function",
    "name": "collectTokens",
    "stateMutability": "nonpayable",
    "inputs": [
      {
        "name": "paymentInfo",
        "type": "tuple",
        "components": [
          { "name": "operator",              "type": "address" },
          { "name": "payer",                 "type": "address" },
          { "name": "receiver",              "type": "address" },
          { "name": "token",                 "type": "address" },
          { "name": "maxAmount",             "type": "uint120" },
          { "name": "preApprovalExpiry",     "type": "uint48" },
          { "name": "authorizationExpiry",   "type": "uint48" },
          { "name": "refundExpiry",          "type": "uint48" },
          { "name": "minFeeBps",             "type": "uint16" },
          { "name": "maxFeeBps",             "type": "uint16" },
          { "name": "feeReceiver",           "type": "address" },
          { "name": "salt",                  "type": "uint256" }
        ]
      },
      { "name": "tokenStore",   "type": "address" },
      { "name": "amount",       "type": "uint256" },
      { "name": "collectorData","type": "bytes" }   // EIP-3009 signature blob
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "collectorType",
    "stateMutability": "view",
    "inputs": [],
    "outputs": [{ "name": "", "type": "uint8" }]
  },
  {
    "type": "function",
    "name": "authCaptureEscrow",
    "stateMutability": "view",
    "inputs": [],
    "outputs": [{ "name": "", "type": "address" }]
  }
] as const;