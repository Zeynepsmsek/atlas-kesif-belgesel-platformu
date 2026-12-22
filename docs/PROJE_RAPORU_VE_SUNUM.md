# Atlas Keşif — İnteraktif Belgesel Keşif Platformu
## Veritabanı Yönetim Sistemleri Final Proje Raporu ve Sunum Rehberi

---

## 1. Projenin Amacı ve Kapsamı

**Atlas Keşif**, kullanıcıların dünya üzerindeki farklı kıtalara ve coğrafi bölgelere ait belgeselleri etkileşimli bir dünya haritası üzerinden keşfedebildiği, çoklu kategori ve arama filtrelerini kesişim (VE) mantığıyla birleştirebildiği, güvenli kullanıcı oturumu ile kişisel izleme listesi oluşturup belgesellere 1–5 yıldız arasında puan verebildiği tam yığın (full-stack) bir web uygulamasıdır.

### Temel Hedefler
- **Coğrafi Keşif:** Statik liste yerine `d3-geo` ve `world-atlas` tabanlı vektörel dünya haritası üzerinden kıta bazlı görsel keşif sunmak.
- **İlişkisel Veri Modelleme (3NF):** Belgesel, bölge ve kategori varlıkları arasındaki **çoka-çok (Many-to-Many)** ilişkileri normalizasyon kurallarına uygun ara tablolarla yönetmek.
- **Veritabanı Düzeyinde Güvenlik:** Kullanıcı parolalarını uygulama katmanında tutmadan **Supabase Auth**'a devretmek ve **PostgreSQL Row Level Security (RLS)** politikalarıyla her kullanıcının yalnızca kendi verisine erişmesini sağlamak.
- **Etkileşim ve Analitik:** Topluluk ortalama puanlarını anonim olarak hesaplamak, kıta/kategori dağılım istatistiklerini ve en yüksek puanlı belgeselleri dinamik olarak sunmak.

---

## 2. Kullanılan Teknolojiler ve Mimari

| Katman | Teknoloji / Araç | Kullanım Amacı |
| :--- | :--- | :--- |
| **Frontend Kütüphanesi** | React 18 + TypeScript | Bileşen tabanlı kullanıcı arayüzü ve katı tip güvenliği |
| **Derleme Aracı** | Vite 5 | Hızlı geliştirme sunucusu ve optimize edilmiş üretim derlemesi |
| **Stil & İkonlar** | Tailwind CSS 3 + Lucide React | Karanlık tema odaklı modern, duyarlı (responsive) tasarım |
| **Harita & Coğrafi Veri** | `d3-geo`, `topojson-client`, `world-atlas` | Natural Earth projeksiyonu ile 7 kıtalı interaktif SVG dünya haritası |
| **Veritabanı & API** | Supabase (PostgreSQL 15+, PostgREST, RPC) | İlişkisel veri depolama, JOIN sorguları ve güvenli topluluk agregasyonu |
| **Kimlik Doğrulama & Güvenlik** | Supabase Auth (JWT + bcrypt), PostgreSQL RLS | Parola hashleme, oturum yönetimi ve satır düzeyinde erişim kontrolü |

---

## 3. İlişkisel Veritabanı Tasarımı

Veritabanı şeması [database/schema.sql](../database/schema.sql) dosyasında tanımlanmıştır. Tasarım **3. Normal Form (3NF)** ilkelerine uygun olarak veri tekrarını önleyecek şekilde kurgulanmıştır.

### 3.1. Varlıklar ve Tablo Yapıları

1. **`profiles` (Kullanıcı Profilleri)**
   - `id` (`UUID`, **PK**, **FK** → `auth.users(id) ON DELETE CASCADE`)
   - `username` (`TEXT`, `UNIQUE`)
   - `created_at` (`TIMESTAMPTZ`)
   - *Açıklama:* `auth.users` üzerinde tanımlanan `on_auth_user_created` PostgreSQL tetikleyicisi (trigger) sayesinde yeni kayıt olan her kullanıcı için otomatik profil satırı oluşturulur.

