"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import ProtectedShell from "./ProtectedShell";
import TopBar from "./TopBar";
import Loading from "./Loading";
import { BoxIcon, CheckIcon, WarnIcon } from "./icons";

interface Product {
  id: string;
  title: string;
  description: string | null;
  price: number;
  unit: string;
  stock_quantity: number;
  business_name: string | null;
}

type PurchaseState = "idle" | "starting" | "waiting" | "finished" | "error" | "timeout";

export default function ProductDetailClient({ productId }: { productId: string }) {
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [purchase, setPurchase] = useState<PurchaseState>("idle");
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const attemptsRef = useRef(0);

  useEffect(() => {
    apiClient.get(`/api/products/${productId}`).then((res) => setProduct(res.data.result.product));
  }, [productId]);

  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  function startPolling(id: string) {
    attemptsRef.current = 0;
    pollRef.current = setInterval(async () => {
      attemptsRef.current += 1;
      try {
        const res = await apiClient.get("/api/payments/status", { params: { paymentId: id } });
        const status = res.data.data as string;
        if (status === "finished") {
          setPurchase("finished");
          clearInterval(pollRef.current!);
        } else if (status === "error") {
          setPurchase("error");
          clearInterval(pollRef.current!);
        }
      } catch {
        // geçici ağ hatası — polling devam eder
      }
      if (attemptsRef.current >= 40) {
        setPurchase("timeout");
        clearInterval(pollRef.current!);
      }
    }, 3000);
  }

  async function handleBuy() {
    if (!product) return;
    setPurchase("starting");
    setMessage(null);
    try {
      const res = await apiClient.post("/api/payments", { productId: product.id, quantity });
      if (!res.data.success) {
        setPurchase("error");
        setMessage(res.data.message);
        return;
      }
      setPaymentId(res.data.data);
      setPurchase("waiting");
      startPolling(res.data.data);
    } catch (err) {
      setPurchase("error");
      setMessage(err instanceof Error ? err.message : "Zahlung konnte nicht gestartet werden.");
    }
  }

  async function devSimulate(status: "finished" | "error") {
    if (!paymentId) return;
    await apiClient.post("/api/payments/dev-simulate", { paymentId, status });
  }

  const total = product ? (product.price * quantity).toFixed(2) : "0.00";

  return (
    <ProtectedShell requireAccountType="user">
      {!product ? (
        <Loading pageLoading />
      ) : (
    <div className="native-scroll flex h-full flex-col bg-paper">
      <TopBar title={product.title} />

      <div className="flex flex-1 flex-col gap-4 px-4 py-4">
        <div className="flex items-center gap-3 rounded-card border border-black/5 bg-white p-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-[#92701c]">
            <BoxIcon size={22} />
          </div>
          <div>
            <div className="text-sm font-semibold text-ink-900">{product.title}</div>
            <div className="font-mono text-[11px] text-ink-900/50">{product.business_name}</div>
          </div>
        </div>

        {product.description && <p className="text-[13.5px] leading-relaxed text-ink-900/70">{product.description}</p>}

        <div className="flex items-center justify-between rounded-card border border-black/5 bg-white p-4">
          <div>
            <div className="text-xs text-ink-900/50">Preis</div>
            <div className="font-mono text-lg font-semibold text-ink-900">{product.price.toFixed(2)} €</div>
            <div className="text-xs text-ink-900/40">pro {product.unit === "kg" ? "kg" : "Stück"}</div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setQuantity((q) => Math.max(product.unit === "kg" ? 0.5 : 1, q - (product.unit === "kg" ? 0.5 : 1)))}
              className="h-9 w-9 rounded-full bg-black/5 text-lg text-ink-900"
            >
              –
            </button>
            <span className="w-12 text-center font-mono text-sm">
              {quantity} {product.unit === "kg" ? "kg" : "Stk."}
            </span>
            <button
              onClick={() => setQuantity((q) => Math.min(product.stock_quantity, q + (product.unit === "kg" ? 0.5 : 1)))}
              className="h-9 w-9 rounded-full bg-black/5 text-lg text-ink-900"
            >
              +
            </button>
          </div>
        </div>

        {purchase === "finished" ? (
          <div className="flex flex-col items-center gap-2 rounded-card bg-moss-600/10 p-6 text-center">
            <CheckIcon size={28} className="text-moss-600" />
            <div className="font-semibold text-ink-900">Kauf abgeschlossen</div>
            <p className="text-xs text-ink-900/55">
              Du erhältst eine Bestätigung im Chat der Super-App.
            </p>
            <button onClick={() => router.replace("/shop")} className="mt-2 text-sm font-semibold text-navy-900 underline">
              Zurück zum Marktplatz
            </button>
          </div>
        ) : purchase === "error" || purchase === "timeout" ? (
          <div className="flex items-start gap-2.5 rounded-card bg-clay-600/10 p-4">
            <WarnIcon size={18} className="mt-0.5 text-clay-600" />
            <p className="text-[13px] text-ink-900">
              {purchase === "timeout" ? "Zeitüberschreitung bei der Zahlung." : message ?? "Zahlung fehlgeschlagen."}
            </p>
          </div>
        ) : (
          <button
            onClick={handleBuy}
            disabled={purchase === "starting" || purchase === "waiting"}
            className="rounded-pill bg-amber-500 py-4 text-[15px] font-semibold text-navy-950 disabled:opacity-60"
          >
            {purchase === "waiting" ? "Zahlung wird bestätigt…" : `Für ${total} € kaufen`}
          </button>
        )}

        {purchase === "waiting" && process.env.NODE_ENV !== "production" && (
          <div className="rounded-2xl border border-dashed border-black/15 p-3 text-center">
            <p className="mb-2 font-mono text-[10.5px] uppercase tracking-wide text-ink-900/40">
              Dev-Only — Provider-Webhook simulieren
            </p>
            <div className="flex justify-center gap-2">
              <button onClick={() => devSimulate("finished")} className="rounded-pill bg-moss-600 px-3.5 py-1.5 text-xs font-semibold text-white">
                Als bezahlt markieren
              </button>
              <button onClick={() => devSimulate("error")} className="rounded-pill bg-clay-600 px-3.5 py-1.5 text-xs font-semibold text-white">
                Fehler simulieren
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
      )}
    </ProtectedShell>
  );
}
