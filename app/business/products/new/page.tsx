"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import AuthGate from "@/components/AuthGate";

export default function NewProduct() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState<"piece" | "kg">("piece");
  const [stock, setStock] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    const priceNum = Number(price);
    const stockNum = Number(stock);
    if (!title.trim() || !priceNum || !stockNum) {
      setError("Bitte fülle Titel, Preis und Bestand aus.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await apiClient.post("/api/products", {
        title: title.trim(),
        description: description.trim() || undefined,
        price: priceNum,
        unit,
        stockQuantity: stockNum,
      });
      router.replace("/business/dashboard");
    } catch {
      setError("Speichern fehlgeschlagen.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthGate requireAccountType="business">
    <div className="native-scroll flex h-full flex-col bg-paper">
      <header
        className="sticky top-0 z-10 bg-navy-900 px-5 pb-5 text-cream-50"
        style={{ paddingTop: "calc(var(--safe-top) + 20px)" }}
      >
        <h2 className="font-display text-xl font-bold">Neues Produkt</h2>
      </header>

      <div className="flex flex-1 flex-col gap-4 px-5 py-5">
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-ink-900">Titel</label>
          <input
            className="w-full rounded-2xl border border-black/10 bg-white px-3.5 py-3 text-base outline-none focus:border-amber-500"
            placeholder="z. B. Regionaler Blütenhonig"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-ink-900">Beschreibung</label>
          <textarea
            className="w-full rounded-2xl border border-black/10 bg-white px-3.5 py-3 text-base outline-none focus:border-amber-500"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="mb-1.5 block text-sm font-semibold text-ink-900">Preis (€)</label>
            <input
              type="number"
              step="0.01"
              className="w-full rounded-2xl border border-black/10 bg-white px-3.5 py-3 text-base outline-none focus:border-amber-500"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
          <div className="flex-1">
            <label className="mb-1.5 block text-sm font-semibold text-ink-900">Einheit</label>
            <div className="flex gap-1.5 rounded-pill bg-black/5 p-1.5">
              {(["piece", "kg"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`flex-1 rounded-[calc(var(--radius-pill)-3px)] py-2 text-[13px] font-semibold ${
                    unit === u ? "bg-amber-500 text-navy-950" : "text-ink-900/55"
                  }`}
                >
                  {u === "piece" ? "Stück" : "kg"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-ink-900">
            Bestand ({unit === "piece" ? "Anzahl" : "kg"})
          </label>
          <input
            type="number"
            step={unit === "piece" ? "1" : "0.1"}
            className="w-full rounded-2xl border border-black/10 bg-white px-3.5 py-3 text-base outline-none focus:border-amber-500"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
          />
        </div>

        {error && <p className="text-sm font-medium text-clay-600">{error}</p>}

        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="mt-2 rounded-pill bg-amber-500 py-4 text-[15px] font-semibold text-navy-950 disabled:opacity-60"
        >
          {submitting ? "Wird gespeichert…" : "Produkt veröffentlichen"}
        </button>
      </div>
    </div>
    </AuthGate>
  );
}
