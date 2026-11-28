# Luma Cakes · Sipariş Atölyesi

Butik pastacılık için müşteri, sipariş, tasarım, takvim, üretim planı ve stok yönetimi uygulaması.
Telefonda ve tablette çalışan, ana ekrana eklenebilen bir web uygulamasıdır (PWA). İnternet bağlantısı
olmadan da çalışır.

## Özellikler

| Bölüm | Neler yapılabilir |
|---|---|
| **Ana sayfa** | Bugünün teslimleri, önümüzdeki 7 gün, tarihi geçmiş açık siparişler, kapalı olduğu hâlde teslimi olan günler, bekleyen tahsilat (dokununca liste), yedek hatırlatması; karşılamada adınız (“Merhaba Sabiş”) |
| **Siparişler** | Müşteri, ürün (fiyat listesinden), kişi sayısı / adet, kat, kek cinsi (Vanilya / Kakao), krema cinsi (Vanilyalı / Çikolatalı), iç dolgu (birden çok), pasta üstü yazı, tebrik kartı yazısı, tasarım beklentileri, teslim tarihi/saati, gel-al / adrese teslim (+ teslimat ücreti). **Anlaşılan tutar** fiyat listesinden (dilim fiyatı × kişi) otomatik gelir, elle değiştirilebilir; **toplam = anlaşılan tutar + ekstralar + teslimat − indirim**. **Ücretsiz (ikram)** işaretlenebilir. Siparişte kullanılan **kutu** ve **altlık** işaretlenerek seçilir ve stoktan düşer. Alınan kapora ve alınan ücret (düzenlemede de), kalan bakiye. Durum: Onaylandı / Teslim edildi / İptal edildi |
| **Yazdırma** | Sipariş detayında **Yazdır**: logolu A4 sipariş fişi (müşteri, teslim, içerik, yazılar, görseller, fiyat ve kalan ödeme). **Siparişler → Seç ve yazdır**: seçilen siparişlerin yalnızca içeriği, A4’e **6 (2×3) ya da 4 (2×2)** kart, kesim çizgili |
| **Fiyat listesi** | Pasta türleri, içerikleri ve dilim / adet fiyatları; **hızlı hesapla** (tür + kişi sayısı + indirim) ve bu fiyatla sipariş oluşturma |
| **Tasarım** | Siparişe görsel yükleme: müşteri referansı, taslak / görüşme, onaylanan tasarım, bitmiş ürün |
| **Müşteri kartları** | Telefon **ya da WhatsApp kullanıcı adı** (numara bilinmiyorsa), Instagram, **bizi nereden buldu** (listeden seçim), adres, alerji / diyet uyarısı, notlar, özel günler. Geçmiş siparişler görselleriyle; tek tuşla **“Tekrarla”** |
| **Özel günler** | Menüdeki ayrı sayfada müşterilerin yaklaşan doğum günü, yıl dönümü gibi kutlamaları (7 gün / 30 gün / 3 ay / 1 yıl); kimin, hangi kutlama, kaç gün kaldı, sipariş alındı mı. 7 gün içindekilerin sayısı menüde görünür |
| **Takvim** | Aylık görünüm; günün teslimleri (bilgisayar / tablette hücredeki siparişe tıklayınca sipariş açılır; telefonda güne dokununca liste), gün notu, **günü kapatma / açma** |
| **Katalog** | Bitmiş ürün fotoğrafları; ürün türüne göre filtre; **“Bu modelden sipariş”** |
| **Tarifler** | Tarif defteri: kategorilere göre katalog, kaynak (kurs/kitap/defter) filtresi, arama (malzemeyle de), favoriler; malzemeleri **×½…×3** ya da **kalıba göre** (ör. 20 → 24 cm) ölçekleme; adımları işaretleme, mutfak modu (ekran kapanmaz); tarif sayfası fotoğrafları (yakınlaştırılabilir); pasta kurgusu (kek + krema + dolgu tariflerini bağlama); **tarif paketi (.json)** yükleme |
| **Stok** | **Kutu stoğu** (Küçük / Orta / Büyük / Cupcake) ve **altlık stoğu** (Küçük / Orta / Büyük): siparişte seçilen kutu / altlık düşer, iptalde geri döner, en az seviyenin altına inince menüde Stok’un yanında uyarı sayısı. Malzeme miktarı ve birim maliyeti, alışta ağırlıklı ortalama maliyet, kullanım, sayım, minimum seviye uyarısı. Siparişe malzeme yazınca **maliyet ve brüt kâr** |
| **Raporlar** | **Tümü / Ücretli / Ücretsiz** süzgeci ve ücretsiz verilenlerin değeri; aylık ciro, tahsilat, ortalama sipariş, son 12 ay grafiği, ürün ve kutlama türü dağılımı, en çok sipariş veren müşteriler |
| **Ayarlar** | **Bulut eşitleme** (giriş / çıkış, durum), işletme adı, karşılama adı, **logo** (tema rengi logodan otomatik alınır) ve renk teması, çalışma günleri, kapalı günler, seçenek listeleri, yedek alma / geri yükleme |

