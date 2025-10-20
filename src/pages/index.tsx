// src/pages/index.tsx
import {
  useAccount,
  useWalletClient,
  useChainId,
  useSwitchChain,
  useBalance,
} from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Address } from "viem";
import { reclaimByOrderId } from "@/lib/reclaim";
import { SKUS, USDC } from "@/shared/constants";

/* ---------- RainbowKit chip with ETH + USDC ---------- */
function ConnectWithUsdc() {
  return (
    <ConnectButton.Custom>
      {({
        account,
        chain,
        mounted,
        openConnectModal,
        openAccountModal,
        authenticationStatus,
      }) => {
        const ready = mounted && authenticationStatus !== "loading";
        const connected =
          ready && account && chain && authenticationStatus !== "unauthenticated";

        const { data: nativeBal } = useBalance({
          address: (account?.address || "0x") as `0x${string}`,
          chainId: baseSepolia.id,
          watch: true,
          enabled: !!connected,
        });

        const { data: usdcBal, isLoading: usdcLoading } = useBalance({
          address: (account?.address || "0x") as `0x${string}`,
          token: USDC,
          chainId: baseSepolia.id,
          watch: true,
          enabled: !!connected,
        });

        if (!connected) {
          return (
            <button onClick={openConnectModal} style={styles.btnPrimary}>
              Connect Wallet
            </button>
          );
        }
        return (
          <button onClick={openAccountModal} style={styles.walletChip}>
            <span style={{ opacity: 0.8, marginRight: 6 }}>
              {nativeBal ? `${Number(nativeBal.formatted).toFixed(3)} ETH` : "— ETH"}
            </span>
            <span style={{ opacity: 0.4, margin: "0 6px" }}>•</span>
            <span style={{ fontWeight: 600 }}>
              {usdcLoading
                ? "… USDC"
                : `${Number(usdcBal?.formatted || "0").toLocaleString()} USDC`}
            </span>
            <span style={{ opacity: 0.4, margin: "0 6px" }}>•</span>
            <span>{account?.displayName}</span>
          </button>
        );
      }}
    </ConnectButton.Custom>
  );
}
/* ---------------------------------------------------- */

type CreatedOrder = {
  order: {
    orderId: string;
    sku: keyof typeof SKUS;
    payer: Address;
    amount: string;
    expiresAt: number;
    authExpiresAt?: number;
    salt: string;
  };
  domain: Record<string, any>;
  types: Record<string, any>;
  typesName: string;
  primaryType: string;
  messageTemplate: {
    from: string;
    to: string;
    value: string;
    validAfter: string;
    validBefore: string;
    nonce: string;
  };
};

type BalancesResponse = {
  operator: {
    address: string;
    balances: { ethWei: string; usdcUnits: string; usdcDecimals: number };
  };
  tokenStore: {
    address: string;
    balances: { ethWei: string; usdcUnits: string; usdcDecimals: number };
  };
  merchant: {
    address: string;
    balances: { ethWei: string; usdcUnits: string; usdcDecimals: number };
  };
};

function formatEth(wei: string) {
  const n = Number(wei) / 1e18;
  return isFinite(n) ? n.toFixed(6) : "0";
}
function formatUsdc(units: string, decimals: number) {
  const n = Number(units) / 10 ** decimals;
  return isFinite(n) ? n.toFixed(6) : "0";
}

/** Track per-order completion so buttons disable after success (and survive reloads) */
type OrderActionState = { refunded?: boolean; captured?: boolean; reclaimed?: boolean };

