# Coinbase Payments Protocol Demo

This is a simple demo implementation of the **Coinbase Payments Protocol** showing four flows:

- Charge  
- Charge + Refund  
- Authorize + Capture  
- Authorize + Reclaim  

It uses the **Base Sepolia test network** and **EIP-3009** for token transfers.

---

## 🧩 Overview

There are three wallets involved in the demo:

- **Operator** — submits transactions and pays gas (requires ETH).  
- **TokenStore** — escrow wallet that holds funds before they are captured.  
- **Merchant** — wallet that receives captured funds.

---

## ⚙️ Setup Instructions

### 1. Clone the repository
```bash
git clone https://github.com/kazanins/coinbase-payments-demo.git
cd coinbase-payments-demo
```

### 2. Install dependencies
```bash
pnpm install
# or
npm install
```

### 3. Create environment file
Create a `.env.local` file in the project root and fill it with your variables:

```bash
OPERATOR_PK=0x...                # Operator private key (Base Sepolia account with ETH)
RPC_URL=https://sepolia.base.org
NEXT_PUBLIC_CHAIN_ID=84532
```

Optional (depending on your setup):
```bash
NEXT_PUBLIC_USDC_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
NEXT_PUBLIC_ESCROW_ADDRESS=0xBdEA0D1bcC5966192B070Fdf62aB4EF5b4420cff
NEXT_PUBLIC_REFUND_COLLECTOR=0x934907bffd0901b6A21e398B9C53A4A38F02fa5d
```

---

### 4. Run the local development server
```bash
pnpm dev
# or
npm run dev
```

Visit: [http://localhost:3000](http://localhost:3000)

---

## 🧠 Notes

- Make sure your Operator wallet has both **ETH** (for gas) and **USDC** (for refunds).  
- You can view live ETH and USDC balances for Operator, TokenStore, and Merchant in the UI.  
- The app will automatically refresh balances after each onchain action.

---

## 📚 Flows Supported

| Flow | Description |
|------|--------------|
| Charge | Instant payment to Merchant |
| Charge + Refund | Refund initiated by Operator |
| Authorize + Capture | Two-step authorization flow |
| Authorize + Reclaim | Authorization expires and funds reclaimed |

---

## 🧾 License
MIT License