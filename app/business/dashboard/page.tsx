"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import AuthGate from "@/components/AuthGate";
import Loading from "@/components/Loading";
import { BoxIcon, PlusIcon } from "@/components/icons";

interface Product {
  id: string;
  title: string;
  price: number;
  unit: string;
  stock_quantity: number;
  active: number;
}

export default function BusinessDashboard() {
  const accountData = useStore((s) => s.accountData);
  const [products, setProducts] = useState<Product[] | null>(null);

  function load() {
    apiClient.get("/api/products", { params: { mine: 1 } }).then((res) => setProducts(res.data.result.products));
  }

  useEffect(load, []);

  async function toggleActive(product: Product) {
    await apiClient.patch(`/api/products/${product.id}`, { active: !product.active });
    load();
  }

  return (
    <AuthGate requireAccountType="business">
    <div className="native-scroll flex h-full flex-col bg-paper">
      <header
        className="sticky top-0 z-10 flex items-center justify-between bg-navy-900 px-5 pb-5 text-cream-50"
        style={{ paddingTop: "calc(var(--safe-top) + 20px)" }}
      >
        <div>
          <div className="font-display text-xl font-bold">{String(accountData.business_name ?? "Unternehmen")}</div>
          <div className="mt-0.5 font-mono text-[11px] text-cream-50/60">Verkäufer-Übersicht</div>
        </div>
        <Link
          href="/business/products/new"
          className="flex items-center gap-1.5 rounded-pill bg-amber-500 px-3.5 py-2 text-[13px] font-semibold text-navy-950"
        >
          <PlusIcon size={15} /> Produkt
        </Link>
      </header>

      <div className="flex flex-1 flex-col gap-3 px-4 py-4">
        {!products && <Loading pageLoading />}

        {products?.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <BoxIcon size={32} className="text-ink-900/25" />
            <p className="text-sm text-ink-900/50">
              Noch keine Produkte. Lege dein erstes Angebot an.
            </p>
          </div>
        )}

        {products?.map((p) => (
          <div key={p.id} className="flex items-center gap-3 rounded-card border border-black/5 bg-white p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-[#92701c]">
              <BoxIcon size={18} />
            </div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-ink-900">{p.title}</div>
              <div className="font-mono text-[11px] text-ink-900/50">
                {p.price.toFixed(2)} € / {p.unit === "kg" ? "kg" : "Stück"} · Bestand: {p.stock_quantity} {p.unit}
              </div>
            </div>
            <button
              onClick={() => toggleActive(p)}
              className={`rounded-pill px-3 py-1.5 font-mono text-[10.5px] font-semibold ${
                p.active ? "bg-moss-600/15 text-moss-600" : "bg-black/10 text-ink-900/40"
              }`}
            >
              {p.active ? "Aktiv" : "Pausiert"}
            </button>
          </div>
        ))}
      </div>
    </div>
    </AuthGate>
  );
}
