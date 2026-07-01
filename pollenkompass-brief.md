# Pollenkompass — Proje Brief'i (Claude Code Handoff)

Bu doküman, ürün fikri ve tasarım kararlarının netleştiği ilk faz sonunda hazırlandı. Amaç: Claude Code'daki agent'ın proje mimarisini kurarken tüm bağlamı tek yerden görmesi. Auth (OpenID) ve mimari detayları ayrıca anlatılacak — bu doküman o kısmı bilerek placeholder bırakıyor.

## 1. Ürünün Özeti

**Ne:** Almanya'da kullanılan bir mobil süperapp içinde çalışan bir **mini-app / miniapp** (host uygulama içinde web app olarak render olacak, ama tam native mobil app hissi vermeli — browser chrome, tarayıcı jestleri vb. sızmamalı).

**Kim için:** Almanya'da yaşayan, polen alerjisi / saman nezlesi (Heuschnupfen) olan kullanıcılar.

**Neden şimdi:** Almanya'da saman nezlesi çok yaygın bir problem; kullanıcılar günlük olarak "bugün dışarı çıksam mı, ilacımı almalı mıyım" sorusuna cevap arıyor. Mevcut çözümler (hava durumu app'lerinin polen eklentileri) kişiselleştirilmemiş ve pasif. Bu ürün, kullanıcının **kendi hassasiyet profiline** göre kişiselleştirilmiş, süperapp'in native bildirim/kimlik altyapısını kullanan aktif bir deneyim sunuyor.

**Tek cümle konumlandırma:** "Senin polenine göre bugün dışarı çıkma skorun ne, ne zaman ilacını almalısın — süperapp'in içinde, tek dokunuşla."

## 2. Kullanıcı Senaryosu (Ana Akış)

1. Kullanıcı süperapp'te mini-app'i açar → süperapp kimliğiyle otomatik giriş (sürtünmesiz onboarding, ayrı hesap oluşturma yok).
2. İlk açılışta: şehir/posta kodu + hangi polenlere hassas olduğu seçilir (huş, çavdar, ambrosia, mısır, kayın vb.).
3. Ana ekranda bugünün ve önümüzdeki 3 günün polen yoğunluğunu, "dışarı çıkma skorunu" ve rüzgar bilgisini görür.
4. Eşik aştığında (örn. "çavdar polen seviyesi kritik") süperapp'in native push bildirimiyle uyarılır.
5. Kullanıcı günlük 1 dokunuşla semptom şiddetini kaydeder (iyi/orta/kötü) → zamanla kendi polen-eşiği ile semptomu arasındaki ilişkiyi görür.
6. Ayrı bir "harita" sekmesinde tüm Almanya'nın bölge bazlı polen durumunu keşfedebilir (kendi bölgesiyle sınırlı değil, meraklı kullanım).

## 3. Kapsam (V1 — şimdi inşa edilecek)

V1 kasıtlı olarak sade tutuldu; AI chat asistanı ve topluluk/sosyal katmanı **V2'ye bırakıldı** (aşağıda "gelecek kapsam" bölümünde).

### Ekranlar

| # | Ekran | İçerik |
|---|-------|--------|
| 1 | **Onboarding** | Süperapp kimliğiyle otomatik giriş → şehir/posta kodu → hassasiyet duyulan polen tipleri seçimi |
| 2 | **Ana ekran (Dashboard)** | Bugün + 3 günlük polen yoğunluğu (renkli gauge/kart, seviye = düşük/orta/yüksek), rüzgar yönü/hızı, "dışarı çıkma skoru" |
| 3 | **Harita** | Almanya'nın DWD bölgelerine (region_id) göre renklendirilmiş harita — ayrı sekme, ana ekrandan bağımsız keşif katmanı |
| 4 | **Semptom günlüğü** | Günlük 1 dokunuşluk şiddet kaydı (slider: iyi/orta/kötü) + geçmiş: polen seviyesi ile semptom şiddetinin üst üste bindirilmiş basit çizgi grafiği |
| 5 | **Bildirim ayarları** | Polen tipi bazlı eşik belirleme ("çavdar polen X üstüne çıkarsa bildir") |

