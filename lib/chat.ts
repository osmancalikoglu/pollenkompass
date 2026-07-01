interface ChatTokenCache {
  token: string;
  expiresAt: number;
}

declare global {
  var __pollenkompassChatToken: ChatTokenCache | undefined;
}

function chatCredentials() {
  // Not: bu repoda chat'e özel ClientId/Secret env'i boşsa genel CLIENT_ID/SECRET'a düşülür.
  // Brief'te işaret edilen quirk budur — gerçek chat gateway'i ayrı bir tenant credential
  // çiftine sahipse CHAT_CLIENT_ID/CHAT_CLIENT_SECRET doldurulmalı.
  const clientId = process.env.CHAT_CLIENT_ID || process.env.CLIENT_ID;
  const clientSecret = process.env.CHAT_CLIENT_SECRET || process.env.CLIENT_SECRET;
  return { clientId, clientSecret };
}

async function getChatToken(): Promise<string> {
  const { clientId, clientSecret } = chatCredentials();
  const tokenUrl = process.env.OTOKEN_URL;
  if (!clientId || !clientSecret || !tokenUrl) {
    throw new Error("Chat-Konfiguration fehlt");
  }

  const cacheKey = `${clientId}_${clientSecret}`;
  const cached = globalThis.__pollenkompassChatToken;
  if (cached && Date.now() < cached.expiresAt) return cached.token;

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) throw new Error(`Chat-Token fehlgeschlagen: ${res.status}`);
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error("Chat-Token leer");

  const cache: ChatTokenCache = { token: data.access_token, expiresAt: Date.now() + 180 * 1000 };
  globalThis.__pollenkompassChatToken = cache;
  void cacheKey;
  return cache.token;
}

/** Düz metin mesajı gönderir — dosya eki (media) V1'de kullanılmıyor, gerektiğinde aynı kalıpla eklenebilir. */
export async function sendChatMessage(userId: string, title: string, text: string): Promise<boolean> {
  const chatUrlTemplate = process.env.CHAT_URL;
  const { clientId } = chatCredentials();
  if (!chatUrlTemplate || !clientId) return false;

  try {
    const token = await getChatToken();
    const url = `${chatUrlTemplate.replace("{USER_ID}", encodeURIComponent(userId))}/message`;
    const messageText = title ? `${title}\n\n${text}` : text;

    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceUuid: clientId,
        messageType: "processChatMessage",
        version: 3,
        messageContent: { messageText },
      }),
    });
    return res.ok;
  } catch (err) {
    console.error("Chat-Nachricht konnte nicht gesendet werden:", err);
    return false;
  }
}
