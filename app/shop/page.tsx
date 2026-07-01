"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/apiClient";
import ProtectedShell from "@/components/ProtectedShell";
import TopBar from "@/components/TopBar";
import Loading from "@/components/Loading";
import { BoxIcon } from "@/components/icons";

interface Product {
  id: string;
  title: string;
  description: string | null;
  price: number;
  unit: string;
  stock_quantity: number;
  business_name: string | null;
}

export default function Shop() {
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    apiClient.get("/api/products").then((res) => setProducts(res.data.result.products));
  }, []);

  return (
    <ProtectedShell requireAccountType="user">
    <div className="native-scroll flex h-full flex-col bg-paper">
      <TopBar title="Marktplatz" />

      <div className="flex flex-1 flex-col gap-3 px-4 py-4">
        <p className="text-xs leading-relaxed text-ink-900/50">
          Regionale Produkte von lokalen Anbietern — z. B. Honig aus deiner Region.
        </p>

        {!products && <Loading pageLoading />}

        {products?.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <BoxIcon size={32} className="text-ink-900/25" />
            <p className="text-sm text-ink-900/50">Aktuell keine Angebote verfügbar.</p>
          </div>
        )}

        {products?.map((p) => (
          <Link
            key={p.id}
            href={`/shop/${p.id}`}
            className="flex items-center gap-3 rounded-card border border-black/5 bg-white p-4"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-[#92701c]">
              <BoxIcon size={18} />
            </div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-ink-900">{p.title}</div>
              <div className="font-mono text-[11px] text-ink-900/50">
                {p.business_name} · {p.price.toFixed(2)} € / {p.unit === "kg" ? "kg" : "Stück"}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
    </ProtectedShell>
  );
}
