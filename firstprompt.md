Sen bir full stack developersin. Benim için aşağıdaki miniappi yazacaksın. Bir mobil superapp içinde çalışacak olan bir webapp yani bir miniapp olacak kesinlikle kullanıcıya mobil deneyimi sunacaksın.
 
Uygulamanın detayları kullanım amacı vs her şeyi ve renk tasarım detaylarını ./pollenkompass-brief.md dosyasında bulabilirsin. Design tokens için ./design-tokens.css unutma.
 
# Openid entegrasyonu
 
## Front entegrasyonu
Şimdi sıra login işinde. Biz projelerimizde OAUTH2 kullanıyoruz aşağıda sana neler yapacağınla ilgili adımları veriyorum
 
### Step 1 — Get Login URL (no code present)
 
When the user first lands on the page, there is **no** `?code=` parameter in the URL.
 
1. Make a `GET api/auth/oidc?redirect=<window.location.origin>` request.
2. The backend returns an OIDC provider login URL: `{ result: { url: "https://..." } }`
3. Redirect the user to the OIDC provider with `window.location.replace(response.result.url)`.
 
---
 
### Step 2 — Callback and Token Retrieval (code present)
 
After login, the OIDC provider redirects back to the app with `?code=<authorization_code>`.
 
1. Read the `code` parameter from the URL: `new URLSearchParams(window.location.search).get('code')`
2. Make a `GET api/auth/oidc/callback?code=<code>&redirect=<window.location.origin>` request.
3. The backend performs the token exchange and returns:
   ```json
   {
     "result": {
       "accessToken": "...",
     }
   }
   ```
4. Store the tokens:
   ```js
   axios.defaults.headers['Authorization'] = `Bearer ${accessToken}`
   localStorage.setItem('access-token', `Bearer ${access_token}`)
   ```
 
---
 
### Step 3 — Post-login Redirect
 
After receiving the tokens, redirect to `/home`.
 
---
 
## Technical Details
 
- Framework: **Next.js** (App Router)
- HTTP client: **axios**
- State management: **Zustand** (`useStore`)
  - `setAppData`: writes app information to the store
  - `setAccountData`: writes user information to the store
- Store user information with `sessionStorage.setItem('userInformation', JSON.stringify(response))`
- The entire flow runs inside a `useEffect(() => { ... }, [])` hook
- The page renders only `<Loading pageLoading />` until the flow is complete
 
---
 
## Example File Structure
 
```
app/
  oidc/
    page.tsx   ← the entire flow lives here, component name is Oidc
```
 
---
 
## Constraints
 
- Token exchange is **never done on the frontend** — only the `code` is sent to the backend.
- The `client_secret` is **never present** on the frontend.
- Use SSR guards (`typeof window !== 'undefined'`) for all `window` and `localStorage` usage.
 
 
## Backend Entegrasyonu
 
# OIDC Backend Entegrasyonu
 
Next.js 15 App Router projesi. Aşağıdaki backend dosyalarını uygula.
 
---
 
## .env
 
```env
OAUTH_URL=https://idp.cloud.kobil.com/auth/realms/forbestr/protocol/openid-connect/auth
OTOKEN_URL=https://idp.cloud.kobil.com/auth/realms/forbestr/protocol/openid-connect/token
CLIENT_ID=6d5362c6-80f5-4cc8-8e5f-4d38380d5414
CLIENT_SECRET=0231c7f0-2459-4da9-b889-28effa55f3d2
JWT_SECRET=gizli-secret
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=root
MYSQL_DATABASE=kobil_entry
```
 
---
 
## lib/db.ts
 
`mysql2/promise` pool, `User` interface ve `initDb()` fonksiyonu:
 
- Pool: `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` env'den okunur
- `User` interface kolonları: `id`, `sub`, `username`, `email`, `name`, `given_name`, `family_name`, `roles`
- `initDb()`: users tablosunu oluşturur (yoksa):
  ```sql
  CREATE TABLE IF NOT EXISTS users (
    id          INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
    sub         VARCHAR(255) NOT NULL UNIQUE,
    username    VARCHAR(255) NOT NULL,
    email       VARCHAR(255),
    name        VARCHAR(255),
    given_name  VARCHAR(255),
    family_name VARCHAR(255),
    roles       VARCHAR(500) NOT NULL DEFAULT '["ROLE_USER"]'
  )
  ```
 
---
 
## lib/auth.ts
 