2. **`regions` (Bölgeler / Kıtalar)**
   - `id` (`SERIAL`, **PK**)
   - `name` (`TEXT`, `UNIQUE`, `NOT NULL`) — *Avrupa, Asya, Afrika, Kuzey Amerika, Güney Amerika, Okyanusya, Antarktika*
   - `continent` (`TEXT`, `NOT NULL`)
   - `latitude` (`NUMERIC(9,4)`), `longitude` (`NUMERIC(9,4)`)

3. **`documentaries` (Belgeseller)**
   - `id` (`SERIAL`, **PK**)
   - `title` (`TEXT`, `NOT NULL`)
   - `description` (`TEXT`, `NOT NULL`)
   - `release_year` (`INTEGER`, `CHECK (release_year BETWEEN 1900 AND 2100)`)
   - `duration_minutes` (`INTEGER`, `CHECK (duration_minutes > 0)`)
   - `image_url` (`TEXT`, `NOT NULL`)

4. **`categories` (Kategoriler)**
   - `id` (`SERIAL`, **PK**)
   - `name` (`TEXT`, `UNIQUE`, `NOT NULL`) — *Tarih, Kültür, Coğrafya, Doğa, Bilim*

5. **`watchlist` (Kişisel İzleme Listesi)**
   - `id` (`SERIAL`, **PK**)
   - `user_id` (`UUID`, **FK** → `auth.users(id) ON DELETE CASCADE`)
   - `documentary_id` (`INTEGER`, **FK** → `documentaries(id) ON DELETE CASCADE`)
   - `created_at` (`TIMESTAMPTZ`)
   - `UNIQUE (user_id, documentary_id)` kısıtı ile aynı belgeselin aynı kullanıcının listesine iki kez eklenmesi engellenir.

6. **`user_ratings` (Kullanıcı Puanlamaları)**
   - `id` (`SERIAL`, **PK**)
   - `user_id` (`UUID`, **FK** → `auth.users(id) ON DELETE CASCADE`)
   - `documentary_id` (`INTEGER`, **FK** → `documentaries(id) ON DELETE CASCADE`)
   - `rating` (`INTEGER`, `CHECK (rating BETWEEN 1 AND 5)`)
   - `created_at` (`TIMESTAMPTZ`)
   - `UNIQUE (user_id, documentary_id)` kısıtı ile her kullanıcı bir belgesele tek bir güncel puan verebilir (tekrar puanlandığında `UPSERT` ile güncellenir).

### 3.2. Çoka-Çok (Many-to-Many) Ara Tabloların Mantığı

Bir belgesel yalnızca tek bir kategoriye veya tek bir kıtaya hapsolmaz:
- Örneğin *"Anadolu'nun Kayıp Şehirleri"* belgeseli hem **Tarih** hem **Kültür** kategorilerine; coğrafi olarak da hem **Asya** hem **Avrupa** bölgelerine aittir.
- İlişkisel veritabanlarında çoka-çok (`N:M`) ilişki doğrudan iki tablo arasında kurulamadığı için **birleşik birincil anahtarlı (Composite Primary Key)** ara tablolar kullanılmıştır:
  - **`documentary_categories` (`documentary_id` FK, `category_id` FK — `PRIMARY KEY (documentary_id, category_id)`)**
  - **`documentary_regions` (`documentary_id` FK, `region_id` FK — `PRIMARY KEY (documentary_id, region_id)`)**
- Her iki ara tabloda da `ON DELETE CASCADE` tanımlıdır; böylece bir belgesel veya kategori silindiğinde yetim (orphan) kayıt kalmaz.