export default function Home() {
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();

  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();

  const [selected, setSelected] = useState<keyof typeof SKUS>("A");
  const [log, setLog] = useState<string[]>([]);
  const [lastOrder, setLastOrder] = useState<CreatedOrder["order"] | null>(null);

  const [balances, setBalances] = useState<BalancesResponse | null>(null);

  // Persisted per-order status + a pending flag to avoid double clicks
  const [orderState, setOrderState] = useState<Record<string, OrderActionState>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = sessionStorage.getItem("orderState");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [pending, setPending] = useState<null | "charge" | "authorize" | "capture" | "refund" | "reclaim">(null);

  const saveOrderState = useCallback(
    (updater: (prev: Record<string, OrderActionState>) => Record<string, OrderActionState>) => {
      setOrderState(prev => {
        const next = updater(prev);
        try { sessionStorage.setItem("orderState", JSON.stringify(next)); } catch {}
        return next;
      });
    },
    []
  );
  const markDone = useCallback((orderId: string, key: keyof OrderActionState) => {
    saveOrderState(prev => ({ ...prev, [orderId]: { ...(prev[orderId] || {}), [key]: true } }));
  }, [saveOrderState]);

  const pushLog = useCallback((m: string) => {
    setLog((s) => [m, ...s]);
    console.log(m);
  }, []);

  // reclaim window ticker
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 5000);
    return () => clearInterval(t);
  }, []);
  const isReclaimOpen = useMemo(
    () => (lastOrder?.authExpiresAt ? now > lastOrder.authExpiresAt : false),
    [now, lastOrder]
  );

  async function ensureBaseSepolia() {
    if (chainId !== baseSepolia.id) {
      try {
        await switchChainAsync({ chainId: baseSepolia.id });
      } catch {
        alert("Please switch your wallet to Base Sepolia and try again.");
        throw new Error("wrong chain");
      }
    }
  }

  // cache-busted fetch of /api/token-store
  const refreshBalances = useCallback(async () => {
    try {
      const r = await fetch(`/api/token-store?t=${Date.now()}`, {
        headers: { "cache-control": "no-cache" },
      });
      const j = (await r.json()) as BalancesResponse;
      setBalances(j);
    } catch (e) {
      console.error(e);
    }
  }, []);

  // after a confirmed tx: refresh now, then again after ~0.6s and ~1.6s
  const afterActionRefresh = useCallback(async () => {
    await refreshBalances();
    setTimeout(refreshBalances, 600);
    setTimeout(refreshBalances, 1600);
  }, [refreshBalances]);

  // initial + on account/chain change
  useEffect(() => {
    refreshBalances();
  }, [address, chainId, refreshBalances]);

  // CREATE → SIGN → SUBMIT
  async function createAndPay() {
    if (!isConnected || !address || !walletClient) {
      alert("Connect your wallet first");
      return;
    }
    try {
      await ensureBaseSepolia();
    } catch {
      return;
    }

    setPending(selected === "B" || selected === "D" ? "authorize" : "charge");

    const res = await fetch("/api/create-order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku: selected, payer: address }),
    });
    if (!res.ok) {
      setPending(null);
      pushLog(`create-order failed: ${await res.text()}`);
      return;
    }
    const payload: CreatedOrder = await res.json();
    const { order, domain, types, primaryType, messageTemplate } = payload;
    setLastOrder(order);

    // reset per-order flags for this new order id
    saveOrderState(prev => ({ ...prev, [order.orderId]: {} }));

    const signature = await walletClient.signTypedData({
      domain,
      types,
      primaryType,
      message: {
        from: messageTemplate.from as Address,
        to: messageTemplate.to as Address,
        value: BigInt(messageTemplate.value),
        validAfter: 0,
        validBefore: Number(messageTemplate.validBefore),
        nonce: messageTemplate.nonce as `0x${string}`,
      },
      account: address,
    });
    pushLog(`Signed ERC-3009 for order ${order.orderId}`);

    const action: "charge" | "authorize" =
      selected === "B" || selected === "D" ? "authorize" : "charge";
    const submitUrl =
      action === "authorize" ? "/api/submit/authorize" : "/api/submit/charge";

    const submit = await fetch(submitUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order, erc3009Sig: signature }),
    });
    const data = await submit.json();
    setPending(null);

    if (!submit.ok) {
      pushLog(`${action.toUpperCase()} failed: ${JSON.stringify(data)}`);
      return;
    }
    pushLog(`${action.toUpperCase()} tx: ${data.hash}`);
    afterActionRefresh(); // ← update balances after success
  }

  async function onCapture() {
    if (!lastOrder || pending) return;
    setPending("capture");
    const r = await fetch("/api/submit/capture", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order: lastOrder }),
    });
    const data = await r.json();
    setPending(null);
    if (!r.ok) {
      pushLog(`CAPTURE failed: ${JSON.stringify(data)}`);
      return;
    }
    pushLog(`CAPTURE tx: ${data.hash}`);
    markDone(lastOrder.orderId, "captured");
    afterActionRefresh();
  }

  async function onRefund() {
    if (!lastOrder || pending) return;
    setPending("refund");
    const r = await fetch("/api/submit/refund", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ order: lastOrder }),
    });
    const data = await r.json();
    setPending(null);
    if (!r.ok) {
      pushLog(`REFUND failed: ${JSON.stringify(data)}`);
      return;
    }
    pushLog(`REFUND tx: ${data.hash}`);
    markDone(lastOrder.orderId, "refunded");
    afterActionRefresh(); // operator EOA USDC should drop
  }

  async function onReclaim() {
    if (!isConnected || !walletClient || !lastOrder || pending) {
      if (!lastOrder) alert("Create an Authorize first.");
      return;
    }
    try {
      await ensureBaseSepolia();
    } catch {
      return;
    }
    if (!isReclaimOpen) {
      alert("Authorization not expired yet. Try again after the authorization expiry time.");
      return;
    }
    setPending("reclaim");
    try {
      const { hash } = await reclaimByOrderId({
        walletClient,
        orderId: lastOrder.orderId,
      });
      pushLog(`RECLAIM tx: ${hash}`);
      markDone(lastOrder.orderId, "reclaimed");
      afterActionRefresh();
    } catch (e: any) {
      pushLog(`RECLAIM failed: ${e?.message || String(e)}`);
    } finally {
      setPending(null);
    }
  }

  // derive disable/label state for the three follow-up buttons
  const thisOrderState = lastOrder ? orderState[lastOrder.orderId] || {} : {};
  const captureDisabled =
    !lastOrder || selected !== "D" || !!thisOrderState.captured || pending === "capture";
  const refundDisabled =
    !lastOrder || selected !== "C" || !!thisOrderState.refunded || pending === "refund";
  const reclaimDisabled =
    !lastOrder || selected !== "B" || !isReclaimOpen || !!thisOrderState.reclaimed || pending === "reclaim";

  return (
    <main
      style={{
        maxWidth: 900,
        margin: "40px auto",
        padding: 16,
        fontFamily:
          "system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, Arial, sans-serif",
      }}
    >
      <h1 style={{ marginBottom: 4 }}>Coinbase Payments Protocol Demo</h1>
      <div style={{ opacity: 0.7, marginBottom: 12 }}>
        Base Sepolia • ERC-3009 collector • 4 scenarios
      </div>

      <div style={{ marginBottom: 16, display: "flex", gap: 12, alignItems: "center" }}>
        <ConnectWithUsdc />
      </div>

      {/* Balances panel */}
      {balances && (
        <section style={{ marginBottom: 16 }}>
          <strong>Balances</strong>
          <div style={styles.row}>
            <div style={styles.card}>
              <div style={styles.cardTitle}>Operator</div>
              <div style={styles.mono}>{balances.operator.address}</div>
              <div>ETH: <b>{formatEth(balances.operator.balances.ethWei)}</b></div>
              <div>USDC: <b>{formatUsdc(
                balances.operator.balances.usdcUnits,
                balances.operator.balances.usdcDecimals
              )}</b></div>
            </div>

            <div style={styles.card}>
              <div style={styles.cardTitle}>TokenStore</div>
              <div style={styles.mono}>{balances.tokenStore.address}</div>
              <div>ETH: <b>{formatEth(balances.tokenStore.balances.ethWei)}</b></div>
              <div>USDC: <b>{formatUsdc(
                balances.tokenStore.balances.usdcUnits,
                balances.tokenStore.balances.usdcDecimals
              )}</b></div>
            </div>

            <div style={styles.card}>
              <div style={styles.cardTitle}>Merchant</div>
              <div style={styles.mono}>{balances.merchant.address}</div>
              <div>ETH: <b>{formatEth(balances.merchant.balances.ethWei)}</b></div>
              <div>USDC: <b>{formatUsdc(
                balances.merchant.balances.usdcUnits,
                balances.merchant.balances.usdcDecimals
              )}</b></div>
            </div>
          </div>
        </section>
      )}

      <section>
        <strong>Products</strong>

        <div style={styles.productsRow}>
          {Object.entries(SKUS).map(([k, v]) => {
            const active = selected === (k as keyof typeof SKUS);
            return (
              <label
                key={k}
                style={{
                  ...styles.productCard,
                  ...(active ? styles.productCardActive : null),
                }}
              >
                <input
                  type="radio"
                  name="sku"
                  checked={active}
                  onChange={() => setSelected(k as keyof typeof SKUS)}
                  style={styles.hiddenRadio}
                />

                <div style={styles.productHeader}>
                  <span style={styles.productBadge}>{k}</span>
                  <span style={styles.price}>{v.label.split(" ")[0]} {v.label.split(" ")[1]}</span>
                </div>

                <div style={styles.scenario}>
                  {v.scenario.replaceAll("_", " ")}
                </div>
              </label>
            );
          })}
        </div>

        <button
          onClick={createAndPay}
          style={{ marginTop: 12, padding: "10px 16px" }}
          disabled={pending === "charge" || pending === "authorize"}
        >
          {pending === "charge" || pending === "authorize" ? "Submitting…" : "Pay with USDC"}
        </button>
      </section>

      <section style={{ marginTop: 24 }}>
        <strong>Follow-up actions</strong>
        <div style={{ display: "flex", gap: 12, marginTop: 8, flexWrap: "wrap" }}>
          <button
            onClick={onCapture}
            disabled={captureDisabled}
            title="For SKU D after Authorize"
          >
            {thisOrderState.captured ? "Captured" : pending === "capture" ? "Capturing…" : "Capture (0.04)"}
          </button>

          <button
            onClick={onRefund}
            disabled={refundDisabled}
            title="For SKU C after Charge"
          >
            {thisOrderState.refunded ? "Refunded" : pending === "refund" ? "Refunding…" : "Refund (0.03)"}
          </button>

          <button
            onClick={onReclaim}
            disabled={reclaimDisabled}
            title={
              !lastOrder
                ? "Create an Authorize first"
                : selected !== "B"
                ? "Select SKU B to demo reclaim"
                : !isReclaimOpen
                ? "Wait until authorization expiry"
                : ""
            }
          >
            {thisOrderState.reclaimed ? "Reclaimed" : pending === "reclaim" ? "Reclaiming…" : "Reclaim (0.02)"}
          </button>
        </div>

        {lastOrder && (
          <div style={{ marginTop: 8, fontSize: 14, opacity: 0.85, lineHeight: 1.6 }}>
            <div>Last Order: <code>{lastOrder.orderId}</code></div>
            {lastOrder.authExpiresAt && (
              <div>
                Authorization Expires: {new Date(lastOrder.authExpiresAt * 1000).toLocaleString()} — {isReclaimOpen ? "Expired" : "Active"}
              </div>
            )}
          </div>
        )}
      </section>

      <section style={{ marginTop: 24 }}>
        <strong>Log</strong>
        <pre
          style={{
            padding: 12,
            background: "#111",
            color: "#eaeaea",
            borderRadius: 8,
            overflowX: "auto",
            minHeight: 140,
          }}
        >
          {log.join("\n")}
        </pre>
      </section>
    </main>
  );
}