HS256 JWT imzalayıcı:
 
- `signAccessToken(payload: Record<string, unknown>): string` — `process.env.JWT_SECRET` ile HMAC-SHA256 imzalar
- `signUser(user: User): User & { access_token: string }` — payload: `{ sub, id, roles, iat, exp: now + 12h }`
 
---
 
## app/api/auth/oidc/route.ts
 
**GET** — `export const runtime = "nodejs"`
 
1. `redirect_uri` query param al, yoksa 400 döndür
2. `OAUTH_URL` ve `CLIENT_ID` env'den al, yoksa 500 döndür
3. URLSearchParams oluştur: `client_id`, `redirect_uri`, `nonce: crypto.randomUUID()`, `scope: process.env.OAUTH_SCOPE ?? "openid"`, `response_type: "code"`, `response_mode: "query"`
4. `{ result: { url } }` döndür
 
---
 
## app/api/auth/oidc/callback/route.ts
 
**POST** — `export const runtime = "nodejs"`
 
1. Body: `{ code, redirect_uri }` — eksikse 400 döndür
2. `OTOKEN_URL`'e `application/x-www-form-urlencoded` POST:
   - `grant_type=authorization_code`, `code`, `redirect_uri`, `client_id`, `client_secret`
   - Başarısız olursa 502 döndür
3. Response'daki `access_token`'ı base64 decode et (JWT payload, orta kısım):
   - Çıkarılacak claim'ler: `sub`, `preferred_username` → `username`, `email`, `name`, `given_name`, `family_name`
4. `initDb()` — module-level `let initialized = false` flag ile sadece ilk istekte çalıştır
5. MySQL: `SELECT * FROM users WHERE sub = ? OR username = ? LIMIT 1`
   - **Varsa:** `UPDATE` ile `name`, `email`, `given_name`, `family_name` güncelle
   - **Yoksa:** `roles = '["ROLE_USER"]'` ile INSERT et, ardından SELECT ile kullanıcıyı çek
6. `signUser(user)` ile JWT üret
7. `{ result: { user } }` döndür
 
 
İşletme openid sonrası eğer bir işletme ise kesinlikle onboarding ekranında işletme olduğunu belirtmeli. İşletme ürün görseli vs gerekenlerle beraber ilanı açabilir. unutma kaç adet satacağı veya kilo bunu belirtmesi gerekiyor. kullanıcı satın alım sırasında da adet ve kilo bildirmesi ve senin işletmenin açtığı kayıttan stok düşmen gerekir.
Satın alma işlemi süper app fonksiyonları ile yapılacak ödeme işlemi tamamlandığında chat üzerinden de kullanıcıya satın alma işleminin tamamlandığına dair bilgi vermesi gerekir.
 
 
# Mpay entegrasyonu Payment System Integration Guide
 
Bu bölüm, mevcut ödeme sisteminin (MPayment) başka bir uygulamaya nasıl entegre edileceğini açıklar. Sistemin tamamını anlayıp kendi back-end'ine veya front-end'ine uyarlamak isteyen bir agent veya geliştirici için prompt olarak kullanılabilir.
 
---
 
## Genel Mimari
 
Sistem **OAuth2 tabanlı bir ödeme gateway**'i ile çalışmaktadır. Akış şu şekildedir:
 
```
[Client App]
     │
     ▼
[POST /payments]          ← Kullanıcı ödeme başlatır
     │
     ▼
[Kendi Back-end'in]
     │  1. OAuth2 token al  (OTOKEN_URL)
     │  2. Ödeme transaction'ı başlat  (PAYMENT_URI)
     │  3. DB'ye kaydet, UUID döndür
     │
     ▼
[Client App]
     │  paymentId (UUID) geldi
     │  Belirli aralıklarla status sorgula
     │
     ▼
[GET /status?paymentId=<uuid>]     ← Polling
 
         ↕  (asenkron, arka planda)
 
[Payment Provider]
     │  Ödeme tamamlandığında webhook atar
     ▼
[POST /payments/callback]          ← Provider'dan callback gelir
     │  Status güncellenir: "finished" / "error"
```
 
---
 
## Ortam Değişkenleri (Environment Variables)
 
Sistemi çalıştırabilmek için aşağıdaki değişkenlerin tanımlı olması gerekir:
 