Sol menü tablet ve bilgisayarda **küçültülebilir** (yalnızca simgeler) ya da **gizlenebilir**.

## Tarif paketleri

Tarifler kişiseldir; bu depo herkese açık olduğu için tarifler **koda eklenmez**. Kâğıt/kitapçık tarifleri
`luma-tarifler` biçiminde bir `.json` paketine çevrilir ve uygulamada **Tarifler → Tarif paketi yükle** ile eklenir.
Paketteki her tarifin kalıcı bir anahtarı vardır: aynı paket ikinci kez (ya da başka cihazda) yüklense de tarifler
çoğalmaz; isteğe bağlı olarak paketteki hâliyle güncellenir. Yüklenen tarifler bulut eşitlemesiyle tüm cihazlara gider.

```json
{ "format": "luma-tarifler", "version": 1, "name": "Kurs adı",
  "recipes": [{ "key": "kurs-pandispanya", "title": "Kakaolu pandispanya", "category": "Kekler & pandispanyalar",
    "yield": "2 adet 20 cm kalıp", "bake": "170°C · 35–50 dk",
    "ingredients": "420 g toz şeker\n375 g un", "steps": "Yumurta ve şekeri çırpın.", "notes": "…",
    "parts": [], "images": [{ "key": "kurs-sayfa1", "data": "data:image/jpeg;base64,…", "kind": "referans" }] }] }
```

## Kapalı günler

Günler açık ya da kapalıdır (doluluk / kapasite gösterilmez). Haftalık düzen *Ayarlar → Çalışma günleri*nden; tatil / izin
günleri Takvim’den ya da *Ayarlar → Kapalı günler*den kapatılır. Kapalı güne sipariş girerken form uyarır ve en yakın açık
günü önerir, ama kaydetmeye engel olmaz. (Veride: `weekdayCapacity` / `capacityOverrides` değeri 0 = kapalı.)

## Verilerin saklanması ve bulut eşitleme

Kayıtlar önce **cihazdaki veritabanına** (IndexedDB) yazılır; uygulama internetsiz de çalışır.
**Ayarlar → Bulut eşitleme**’den giriş yapınca (e-posta + şifre) her değişiklik birkaç saniye içinde
**Supabase**’e gönderilir; telefon, tablet ve bilgisayarda aynı hesapla giriş yapınca aynı veriler görünür.

- Bir cihazda yapılan değişiklik açık olan diğer cihazlara birkaç saniye içinde gelir (Realtime Broadcast ile haber,
  ayrıca dakikada bir ve uygulama öne gelince kontrol).