### 3.3. Varlık-İlişki (ER) Şeması

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 (Trigger)"
    AUTH_USERS ||--o{ WATCHLIST : "1:N"
    AUTH_USERS ||--o{ USER_RATINGS : "1:N"
    DOCUMENTARIES ||--o{ DOCUMENTARY_CATEGORIES : "1:N"
    CATEGORIES ||--o{ DOCUMENTARY_CATEGORIES : "1:N"
    DOCUMENTARIES ||--o{ DOCUMENTARY_REGIONS : "1:N"
    REGIONS ||--o{ DOCUMENTARY_REGIONS : "1:N"
    DOCUMENTARIES ||--o{ WATCHLIST : "1:N"
    DOCUMENTARIES ||--o{ USER_RATINGS : "1:N"
```

---

## 4. Güvenlik Mimarisi

### 4.1. Supabase Auth ve Parola Güvenliği (`bcrypt`)
- Kullanıcı kayıt (`signUp`) ve giriş (`signInWithPassword`) işlemleri doğrudan **Supabase Auth** servisi üzerinden yürütülür.
- Kullanıcı parolaları **hiçbir `public` tablosunda açık metin olarak saklanmaz**. Supabase Auth, parolaları `auth.users` tablosunda **bcrypt** algoritmasıyla tuzlanmış (salted) ve tek yönlü özetlenmiş (hashed) biçimde tutar.
- Başarılı oturum açma sonrasında istemciye kısa ömürlü imzalı bir **JWT (JSON Web Token)** verilir; veritabanı istekleri bu token ile yetkilendirilir.

### 4.2. Row Level Security (RLS) Politikaları
PostgreSQL üzerinde tüm tablolarda `ENABLE ROW LEVEL SECURITY` aktiftir:

- **Katalog Tabloları (`documentaries`, `categories`, `regions`, `documentary_categories`, `documentary_regions`):**
  - Ziyaretçiler (`anon`) ve giriş yapmış kullanıcılar (`authenticated`) için yalnızca `SELECT` izni (`USING (true)`) açıktır. Dışarıdan `INSERT`, `UPDATE` veya `DELETE` yapılamaz.
- **Kişisel Tablolar (`profiles`, `watchlist`, `user_ratings`):**
  - Her kullanıcı yalnızca `auth.uid() = user_id` (veya `profiles` için `auth.uid() = id`) koşulunu sağlayan kendi satırlarını okuyabilir, ekleyebilir, güncelleyebilir ve silebilir (`USING` ve `WITH CHECK`).
  - Başka bir kullanıcının izleme listesine veya puanına erişim veritabanı motoru tarafından doğrudan engellenir.
- **Anonim Topluluk Puanlaması (`SECURITY DEFINER` RPC):**
  - `user_ratings` satırları RLS ile kullanıcıya özel korunduğu için, belgesellerin topluluk ortalama puanı `get_documentary_rating_stats()` adlı `SECURITY DEFINER` SQL fonksiyonu ile yalnızca `documentary_id`, `AVG(rating)` ve `COUNT(*)` bilgilerini döndürecek şekilde güvenli biçimde hesaplanır.

---

## 5. Rapor İçin Örnek Analitik SQL Sorguları

### Sorgu 1: Kıtalara Göre Belgesel Sayısı, Ortalama Süre ve Topluluk Puanı
Bu sorgu `regions`, `documentary_regions`, `documentaries` ve `user_ratings` tablolarını birleştirerek her kıtanın toplam belgesel sayısını, ortalama süresini ve kullanıcı oylarına göre ortalama puanını hesaplar.

```sql
SELECT
  r.name AS kita_bolge,
  r.latitude,
  r.longitude,
  COUNT(DISTINCT d.id) AS belgesel_sayisi,
  ROUND(AVG(d.duration_minutes), 1) AS ortalama_sure_dk,
  ROUND(AVG(ur.rating), 2) AS ortalama_topluluk_puani,
  COUNT(ur.id) AS toplam_oy
FROM public.regions r
JOIN public.documentary_regions dr ON dr.region_id = r.id
JOIN public.documentaries d ON d.id = dr.documentary_id
LEFT JOIN public.user_ratings ur ON ur.documentary_id = d.id
GROUP BY r.id, r.name, r.latitude, r.longitude
ORDER BY belgesel_sayisi DESC, ortalama_topluluk_puani DESC NULLS LAST;
```

### Sorgu 2: Kategorilere Göre Belgesel Dağılımı, En Yeni Yapım Yılı ve Ortalama Puan
Her kategoride kaç belgesel bulunduğunu, o kategorideki en güncel yapım yılını ve ortalama puanı analiz eder.

```sql
SELECT
  c.name AS kategori,
  COUNT(DISTINCT d.id) AS belgesel_sayisi,
  MAX(d.release_year) AS en_yeni_yil,
  ROUND(AVG(d.duration_minutes), 1) AS ort_sure_dk,
  COALESCE(ROUND(AVG(ur.rating), 2), 0) AS ort_puan
FROM public.categories c
JOIN public.documentary_categories dc ON dc.category_id = c.id
JOIN public.documentaries d ON d.id = dc.documentary_id
LEFT JOIN public.user_ratings ur ON ur.documentary_id = d.id
GROUP BY c.id, c.name
ORDER BY ort_puan DESC, belgesel_sayisi DESC;
```

### Sorgu 3: En Yüksek Puanlı ve İzleme Listelerine En Çok Eklenen İlk 10 Belgesel
Birden fazla kullanıcı etkileşim tablosunu (`user_ratings` ve `watchlist`) `LEFT JOIN` ile bağlayarak popülerlik ve beğeni sıralaması çıkarır.

```sql
SELECT
  d.id,
  d.title AS belgesel_adi,
  d.release_year AS yil,
  COALESCE(ROUND(AVG(ur.rating), 2), 0) AS ortalama_puan,
  COUNT(DISTINCT ur.user_id) AS oy_veren_kullanici,
  COUNT(DISTINCT w.user_id) AS izleme_listesi_sayisi
FROM public.documentaries d
LEFT JOIN public.user_ratings ur ON ur.documentary_id = d.id
LEFT JOIN public.watchlist w ON w.documentary_id = d.id
GROUP BY d.id, d.title, d.release_year
ORDER BY ortalama_puan DESC, izleme_listesi_sayisi DESC, d.release_year DESC
LIMIT 10;
```

### Sorgu 4: Birden Fazla Kategoriye Sahip Çok Disiplinli Belgeseller
`HAVING COUNT(DISTINCT c.id) > 1` koşuluyla çoka-çok ilişki yapısının sağladığı çoklu etiketleme özelliğini doğrular ve kategorileri `STRING_AGG` ile tek satırda birleştirir.

```sql
SELECT
  d.title AS belgesel_adi,
  STRING_AGG(DISTINCT c.name, ', ' ORDER BY c.name) AS kategoriler,
  COUNT(DISTINCT c.id) AS kategori_sayisi,
  COALESCE(ROUND(AVG(ur.rating), 2), 0) AS ortalama_puan
FROM public.documentaries d
JOIN public.documentary_categories dc ON dc.documentary_id = d.id
JOIN public.categories c ON c.id = dc.category_id
LEFT JOIN public.user_ratings ur ON ur.documentary_id = d.id
GROUP BY d.id, d.title
HAVING COUNT(DISTINCT c.id) > 1
ORDER BY kategori_sayisi DESC, ortalama_puan DESC, d.title ASC;
```

---

## 6. Haftaya Sınıfta Canlı Sunum Planı (5–7 Dakika)

### Zamanlama Özeti
| Bölüm | Süre | Odak Noktası |
| :--- | :--- | :--- |
| **1. Giriş ve Problem Tanımı** | 1 dk | Projenin amacı ve teknoloji yığını |
| **2. Canlı Uygulama Demosu** | 2.5 dk | Harita, kesişim filtreleme, Auth, puanlama ve izleme listesi |
| **3. Veritabanı Mimarisi ve RLS** | 2 dk | 3NF tablolar, N:M ara tablolar, Trigger ve RLS güvenliği |
| **4. Analitik SQL ve Kapanış** | 1 dk | Örnek `JOIN`/`GROUP BY`/`AVG` sorguları ve soru-cevap |

---

### Adım Adım Konuşma Metni ve Demo Akışı

#### 1. Giriş (0:00 – 1:00)
> *"Merhaba hocam ve arkadaşlar. Bugün Veritabanı Yönetim Sistemleri dersi final projem olan **Atlas Keşif** adlı interaktif belgesel keşif platformunu sunacağım. Amacım, belgeselleri yalnızca düz bir tablo olarak göstermek yerine; coğrafi harita üzerinden keşfedilebilen, çoklu kategori ve arama filtreleriyle daraltılabilen, gerçek kimlik doğrulama ve satır düzeyinde veritabanı güvenliğine sahip bir web uygulaması geliştirmekti. Ön yüzde React, TypeScript ve Tailwind CSS; arka yüzde ise PostgreSQL tabanlı Supabase ve Row Level Security kullandım."*

#### 2. Canlı Demo — Ziyaretçi Deneyimi ve Kesişim Filtreleme (1:00 – 2:30)
- **Ekranda Göster:** Ana sayfadaki dünya haritasını gösterin.
- **Tıkla:** Harita üzerinde bir kıtanın (ör. **Asya** veya **Kuzey Amerika**) üzerine gelip toplam belgesel sayısını gösterin ve tıklayın.
> *"Ziyaretçiler giriş yapmadan haritayı ve 7 kıtaya dağılmış 36 belgeseli özgürce gezebiliyor. Şimdi haritadan bir kıta seçtiğimde liste o bölgeye göre filtreleniyor. Üstüne kategori kapsüllerinden örneğin 'Tarih' veya 'Doğa' seçip arama çubuğuna bir kelime yazdığımda tüm filtreler **VE (kesişim)** mantığıyla aynı anda çalışıyor. Sıralama menüsünden süreye veya puana göre sıralayabiliyoruz."*
- **Tıkla:** Sağ üstteki `36 belgesel` butonuna tıklayıp **İstatistik Panosu**nu açın.
> *"Bu panoda veritabanımızdaki kıta dağılımını, kategori dağılımını ve topluluk puanlarına göre en yüksek puanlı belgeselleri görebiliyoruz."*

#### 3. Canlı Demo — Güvenli Auth, İzleme Listesi ve Puanlama (2:30 – 3:30)
- **Tıkla:** Giriş yapmamışken bir kartın üzerindeki **Listeye Ekle** butonuna basın.
> *"Ziyaretçi olarak izleme listesine ekleme veya puan verme işlemi yapmak istediğimde uygulama beni otomatik olarak Giriş / Kayıt penceresine yönlendiriyor. Burada parolalar hiçbir zaman kendi tablolarımızda açık metin olarak tutulmuyor; doğrudan Supabase Auth ile bcrypt hashleme kullanılıyor."*
- **Giriş Yap:** Önceden açtığınız test hesabıyla giriş yapın.
> *"Giriş yaptığım anda sağ üstte kullanıcı adım ve kişisel izleme listem görünüyor. Bir belgesel detayına girip 1–5 yıldız puanı verdiğimde hem kendi puanım `user_ratings` tablosuna kaydediliyor hem de topluluk ortalaması güncelleniyor. Ayrıca altta ortak bölge ve kategorilere göre önerilen benzer belgeselleri ve YouTube fragman arama bağlantısını görebiliyoruz."*

#### 4. Veritabanı Mimarisi, N:M İlişkiler ve RLS Güvenliği (3:30 – 5:30)
- **Ekranda Göster:** Supabase SQL Editor veya `database/schema.sql` içindeki ER/tablo tanımlarını gösterin.
> *"Veritabanı tarafında 3. Normal Form'a uygun 8 ana ve ara tablo tasarladım. Bir belgesel birden fazla kıtayı veya kategoriyi kapsayabildiği için `documentary_categories` ve `documentary_regions` adında birleşik birincil anahtarlı iki çoka-çok ara tablo kullandım. Kullanıcı kayıt olduğunda `auth.users` üzerindeki PostgreSQL trigger'ı `profiles` tablosuna otomatik kayıt atıyor."*
> *"Güvenlik için tüm tablolarda Row Level Security (RLS) aktif. Katalog tabloları herkese yalnızca okunabilirken, `watchlist` ve `user_ratings` tablolarında `auth.uid() = user_id` kuralı var; yani hiçbir kullanıcı başkasının listesini veya oyununu göremiyor ya da silemiyor. Topluluk ortalamalarını ise bireysel oyları ifşa etmeyen bir `SECURITY DEFINER` SQL fonksiyonuyla hesaplıyoruz."*

#### 5. Analitik SQL Sorguları ve Kapanış (5:30 – 6:30)
- **Ekranda Göster:** Supabase SQL Editor'de `database/schema.sql` sonundaki 4 analitik sorgudan birini (ör. Kıtalara göre dağılım ve ortalama puan sorgusunu) çalıştırıp çıktıyı gösterin.
> *"Son olarak rapor için `JOIN`, `GROUP BY`, `HAVING` ve `AVG` içeren 4 analitik sorgu hazırladım. Örneğin bu sorgu kıtalara göre belgesel sayısını, ortalama süresini ve topluluk puan ortalamasını tek seferde raporluyor. Dinlediğiniz için teşekkür ederim, sorularınızı alabilirim."*