| Değişken              | Açıklama                                                             |
|-----------------------|----------------------------------------------------------------------|
| `CLIENT_ID`           | OAuth2 client ID (ödeme provider'ından alınır)                       |
| `CLIENT_SECRET`       | OAuth2 client secret                                                 |
| `OTOKEN_URL`          | OAuth2 token endpoint URL'i                                          |
| `PAYMENT_URI`         | Ödeme transaction başlatma endpoint'i                                |
| `MERCHANT_CALLBACK`   | Ödeme sonucu için provider'ın çağıracağı sizin callback URL'niz      |
| `CANCEL_URL`          | İptal işlemi endpoint'i                                              |
| `CANCEL_CALLBACK`     | İptal sonucu için provider'ın çağıracağı sizin callback URL'niz      |
| `REFUND_URL`          | İade işlemi endpoint'i                                               |
| `REFUND_CALLBACK`     | İade sonucu için provider'ın çağıracağı sizin callback URL'niz       |
 
---
 
## Adım 1 — OAuth2 Token Alma
 
Her ödeme işleminden önce provider'dan Bearer token alınmalıdır.
 
**HTTP İsteği:**
```http
POST {OTOKEN_URL}
Content-Type: application/x-www-form-urlencoded
 
client_id=<CLIENT_ID>&client_secret=<CLIENT_SECRET>&grant_type=client_credentials
```
 
**Başarılı Yanıt:**
```json
{
  "access_token": "eyJhbGciOiJ...",
  "token_type": "Bearer",
  "expires_in": 3600
}
```
 
Token `access_token` alanından okunur ve sonraki isteklerde `Authorization: Bearer <token>` header'ı olarak kullanılır.
 
---
 
## Adım 2 — Ödeme Transaction'ı Başlatma
 
**Endpoint (kendi API'in):**
```http
POST /payments
Authorization: Bearer <kullanici_jwt_token>
Content-Type: application/json
```
 
**Request Body:**
```json
{
  "productId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "addressId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "discountedPrice": 99.90
}
```
 
| Alan             | Zorunlu | Açıklama                                          |
|------------------|---------|---------------------------------------------------|
| `productId`      | Evet    | Satın alınacak ürünün UUID'si                     |
| `addressId`      | Evet    | Kullanıcının fatura/kargo adresi UUID'si          |
| `discountedPrice`| Hayır   | İndirimli fiyat (yoksa ürünün orijinal fiyatı kullanılır) |
 
**Başarılı Yanıt:**
```json
{
  "success": true,
  "message": "Transaction id returned",
  "data": "a1b2c3d4-1234-5678-abcd-ef0123456789"
}
```
 
`data` alanındaki değer **paymentId** (UUID) dir. Bu değer status polling ve tüm sonraki işlemler için kullanılır.
 
**Arka planda neler oluyor:**
1. `CLIENT_ID` + `CLIENT_SECRET` ile OAuth2 token alınır
2. Provider'a transaction isteği atılır:
   ```json
   {
     "version": 1,
     "idempotencyId": "<random-uuid>",
     "userId": "<kullanici-sub>",
     "merchantId": "<CLIENT_ID>",
     "merchantServiceUUID": "<CLIENT_ID>",
     "merchantName": "Forbes Subscribe",
     "merchantCallback": "<MERCHANT_CALLBACK>",
     "transactionTimeout": 15,
     "tenantId": "3",
     "amount": 9990,
     "currency": "TRY",
     "paymentContent": [[{ "key": "Ürün Adı", "value": "99.90 TRY" }]]
   }
   ```
   > `amount` **kuruş** cinsindendir (fiyat × 100).
3. Provider'dan `transactionId` döner
4. `payment_histories` tablosuna kaydedilir, başlangıç `status = "waiting"` olarak set edilir
5. Kendi UUID'in (paymentId) client'a döndürülür
 
---
 
## Adım 3 — Payment Status Polling
 
Ödeme sonucu **asenkron callback** ile gelir. Client taraf bu süreçte belirli aralıklarla `status` endpoint'ini sorgulamalıdır.
 
**Endpoint:**
```http
GET /status?paymentId=<paymentId>
```
 
**Başarılı Yanıt:**
```json
{
  "success": true,
  "message": "Transaction status retrieved successfully",
  "data": "waiting"
}
```
 
### Olası Status Değerleri
 
| Status           | Anlamı                                                          |
|------------------|-----------------------------------------------------------------|
| `waiting`        | Ödeme başlatıldı, provider'dan henüz sonuç gelmedi             |
| `finished`       | Ödeme başarıyla tamamlandı                                      |
| `error`          | Ödeme başarısız oldu veya otomatik iptal uygulandı              |
| `refund waiting` | İade isteği gönderildi, provider'dan sonuç bekleniyor           |
| `refund finished`| İade başarıyla tamamlandı                                       |
| `refund error`   | İade işlemi başarısız oldu                                      |
 
### Polling Stratejisi (Önerilen)
 
```javascript
async function pollPaymentStatus(paymentId, maxAttempts = 40, intervalMs = 3000) {
  for (let i = 0; i < maxAttempts; i++) {
    const response = await fetch(`/status?paymentId=${paymentId}`);
    const { data: status } = await response.json();
 
    if (status === 'finished') {
      // Ödeme başarılı
      return { success: true, status };
    }
 
    if (status === 'error') {
      // Ödeme başarısız
      return { success: false, status };
    }
 
    // "waiting" ise bekle ve tekrar dene
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }
 
  // Timeout — maksimum deneme sayısına ulaşıldı
  return { success: false, status: 'timeout' };
}
```
 
**Önerilen polling parametreleri:**
- Her **3 saniyede bir** sorgula
- Maksimum **2 dakika** (40 deneme × 3sn) bekle
- `finished` veya `error` geldiğinde polling'i durdur
 
---
 
## Adım 4 — Ödeme Callback (Webhook)
 
Ödeme provider'ı, işlem sonucunda senin `MERCHANT_CALLBACK` URL'ine POST isteği atar. Bu endpoint **herkese açık** (auth gerektirmez) olmalıdır.
 
**Endpoint (senin sunucunda):**
```http
POST /payments/callback
Content-Type: application/json
```
 
**Provider'dan gelen Request Body:**
```json
{
  "transactionId": "provider-transaction-id",
  "operationId": "op-123",
  "status": "finished",
  "message": "Payment completed",
  "transactionStatus": "SUCCESS",
  "transactionMessage": "Transaction completed successfully",
  "gateway": "gateway-name"
}
```
 
**`status` alanı için kritik değerler:**
 
| status     | Anlamı                  |
|------------|-------------------------|
| `finished` | Ödeme başarılı          |
| `error`    | Ödeme başarısız         |
| diğerleri  | Ara durumlar, devam et  |
 
**Ödeme `finished` olduğunda sistem otomatik olarak:**
1. `payment_histories` tablosunu günceller
2. Partner API'yi çağırarak üyelik/abonelik oluşturur
3. `user_products` tablosuna kullanıcı ürünü ekler
4. Kullanıcının `is_subscribed` bayrağını `true` yapar
5. **Hata oluşursa** otomatik olarak ödemeyi iptal eder (`CancelPayment`)
 
---
 
## Adım 5 — İptal (Cancel)
 
**Endpoint:**
```http
POST /payments/cancelSubscription
Authorization: Bearer <kullanici_jwt_token>
Content-Type: application/json
```
 
**Request Body:**
```json
{
  "productId": "3fa85f64-5717-4562-b3fc-2c963f66afa6"
}
```
 
İptal sonucu da asenkron gelir. Provider, `CANCEL_CALLBACK` URL'ine şu veriyi gönderir:
 
```http
POST /payments/cancel/callback
Content-Type: application/json
```
```json
{
  "transactionId": "cancel-tx-id",
  "paymentTransactionId": "original-tx-id",
  "status": "finished",
  "cancelStatus": "CANCELLED",
  "message": "Cancellation processed"
}
```
 
---
 
## Adım 6 — İade (Refund)
 
**Endpoint:**
```http
POST /payments/refund
Authorization: Bearer <kullanici_jwt_token>
Content-Type: application/json
```
 
**Request Body:**
```json
{
  "productId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "reason": "Kullanıcı talebi üzerine iade",
  "discountedPrice": 99.90
}
```
 
İade de asenkron çalışır. Provider, `REFUND_CALLBACK` URL'ine şu veriyi gönderir:
 
```http
POST /payments/refund/callback
Content-Type: application/json
```
```json
{
  "transactionId": "original-tx-id",
  "operationId": "op-456",
  "status": "refund finished",
  "message": "Refund completed",
  "transactionStatus": "REFUNDED",
  "refundTransactionId": "refund-tx-id",
  "paymentTransactionId": "original-payment-tx-id"
}
```
 
---
 
## Veritabanı Modeli (`payment_histories`)
 
Her ödeme işlemi için bir kayıt tutulur:
 
| Kolon                      | Tip      | Açıklama                                        |
|----------------------------|----------|-------------------------------------------------|
| `id`                       | UUID     | Primary key                                     |
| `uuid`                     | UUID     | Client'a döndürülen paymentId                   |
| `user_id`                  | UUID     | Ödemeyi yapan kullanıcı                         |
| `product_id`               | UUID     | Satın alınan ürün                               |
| `address_id`               | UUID     | Fatura/kargo adresi                             |
| `status`                   | varchar  | İş mantığı statusu (polling ile izlenen)        |
| `payment_status`           | varchar  | Provider'dan gelen raw status                   |
| `transaction_id`           | varchar  | Provider'ın transaction ID'si                   |
| `transaction_request`      | jsonb    | Provider'a gönderilen istek gövdesi             |
| `transaction_response`     | jsonb    | Provider'dan gelen ilk yanıt                    |
| `cancel_response`          | jsonb    | İptal isteği yanıtı                             |
| `cancel_callback_response` | jsonb    | İptal callback yanıtı                           |
| `refund_response`          | jsonb    | İade isteği yanıtı                              |
| `refund_callback_response` | jsonb    | İade callback yanıtı                            |
| `partner_response`         | jsonb    | Üyelik sistemi yanıtı (abonelik oluşturma)      |
| `create_date`              | timestamp| Kaydın oluşturulma tarihi                       |
| `update_date`              | timestamp| Son güncelleme tarihi                           |
 
---
 
## Tam Entegrasyon Akışı (Özet)
 
```
1. [Client] POST /payments  →  paymentId döner
 
2. [Client] GET /status?paymentId={uuid}  →  polling başlar (3sn arayla)
 
3. [Provider]  →  POST /payments/callback  (arka planda, asenkron)
   - status = "finished"  →  üyelik oluşturulur
   - status = "error"     →  otomatik iptal
 
4. [Client] Polling "finished" veya "error" yakaladığında durur
 
5. (Opsiyonel) [Client] POST /payments/refund  →  iade başlatır
   [Provider]  →  POST /payments/refund/callback  (asenkron)
 
6. (Opsiyonel) [Client] POST /payments/cancelSubscription  →  iptal başlatır
   [Provider]  →  POST /payments/cancel/callback  (asenkron)
```
 
---
 
## Agent için Prompt Özeti
 
Eğer bu ödeme sistemini kendi uygulamanıza entegre etmek için bir agent'a yönlendirme yapacaksanız, aşağıdaki prompt'u kullanabilirsiniz:
 
---
 
> **[AGENT PROMPT]**
>
> Bu proje OAuth2 client credentials akışıyla çalışan bir ödeme gateway entegrasyonu içeriyor. Entegrasyonu şu adımlarla yap:
>
> 1. **Token al:** `POST {OTOKEN_URL}` adresine `client_id`, `client_secret`, `grant_type=client_credentials` ile form-urlencoded istek at. Yanıttaki `access_token` değerini al.
>
> 2. **Ödeme başlat:** `POST {PAYMENT_URI}` adresine `Authorization: Bearer <token>` header'ı ile JSON body gönder. Body şunları içermeli: `version`, `idempotencyId` (random UUID), `userId`, `merchantId`, `merchantServiceUUID`, `merchantName`, `merchantCallback`, `transactionTimeout` (15), `tenantId` ("3"), `amount` (kuruş cinsinden, yani TL × 100), `currency` ("TRY"), `paymentContent` ([[{key, value}]] formatında). Yanıttaki `transactionId` değerini kaydet.
>
> 3. **DB'ye kaydet:** `payment_histories` tablosuna kayıt ekle. `status = "waiting"`, `transaction_id = <provider transactionId>`. Oluşturulan kaydın `uuid` alanını client'a döndür (bu `paymentId`dir).
>
> 4. **Polling endpoint'i yaz:** `GET /status?paymentId={uuid}` isteğine DB'den ilgili kaydın `status` alanını döndür.
>
> 5. **Callback endpoint'i yaz (herkese açık):** `POST /payments/callback` adresine provider'dan gelecek `{transactionId, status, ...}` body'sini al. `transactionId` ile DB kaydını bul. `status == "finished"` ise abonelik/ürün oluştur. Her durumda DB'yi güncelle.
>
> 6. **İptal callback'i yaz:** `POST /payments/cancel/callback` — `paymentTransactionId` ile kaydı bul, `cancel_callback_response` kolonunu güncelle.
>
> 7. **İade callback'i yaz:** `POST /payments/refund/callback` — `transactionId` ile kaydı bul, `refund_callback_response` ve `status` kolonlarını güncelle.
>
> 8. **Client tarafında:** Ödeme başlatıldıktan sonra her 3 saniyede bir `GET /status?paymentId=<uuid>` sorgula. `finished` veya `error` geldiğinde polling'i durdur. Maksimum 2 dakika bekle.
>
> Tüm ödeme istekleri `Authorization: Bearer <token>` gerektiriyor. Callback endpoint'leri token gerektirmiyor (provider tarafından çağrılır). Amount daima kuruş cinsindendir (TL × 100).
 
 
# Chat (M-Chat / KOBIL Chat Gateway) Sistemi Entegrasyon Rehberi
 
Bu bölüm, bu projede kullanılan chat/mesajlaşma altyapısının (KOBIL Chat Gateway'i kullanan `MChatUtil`) başka bir uygulamaya nasıl entegre edileceğini açıklar. Sistemin dış API sözleşmesini (token alma, metin mesajı gönderme, dosya eki gönderme) anlayıp kendi back-end'ine — hangi dil/framework olursa olsun — uyarlamak isteyen bir agent veya geliştirici için **doğrudan prompt olarak kullanılabilir**.
 
Referans implementasyon (C#/.NET) şu dosyalardadır, birebir kopyalamak gerekmez, sözleşmeyi anlamak için bakılabilir:
- `src/Utils/Chat/IChat.cs` — interface + DTO tanımları
- `src/Utils/Chat/MChat/MChatUtil.cs` — gerçek gönderim mantığı
- `src/Services/ChatService.cs`, `src/Services/NotificationService.cs` — kullanım örnekleri
 
---
 
## Genel Mimari
 
```
[Senin Uygulaman]
     │
     │  1. OAuth2 client_credentials ile token al   (ChatTokenUrl)
     ▼
[Token Endpoint]  ──▶  access_token (kısa ömürlü, cache'lenmeli)
     │
     ▼
[Senin Uygulaman]
     │  2. Bearer token ile mesaj gönder
     │     - Düz metin  → POST {ChatUrl}/{USER_ID}/message
     │     - Dosya eki  → POST {ChatUrl}/{USER_ID}/media   (multipart/form-data)
     ▼
[KOBIL Chat Gateway]  ──▶  Kullanıcıya chat mesajı / dosya iletilir
```
 
Önemli noktalar:
- Bu bir **çok kiracılı (multi-tenant)** sistemdir: her "App" (tenant) kendi `ClientId`/`ClientSecret` çiftine sahiptir. Config statik/global değildir, her istek öncesi ilgili tenant'ın bilgileriyle set edilir.
- Kimlik doğrulama iki katmanlıdır:
  1. **Basic Auth** (`ClientId:ClientSecret` base64) → token almak için
  2. **Bearer Token** (adım 1'den gelen `access_token`) → asıl mesaj gönderim isteklerinde
 
---
 
## Gerekli Konfigürasyon
 
| Alan | Açıklama | Bu projede kaynağı |
|------|----------|---------------------|
| `ClientId` | OAuth2 client id (chat'e özel) | DB (`App.ChatClientId`) |
| `ClientSecret` | OAuth2 client secret (chat'e özel) | DB (`App.ChatClientSecret`) |
| `ChatUrl` | Mesaj gönderim base URL'i, içinde `{USER_ID}` placeholder'ı barındırır | Env değişkeni `CHAT_URL` |
| `ChatTokenUrl` | OAuth2 token endpoint URL'i | Env değişkeni `OTOKEN_URL` |
 
> ⚠️ **Dikkat (mevcut kod tutarsızlığı):** Bu repodaki `NotificationPostsService`, chat'e özel `ChatClientId`/`ChatClientSecret` yerine genel amaçlı `App.ClientId`/`App.ClientSecret` alanlarını kullanıyor; `ChatService` ve `NotificationService` ise doğru şekilde `ChatClientId`/`ChatClientSecret` kullanıyor. Kendi entegrasyonunda hangi credential çiftinin chat gateway'i için geçerli olduğunu provider ile teyit et, bu tutarsızlığı kopyalama.
 
---
 
## Adım 1 — Token Alma
 
**Endpoint:** `ChatTokenUrl` (env: `OTOKEN_URL`)
**Method:** `POST`
**Auth:** `Authorization: Basic base64(ClientId:ClientSecret)`
**Content-Type:** `application/x-www-form-urlencoded`
**Body:** `grant_type=client_credentials`
 
Örnek:
```
POST {ChatTokenUrl}
Authorization: Basic <base64(clientId:clientSecret)>
Content-Type: application/x-www-form-urlencoded
 
grant_type=client_credentials
```
 
**Beklenen cevap:**
```json
{ "access_token": "..." }
```
 
**Cache stratejisi (önemli):** Token'ı her istekte yeniden almak yerine cache'le. Bu projede:
- Cache key: `kobil_chat_token_{clientId}_{clientSecret}`
- TTL: **180 saniye** (gerçek token ömrü daha uzun olabilir ama güvenli tarafta kalmak için kısa tutulmuş)
- `access_token` boşsa veya HTTP status başarısızsa exception fırlatılır — caller bunu yakalamalı.
 
---
 
## Adım 2 — Düz Metin Mesajı Gönderme
 
**Endpoint:** `{ChatUrl}` içindeki `{USER_ID}` placeholder'ı gerçek kullanıcı id/email'i ile değiştirilir, sonuna `/message` eklenir.
Örnek: `ChatUrl = "https://chat.example.com/api/{USER_ID}"` → istek: `https://chat.example.com/api/<user>/message`
 
**Method:** `POST`
**Auth:** `Authorization: Bearer <access_token>`
**Content-Type:** `application/json` (camelCase property naming)
 
**Body:**
```json
{
  "serviceUuid": "<ClientId>",
  "messageType": "processChatMessage",
  "version": 3,
  "messageContent": {
    "messageText": "<Title>\n\n<Text>"
  }
}
```
- `Title` boşsa, sadece `Text` gönderilir (birleştirme yapılmaz).
 
---
 
## Adım 3 — Dosya Eki (Attachment) Mesajı Gönderme
 
Mesajda dosya varsa bu akış kullanılır (metin akışının yerine, birlikte değil).
 
**Endpoint:** aynı `ChatUrl` + `/media`
**Method:** `POST`
**Auth:** `Authorization: Bearer <access_token>`
**Content-Type:** `multipart/form-data`
 
**Form alanları:**
1. `attachment` → dosyanın byte içeriği, `Content-Type` header'ı dosya uzantısına göre set edilmeli (bkz. tablo altta), dosya adı verilmemişse `"{guid}{extension}"` üretilir.
2. `message` → aşağıdaki JSON'un **string** hali (Title varsa `*Title*` şeklinde markdown bold ile başlar, ardından `\n\n` + Text gelir):
```json
{
  "serviceUuid": "<ClientId>",
  "messageType": "attachmentMessage",
  "version": 3,
  "messageContent": { "messageText": "*Title*\n\nText" }
}
```
 
> ⚠️ **Türkçe karakter kaçışı (quirk):** Referans implementasyon, JSON'u serialize ettikten sonra Türkçe karakterleri (`ğ Ğ ı İ ö Ö ü Ü ş Ş ç Ç`) manuel olarak `\uXXXX` unicode kaçış dizilerine çeviriyor (bkz. `ParseToUnicode` metodu, `MChatUtil.cs:269`). Bu, gateway'in bazı Türkçe karakterleri düzgün işlememesine karşı bir workaround gibi görünüyor. Kendi implementasyonunda JSON serializer'ının unicode encoding ayarını (`JavaScriptEncoder.UnsafeRelaxedJsonEscaping` benzeri veya dilinin eşdeğeri) doğru ayarlarsan bu manuel patch'e gerek kalmayabilir — ama gateway'in gerçek davranışını test etmeden bu adımı atlama.
 
### Content-Type / dosya adı belirleme kuralları
 
Dosya uzantısına göre `Content-Type` şu şekilde belirleniyor (öncelik: açıkça verilen `ContentType` > uzantıdan çıkarım > `application/octet-stream`):
 
| Uzantı | Content-Type |
|--------|---------------|
| .png | image/png |
| .jpg / .jpeg | image/jpeg |
| .gif | image/gif |
| .bmp | image/bmp |
| .webp | image/webp |
| .svg | image/svg+xml |
| .pdf | application/pdf |
| .doc / .docx | application/msword / application/vnd.openxmlformats-officedocument.wordprocessingml.document |
| .xls / .xlsx | application/vnd.ms-excel / application/vnd.openxmlformats-officedocument.spreadsheetml.sheet |
| .ppt / .pptx | application/vnd.ms-powerpoint / application/vnd.openxmlformats-officedocument.presentationml.presentation |
| .txt / .csv / .json / .xml | text/plain / text/csv / application/json / application/xml |
| .zip / .rar / .7z | application/zip / application/vnd.rar / application/x-7z-compressed |
| .mp3 / .mp4 / .avi / .mov | audio/mpeg / video/mp4 / video/x-msvideo / video/quicktime |
| (bilinmeyen) | application/octet-stream |
 
---
 
## Hata Yönetimi Davranışı (dikkat edilmesi gereken bir quirk)
 
Referans implementasyonda HTTP çağrısı başarısız olursa (`IsSuccessStatusCode == false`) veya beklenmeyen bir exception oluşursa, fonksiyon **exception fırlatmaz**, sadece log yazıp `null` döner. Yani caller, "mesaj gitti mi gitmedi mi" bilgisini `null` kontrolü ile anlamak zorunda — try/catch ile hata yakalamak işe yaramaz çünkü hata zaten yutuluyor. Kendi entegrasyonunda:
- Ya bu davranışı taklit et ve her çağrıdan sonra dönen değeri `null` kontrolü ile kontrol et,
- Ya da (tercihen) başarısız HTTP durumlarında da exception fırlatarak caller'a daha net bir sinyal ver.
 
---
 
## Kendi Uygulamana Entegre Etmek İçin Checklist
 
1. **Config kaynağını belirle:** ClientId/ClientSecret'ı nereden okuyacaksın (DB, env, secret manager)? Multi-tenant mısın, tek client mısın?
2. **Token alma + cache:** Client credentials flow'unu implemente et, token'ı en az birkaç dakika cache'le (gateway rate-limit'e takılmamak için).
3. **Metin mesajı gönderme fonksiyonu:** `{ChatUrl}/{userId}/message` endpoint'ine JSON body ile POST.
4. **Dosya eki gönderme fonksiyonu (opsiyonel):** `{ChatUrl}/{userId}/media` endpoint'ine multipart POST, content-type/filename çıkarım mantığını ekle.
5. **Soyutlama (opsiyonel ama önerilir):** Bu projedeki gibi bir `IChat` (basit `send(request)`) + ayrı bir "configurable" arayüz (config set etme + token alma) ayrımı yaparsan, ileride başka bir chat/SMS sağlayıcısına geçmek kolaylaşır (bu projede kullanılmayan ama var olan `Sms` implementasyonu bu deseni örnekliyor — `src/Utils/Chat/Sms/Sms.cs`).
6. **Türkçe/unicode testi:** Gateway'e Türkçe karakter içeren mesaj/dosya adı göndererek gerçek davranışı doğrula, gerekirse yukarıdaki unicode-escape workaround'unu uygula.
7. **Hata senaryolarını test et:** Geçersiz token, süresi dolmuş token, yanlış ClientId/ClientSecret, 4xx/5xx dönüşleri — bu senaryolarda sisteminin sessizce mi yoksa açıkça mı hata vereceğine karar ver.
 
---
 
## Bu Rehberi Kullanacak Agent İçin Not
 
Eğer bir agent bu chat sistemini **kendi (farklı bir dil/stack'teki) uygulamasına** entegre etmek istiyorsa, yukarıdaki "Adım 1-3" bölümleri gateway'in dış API sözleşmesidir ve dil bağımsızdır (herhangi bir HTTP client ile implemente edilebilir). C#'a özgü olan tek şey kod organizasyonu (`IChat`/`IConfigurableChat` interface deseni, DI kayıt şekli) olup, bu bir öneri niteliğindedir, zorunlu değildir — agent kendi dilinin idiomatic yapısına göre eşdeğerini kurabilir (örn. Python'da bir `ChatClient` protocol/ABC, Node.js'te bir `ChatClient` sınıfı/interface'i vb.).
 
 
Yukardaki bilgilere dayanarak
Projeyi nextjs ile oluşturmanı, tailwind kullanmanı ve ayrıca bir backend gerekmeden nextjs apilerini kullanarak geliştirmeni istiyorum. Bu proje bir PCO proje olacağı için mysql ile örnekler verilmiş olsa da SQLlite kullanarak local DB geliştirme yapmanı istiyorum. Aklına takılan bir soru varsa sorup o şekilde devam etmeni istiyorum.