### Kullanılacak süperapp native özellikleri
- **Auth:** Süperapp kimliği üzerinden SSO (OpenID Connect — entegrasyon detayları ayrı bir oturumda anlatılacak, bu doküman implementasyon detayına girmiyor)
- **Push bildirim:** Eşik bazlı proaktif uyarılar için süperapp'in native bildirim API'si

## 4. Gelecek Kapsam (V2 — şimdi inşa EDİLMEYECEK, sadece mimaride yer bırakılsın)

- **AI chat asistanı:** Süperapp'in chat altyapısı üzerinden, kullanıcının polen + hava durumu + semptom geçmişine dayanan kişisel tavsiye ("bugün bisikletle mi gitsem, hangi ilaç işe yarar" gibi sorular)
- **Topluluk/sosyal katman:** Anonim toplu semptom verisiyle "bölgende insanların %X'i şikayetçi" gibi sosyal kanıt

Mimari kurulumunda bu iki özellik için kapı açık bırakılması iyi olur (örn. chat entegrasyon noktası, anonim veri toplama şeması) ama V1'de UI/akış olarak yer almayacak.

## 5. Veri Kaynakları (ücretsiz, API key gerektirmiyor)

### DWD Open Data — Polen tahmini (ana veri kaynağı)
- **Endpoint:** `https://opendata.dwd.de/climate_environment/health/alerts/s31fg.json`
- **İçerik:** Almanya'yı bölgelere (region_id / partregion_id, örn. Berlin, Bayern-Süd, NRW) ayırarak her polen tipi için bugün / yarın / 2 gün sonrası yoğunluk seviyesini JSON olarak döner (örn. "0", "1", "2-1" gibi kodlanmış aralıklar — agent, gerçek response şemasını çekip doğrulamalı, format zamanla değişmiş olabilir).
- **Not:** Resmi, key gerektirmeyen bir kaynak, ama şema/format canlıda doğrulanmalı; bu brief'i yazarken sandbox network kısıtlamaları nedeniyle canlı response test edilemedi. Agent ilk iş olarak bu endpoint'e gerçek bir çağrı yapıp response şemasını dokümante etmeli.

### Open-Meteo — Rüzgar verisi (destekleyici)
- **Endpoint:** `https://api.open-meteo.com/v1/forecast` (parametrelerle rüzgar yönü/hızı çekilebilir)
- **İçerik:** Polen yayılım bağlamı için rüzgar yönü/hızı — key gerektirmiyor.