- İnternet yokken değişiklikler kuyrukta bekler (menüde “Çevrimdışı · N bekliyor”), bağlantı gelince gönderilir.
- Fotoğraflar Supabase Storage’daki `images` alanına, kullanıcının klasörüne yüklenir.
- Aynı kayıt iki cihazda değişirse son gönderilen geçerli olur; gönderilmeyi bekleyen yerel değişiklik ezilmez.
- Bir hesapla bir cihazda ilk girişte: bulut boşsa cihazdakiler gönderilir; cihazda kayıt yoksa buluttakiler gelir;
  ikisinde de kayıt varsa “Birleştir / Buluttakileri kullan” diye sorulur.
- Yedek alma / geri yükleme (JSON, fotoğraflar dahil) yine kullanılabilir; giriş yapılmışken geri yüklenen yedek
  buluta da gönderilir.

Kurulum: Supabase projesinde `supabase/setup.sql` bir kez çalıştırılır (kayıtlar tablosu, satır düzeyi güvenlik,
fotoğraf alanı). Kullanıcılar panelden (*Authentication → Users → Add user*) eklenir; yeni hesap açma kapalıdır.
Proje adresi ve herkese açık (publishable) anahtar `src/lib/cloud.ts` içindedir.

## Geliştirme

```bash
npm install
npm run dev       # geliştirme sunucusu
npm run build     # üretim derlemesi (dist/)
npm run preview   # derlemeyi yerelde çalıştır
```

Teknolojiler: React 19, TypeScript, Vite, Tailwind CSS 4, Dexie (IndexedDB), date-fns, vite-plugin-pwa.

## Yayına alma (uygulama adresi)

Uygulama statik dosyalardan oluşur (`npm run build` → `dist/`), sunucu gerektirmez. Göreli yollar ve `#/` adresleri
kullandığı için herhangi bir klasörde çalışır. Ana ekrana ekleme ve internetsiz çalışma için **HTTPS** gerekir.

**GitHub Pages (hazır):** `.github/workflows/deploy-pages.yml`, deponun varsayılan dalına her gönderimde uygulamayı yayınlar.
Bir kerelik ayar: depoda *Settings → Pages → Build and deployment → Source: GitHub Actions*. Adres:
`https://<kullanıcı-adı>.github.io/<depo-adı>/`. İstenirse kendi alan adınız (ör. `uygulama.lumacakes.com.tr`) bağlanabilir.

Vercel, Netlify ya da Cloudflare Pages’e de `dist/` klasörü olduğu gibi yüklenebilir.

Yeni sürüm yayınlanınca açık uygulamada altta **“Uygulamanın yeni sürümü hazır → Yenile”** çıkar; form doldururken
sayfa kendiliğinden yenilenmez.

## Telefona / tablete yükleme

- **iPhone / iPad (Safari):** uygulama adresini açın → *Paylaş* → *Ana Ekrana Ekle* → *Ekle*
- **Android (Chrome):** adresi açın → uygulamadaki **Uygulamayı yükle** düğmesi ya da ⋮ menü → *Uygulamayı yükle*

Uygulama ilk açılışta bu adımları kendisi de gösterir. Ana ekrandan tam ekran açılır, iPhone/iPad’de açılış ekranı vardır,
Android’de simgeye basılı tutunca *Yeni sipariş / Takvim / Fiyat listesi* kısayolları çıkar.

### Verileri başka cihaza / uygulamaya taşıma

Veriler cihazda saklandığı için taşıma yedekle yapılır: eski yerde *Ayarlar → Yedek al* (telefonda Paylaş menüsünden
Dosyalar’a / Drive’a kaydedin), yeni yerde ilk açılışta **Yedekten geri yükle**. Fotoğraflar dahil her şey taşınır.
7 günden uzun süre yedek alınmazsa ana sayfa hatırlatır.

## Klasör yapısı

```
src/
  db/          veri modeli (types), veritabanı (Dexie), işlemler, yedekleme, örnek veri
  lib/         biçimlendirme, iş kuralları (kapalı günler, fiyat, hatırlatma), renk / logo, görsel sıkıştırma
  components/  ortak arayüz parçaları, yerleşim, müşteri formu, görsel görüntüleyici
  pages/       ekranlar
```
