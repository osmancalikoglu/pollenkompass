interface TokenCache {
  token: string;
  expiresAt: number;
}

declare global {
  var __pollenkompassPaymentToken: TokenCache | undefined;
}

async function getPaymentToken(): Promise<string> {
  const cached = globalThis.__pollenkompassPaymentToken;
  if (cached && Date.now() < cached.expiresAt) return cached.token;

  const otokenUrl = process.env.OTOKEN_URL;
  const clientId = process.env.CLIENT_ID;
  const clientSecret = process.env.CLIENT_SECRET;
  if (!otokenUrl || !clientId || !clientSecret) {
    throw new Error("Payment OAuth Konfiguration fehlt");
  }

  const res = await fetch(otokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
  });
  if (!res.ok) throw new Error(`Payment-Token fehlgeschlagen: ${res.status}`);

  const data = (await res.json()) as { access_token: string; expires_in: number };
  const cache: TokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + Math.max(30, data.expires_in - 30) * 1000,
  };
  globalThis.__pollenkompassPaymentToken = cache;
  return cache.token;
}

export interface StartTransactionInput {
  paymentId: string;
  userSub: string;
  amountEuros: number;
  productTitle: string;
}

export interface StartTransactionResult {
  transactionId: string;
  raw: unknown;
}

/** Mpay ödeme gateway'inde transaction başlatır. Amount kuruş cinsinden gönderilir (TL/EUR × 100). */
export async function startTransaction(input: StartTransactionInput): Promise<StartTransactionResult> {
  const paymentUri = process.env.PAYMENT_URI;
  const clientId = process.env.CLIENT_ID;
  const merchantCallback = process.env.MERCHANT_CALLBACK;
  if (!paymentUri || !clientId || !merchantCallback) {
    throw new Error("Payment Konfiguration fehlt (PAYMENT_URI/CLIENT_ID/MERCHANT_CALLBACK)");
  }

  const token = await getPaymentToken();
  const body = {
    version: 1,
    idempotencyId: crypto.randomUUID(),
    userId: input.userSub,
    merchantId: clientId,
    merchantServiceUUID: clientId,
    merchantName: "Pollenkompass",
    merchantCallback,
    transactionTimeout: 15,
    tenantId: "3",
    amount: Math.round(input.amountEuros * 100),
    currency: "EUR",
    paymentContent: [[{ key: "Produkt", value: input.productTitle }]],
  };

  const res = await fetch(paymentUri, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Transaktion fehlgeschlagen: ${res.status}`);

  const data = (await res.json()) as { transactionId?: string; data?: string };
  const transactionId = data.transactionId ?? data.data;
  if (!transactionId) throw new Error("Provider hat keine transactionId zurückgegeben");

  return { transactionId, raw: data };
}

export interface CancelOrRefundInput {
  transactionId: string;
  reason?: string;
}

async function postToProvider(url: string | undefined, body: Record<string, unknown>) {
  if (!url) throw new Error("Provider-URL fehlt");
  const token = await getPaymentToken();
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Provider-Aufruf fehlgeschlagen: ${res.status}`);
  return res.json();
}

export async function cancelTransaction(input: CancelOrRefundInput) {
  return postToProvider(process.env.CANCEL_URL, {
    transactionId: input.transactionId,
    cancelCallback: process.env.CANCEL_CALLBACK,
  });
}

export async function refundTransaction(input: CancelOrRefundInput) {
  return postToProvider(process.env.REFUND_URL, {
    transactionId: input.transactionId,
    reason: input.reason ?? "Kundenanfrage",
    refundCallback: process.env.REFUND_CALLBACK,
  });
}