/* ---------------- styles ---------------- */
const styles: Record<string, React.CSSProperties> = {
  btnPrimary: {
    padding: "8px 14px",
    borderRadius: 12,
    background: "black",
    color: "white",
    fontWeight: 600,
  },
  walletChip: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    padding: "8px 12px",
    borderRadius: 14,
    background: "#f3f3f5",
    border: "1px solid #e6e6ea",
    fontSize: 14,
  },

  // single-row container for the three balance cards
  row: {
    display: "flex",
    gap: 12,
    overflowX: "auto",
    paddingBottom: 6,
    scrollbarWidth: "thin" as any,
  },
  card: {
    border: "1px solid #e6e6ea",
    borderRadius: 10,
    padding: 12,
    background: "#fafafa",
    minWidth: 200,
    flex: "0 0 29%",
  },
  cardTitle: { fontWeight: 600, marginBottom: 6 },
  mono: {
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: 10,
    opacity: 0.85,
    marginBottom: 6,
    wordBreak: "break-all",
  },

  // --- Product grid styles ---
  productsRow: {
    display: "flex",
    gap: 12,
    overflowX: "auto",
    padding: "10px 2px 4px",
    scrollbarWidth: "thin" as any,
  },

  productCard: {
    flex: "0 0 20%", // 4 cards per row on wide screens
    minWidth: 150,
    border: "1px solid #e6e6ea",
    background: "#fafafa",
    borderRadius: 14,
    padding: 14,
    cursor: "pointer",
    transition: "transform 120ms ease, box-shadow 120ms ease, border-color 120ms",
    boxShadow: "0 0 0 0 rgba(0,0,0,0)",
  },
  productCardActive: {
    borderColor: "#111",
    boxShadow: "0 4px 16px rgba(0,0,0,0.10)",
    transform: "translateY(-2px)",
  },
  hiddenRadio: {
    position: "absolute",
    opacity: 0,
    pointerEvents: "none",
  },
  productHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  productBadge: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 28,
    height: 28,
    borderRadius: 999,
    background: "#111",
    color: "white",
    fontWeight: 700,
    fontSize: 14,
    letterSpacing: 0.5,
  },
  price: {
    fontWeight: 800,
    fontSize: 18,
  },
  scenario: {
    marginTop: 6,
    fontSize: 13,
    color: "#666",
  },
  // --- Buttons ---
  btnBase: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: "10px 16px",
    borderRadius: 12,
    fontWeight: 700,
    fontSize: 14,
    border: "1px solid transparent",
    cursor: "pointer",
    transition: "transform 120ms ease, box-shadow 120ms ease, opacity 120ms",
    boxShadow: "0 6px 18px rgba(0,0,0,0.10)",
    userSelect: "none" as const,
  },
  btnDisabled: {
    opacity: 0.55,
    cursor: "not-allowed",
    boxShadow: "none",
  },
  btnPrimaryFancy: {
    background:
      "linear-gradient(135deg, rgba(26,26,255,1) 0%, rgba(99,102,241,1) 60%, rgba(147,197,253,1) 120%)",
    color: "white",
    borderColor: "rgba(0,0,0,0.05)",
  },
  btnSuccess: {
    background: "linear-gradient(135deg, #22c55e, #16a34a)",
    color: "white",
    borderColor: "rgba(0,0,0,0.05)",
  },
  btnWarning: {
    background: "linear-gradient(135deg, #f59e0b, #d97706)",
    color: "white",
    borderColor: "rgba(0,0,0,0.05)",
  },
  btnDanger: {
    background: "linear-gradient(135deg, #ef4444, #dc2626)",
    color: "white",
    borderColor: "rgba(0,0,0,0.05)",
  },
  btnNeutral: {
    background: "linear-gradient(135deg, #fafafa, #f0f0f3)",
    color: "#111",
    borderColor: "#e6e6ea",
  },
};