### Harita için not
Ayrı bir harita/coğrafya API'sine gerek yok — DWD verisi zaten region_id bazlı geldiği için, Almanya'nın basit bir SVG/GeoJSON haritası üzerine bu region_id'leri renklendirerek eşlemek yeterli. Agent, DWD bölge sınırlarına uyan bir Almanya eyalet/bölge GeoJSON'u bulup kullanmalı (örn. genel amaçlı açık kaynak Almanya Bundesland GeoJSON'ları).

## 6. Marka & Tasarım Sistemi

**İsim:** Pollenkompass

**Konsept:** Pusula/yön bulma metaforu ("bugün ne yapmalıyım" sorusuna yön veren bir rehber) + botanik/organik doku (polen, ot, saman nezlesi teması). Klinik/soğuk bir sağlık app'i değil, sıcak ama güvenilir bir "günlük rehber" hissi.

### Renk paleti (`design-tokens.css` dosyasında CSS değişkeni olarak hazır)
| Token | Hex | Kullanım |
|---|---|---|
| `--navy-900` | `#1B2A33` | Ana marka rengi, logo zemini, dial/gece pusulası hissi |
| `--cream-50` | `#EDEFE7` | Açık zemin/kartlar, sis-çim tonlu |
| `--amber-500` | `#D9A62E` | Orta seviye + ana aksan (polen tozu) |
| `--clay-600` | `#C1502E` | Yüksek seviye / uyarı (kil-tuğla, neon kırmızı DEĞİL) |
| `--moss-600` | `#5B7B4F` | Düşük seviye (çimen/yosun) |
| `--ink-900` | `#23291F` | Ana metin |

Semantik seviye eşlemesi: düşük = moss, orta = amber, yüksek = clay. Bu klasik trafik ışığı yeşil/sarı/kırmızısından kasıtlı olarak farklı — daha botanik, daha az "klinik uyarı" hissi veriyor.

### Tipografi
- **Display** (başlıklar, büyük sayılar/skorlar): Big Shoulders Display — kondanse, Alman yol tabelası/DIN hissi, "Kompass" temasına bağlanıyor
- **Body:** Work Sans — okunabilir, umlaut desteği iyi
- **Data/mono** (ölçüm rakamları, tarih/saat): IBM Plex Mono — "enstrüman okuması" hissi

Google Fonts import satırı `design-tokens.css` içinde yorum olarak mevcut.

### İmza UI öğesi
Pusula gülü + iğne motifi — iğnenin bir ucu amber (polen/normal okuma), diğer ucu kil-kırmızısı (uyarı), hafif döndürülmüş (statik değil, "yön gösteriyor" hissi). Bu form ana ekrandaki günlük skor göstergesinde **tekrar edilmeli** (logo ile tutarlılık için) — örn. dashboard'daki gauge, logodaki iğne formunun büyütülmüş/interaktif hali olabilir.

### Logo
Seçilen final yön: **iğne, geometrik baklava formu değil, bükülmüş ot yaprağı/petal silüeti** olarak tasarlandı (Heuschnupfen/botanik temayı pusula kavramıyla birleştiriyor). Üst yarı amber (polen), alt yarı kil-kırmızısı (uyarı), lacivert dairesel pusula zemini üzerinde, ince pusula işaretleri (major/minor tick) çevresinde.

**Asset dosyaları (bu konuşmanın çıktı klasöründe mevcut, repo'ya taşınmalı):**
- `logo-alt-b.svg` — final logo, vektör kaynak
- `logo-alt-b-1024.png` — 1024×1024 raster, süperapp mini-app ikon gönderimi için
- `design-tokens.css` — renk + tipografi CSS değişkenleri, doğrudan projeye import edilebilir

64px ve 96px'te test edildi, küçük ikon boyutunda da net okunuyor — bu superapp'in ikon rafında önemli bir kriterdi.

## 7. Non-Functional Gereksinimler

- **Native hissi:** Host süperapp içinde çalışırken tarayıcı chrome'u, adres çubuğu, tarayıcı geri/ileri jestleri hissettirilmemeli. Geçişler, dokunma hedefleri, gesture'lar native mobil app standardında olmalı.
- **Performans:** Mini-app'ler genelde süperapp'in webview'i içinde açılır, ilk yükleme süresi kritik — asset'ler (özellikle harita GeoJSON'u) mümkünse lazy-load edilmeli.
- **Offline/cache:** DWD verisi günde birkaç kez güncelleniyor olabilir; agent, gereksiz tekrar çağrı yapmamak için basit bir cache stratejisi (örn. günlük TTL) kurmalı.
- **Erişilebilirlik:** Renk kodlaması (düşük/orta/yüksek) tek başına renkle değil, ikon/etiketle de desteklenmeli (renk körlüğü için).

## 8. Açık / Sonraki Oturuma Bırakılan Kararlar

Bu doküman kasıtlı olarak şu konuları **detaylandırmıyor** — proje sahibi bunları ayrıca Claude Code agent'ına anlatacak:
- OpenID Connect / süperapp SSO entegrasyonunun tam akışı
- Genel proje mimarisi (frontend framework, state management, hosting/deploy, süperapp SDK'sının tam yetenekleri)

Agent, bu doküman + gelecek mimari brief'i birlikte değerlendirip V1'in teknik planını çıkarmalı.

## 9. Hızlı Referans — Kısaltmalar

- **DWD:** Deutscher Wetterdienst (Almanya resmi meteoroloji kurumu, polen verisinin kaynağı)
- **Heuschnupfen:** Saman nezlesi / polen alerjisi
- **region_id / partregion_id:** DWD'nin Almanya'yı böldüğü coğrafi birim kimlikleri, harita renklendirmesinin temeli
