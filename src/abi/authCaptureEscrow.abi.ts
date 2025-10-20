// src/abi/authCaptureEscrow.abi.ts
export const AUTH_CAPTURE_ESCROW_ABI = [
  {
    "type": "function",
    "name": "authorize",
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
      { "name": "amount",         "type": "uint256" },
      { "name": "tokenCollector", "type": "address" },
      { "name": "collectorData",  "type": "bytes" }
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "charge",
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
      { "name": "amount",         "type": "uint256" },
      { "name": "tokenCollector", "type": "address" },
      { "name": "collectorData",  "type": "bytes" },
      { "name": "feeBps",         "type": "uint16" },
      { "name": "feeReceiver",    "type": "address" }
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "capture",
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
      { "name": "amount",      "type": "uint256" },
      { "name": "feeBps",      "type": "uint16" },
      { "name": "feeReceiver", "type": "address" }
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "refund",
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
      { "name": "amount",         "type": "uint256" },
      { "name": "tokenCollector", "type": "address" },
      { "name": "collectorData",  "type": "bytes" }
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "reclaim",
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
      }
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "void",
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
      }
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "getHash",
    "stateMutability": "view",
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
      }
    ],
    "outputs": [{ "name": "", "type": "bytes32" }]
  },
  {
    "type": "function",
    "name": "getTokenStore",
    "stateMutability": "view",
    "inputs": [{ "name": "operator", "type": "address" }],
    "outputs": [{ "name": "", "type": "address" }]
  }
] as const;