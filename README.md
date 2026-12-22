# Atlas Keşif — İnteraktif Belgesel Keşif Platformu

**Atlas Keşif**, kullanıcıların etkileşimli bir dünya haritası üzerinden tüm kıtalardaki belgeselleri keşfedebildiği, çoklu kategori ve arama filtrelerini kesişim (VE) mantığıyla birleştirebildiği, güvenli kullanıcı oturumu ile kişisel izleme listesi oluşturabildiği ve topluluk puanlamasına katılabildiği tam yığın (full-stack) bir web uygulamasıdır.

Bu proje, **Veritabanı Yönetim Sistemleri** dersi final projesi ve yazılım mühendisliği portfolyosu standartlarına uygun olarak **3. Normal Form (3NF)** ilişkisel veritabanı tasarımı, **çoka-çok (Many-to-Many)** ara tablolar, **Row Level Security (RLS)** güvenlik katmanı ve **Supabase Auth** kimlik doğrulama altyapısı ile geliştirilmiştir.

---

## Öne Çıkan Özellikler

- **İnteraktif Dünya Haritası (`d3-geo` + `world-atlas`)**: 7 kıtayı (Avrupa, Asya, Afrika, Kuzey Amerika, Güney Amerika, Okyanusya, Antarktika) kapsayan vektörel harita; kıta üzerine gelindiğinde belgesel sayısını gösterir ve tıklandığında anında filtreler.
- **Kesişen Filtreleme (VE Mantığı) ve Sıralama**:
  - Haritadan seçilen kıta/bölge, kategori butonları (`Tarih`, `Kültür`, `Coğrafya`, `Doğa`, `Bilim`), **İzleme Listem** sekmesi ve canlı arama çubuğu aynı anda kesişim mantığıyla çalışır.
  - **En Yüksek Puan**, **En Yeni** ve **Süreye Göre** sıralama seçenekleri ile tek tıkla **Filtreleri Sıfırla** kontrolü sunar.
- **Güvenli Kullanıcı Girişi ve Yetkilendirme (Supabase Auth)**:
  - `signUp`, `signInWithPassword` ve `signOut` akışları doğrudan Supabase Auth üzerinden çalışır; parolalar uygulama tablolarında açık metin olarak **asla** tutulmaz.
  - Ziyaretçiler giriş yapmadan haritayı ve belgeselleri gezebilir; ancak **İzleme Listesine Ekle**, **İzleme Listem** veya **Yıldız Puanı** işlemlerine tıklandığında giriş yapmamışsa Giriş/Kayıt penceresi otomatik açılır ve giriş sonrası bekleyen işlem otomatik tamamlanır.
- **Zengin Belgesel Detay Penceresi (Modal)**:
  - Topluluk ortalama puanı + kullanıcının kendi 1–5 yıldız puanı,
  - Kişisel izleme listesi yönetimi,
  - Belgesel adını doğrudan YouTube'da aratan işlevsel **Fragmanı Oynat** butonu,
  - Ortak bölge ve kategorilere göre dinamik önerilen **Aynı Bölge / Kategorideki Benzer Belgeseller** bölümü.
- **Koleksiyon İstatistik Panosu**:
  - Sağ üstteki toplam belgesel sayacına tıklandığında kıtalara göre dağılım (enlem/boylam koordinatlarıyla), kategorilere göre dağılım ve **En Yüksek Puanlı Belgeseller** liderlik tablosu açılır.

---

## Teknoloji Yığını ve Mimari

| Katman | Teknoloji |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 5 |
| **Stil & İkonlar** | Tailwind CSS 3, Lucide React |
| **Harita & Coğrafi Veri** | `d3-geo`, `topojson-client`, `world-atlas` |
| **Backend & Veritabanı** | Supabase (PostgreSQL 15+, PostgREST API, RPC) |
| **Kimlik Doğrulama & Güvenlik** | Supabase Auth (JWT + bcrypt), PostgreSQL Row Level Security (RLS) |

```text
Moonlight/
├── database/
│   └── schema.sql            # Tek parça DDL + Trigger + RLS + 36 belgesel seed + 4 analitik SQL sorgusu
├── src/
│   ├── components/
│   │   ├── AuthModal.tsx     # Giriş Yap / Kayıt Ol penceresi (Supabase Auth)
│   │   ├── CategoryFilter.tsx# 5 kategori + kişisel İzleme Listem filtresi
│   │   ├── DocumentaryCard.tsx
│   │   ├── DocumentaryModal.tsx # Topluluk + kişisel puan, YouTube fragman, benzer belgeseller
│   │   ├── StatsModal.tsx    # Kıta/kategori dağılımları ve en yüksek puanlılar
│   │   └── WorldMap.tsx      # d3-geo Natural Earth interaktif kıta haritası
│   ├── lib/
│   │   ├── api.ts            # İlişkisel sorgular, RPC topluluk istatistikleri ve kullanıcı CRUD
│   │   └── supabase.ts       # Supabase istemci yapılandırması
│   ├── types.ts              # Katı TypeScript veri modelleri
│   └── App.tsx               # Ana uygulama, oturum yaşam döngüsü ve kesişim filtreleme
├── .env.example              # Ortam değişkeni şablonu
├── .gitignore                # .env ve derleme çıktıları hariç tutulur
└── README.md
```

---

## İlişkisel Veritabanı Tasarımı (ER Diyagramı)

Veritabanı şeması [database/schema.sql](database/schema.sql) dosyasında tanımlıdır. Çoklu kategori ve çoklu bölge desteği için iki adet **çoka-çok (Many-to-Many)** ara tablo (`documentary_categories` ve `documentary_regions`) kullanılmıştır. Kullanıcı kayıt olduğunda `auth.users` üzerindeki `on_auth_user_created` PostgreSQL tetikleyicisi otomatik olarak `public.profiles` kaydını oluşturur.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 (trigger)"
    AUTH_USERS ||--o{ WATCHLIST : "1:N"
    AUTH_USERS ||--o{ USER_RATINGS : "1:N"

    DOCUMENTARIES ||--o{ DOCUMENTARY_CATEGORIES : "1:N"
    CATEGORIES ||--o{ DOCUMENTARY_CATEGORIES : "1:N"

    DOCUMENTARIES ||--o{ DOCUMENTARY_REGIONS : "1:N"
    REGIONS ||--o{ DOCUMENTARY_REGIONS : "1:N"

    DOCUMENTARIES ||--o{ WATCHLIST : "1:N"
    DOCUMENTARIES ||--o{ USER_RATINGS : "1:N"

    PROFILES {
        uuid id PK
        text username UK
        timestamptz created_at
    }
    REGIONS {
        serial id PK
        text name UK
        text continent
        numeric latitude
        numeric longitude
    }
    DOCUMENTARIES {
        serial id PK
        text title
        text description
        integer release_year
        integer duration_minutes
        text image_url
    }
    CATEGORIES {
        serial id PK
        text name UK
    }
    DOCUMENTARY_CATEGORIES {
        integer documentary_id PK, FK
        integer category_id PK, FK
    }
    DOCUMENTARY_REGIONS {
        integer documentary_id PK, FK
        integer region_id PK, FK
    }
    WATCHLIST {
        serial id PK
        uuid user_id FK
        integer documentary_id FK
        timestamptz created_at
    }
    USER_RATINGS {
        serial id PK
        uuid user_id FK
        integer documentary_id FK
        integer rating
        timestamptz created_at
    }
```

### Tablo Özeti

- **`profiles`**: `auth.users(id)` ile birebir eşleşen kullanıcı profilleri (`id`, `username`, `created_at`).
- **`regions`**: 7 kıta/bölge ve merkez koordinatları (`id`, `name`, `continent`, `latitude`, `longitude`).
- **`documentaries`**: 36 örnek belgesel kaydı (`id`, `title`, `description`, `release_year`, `duration_minutes`, `image_url`).
- **`categories`**: 5 temel kategori (`Tarih`, `Kültür`, `Coğrafya`, `Doğa`, `Bilim`).
- **`documentary_categories` & `documentary_regions`**: Birleşik birincil anahtarlı (`PRIMARY KEY`) çoka-çok ilişki tabloları (`ON DELETE CASCADE`).
- **`watchlist` & `user_ratings`**: `UNIQUE (user_id, documentary_id)` kısıtı ve `CHECK (rating BETWEEN 1 AND 5)` doğrulamasıyla kullanıcıya özel etkileşim tabloları.

---

## Güvenlik ve Row Level Security (RLS) Katmanı

Tüm tablolarda `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` aktiftir:

| Tablo | `SELECT` | `INSERT` / `UPDATE` / `DELETE` |
| :--- | :--- | :--- |
| `documentaries`, `categories`, `regions`, `documentary_categories`, `documentary_regions` | Herkese açık (`anon`, `authenticated`) | Kapalı (salt okunur katalog) |
| `profiles` | Yalnızca `auth.uid() = id` | Yalnızca `auth.uid() = id` |
| `watchlist` | Yalnızca `auth.uid() = user_id` | Yalnızca `auth.uid() = user_id` |
| `user_ratings` | Yalnızca `auth.uid() = user_id` | Yalnızca `auth.uid() = user_id` |

- **Anonim Topluluk Puan Agregasyonu**: Bireysel oy satırları `auth.uid() = user_id` politikası ile gizli tutulurken, `public.get_documentary_rating_stats()` adlı `SECURITY DEFINER` SQL fonksiyonu kullanıcı kimliklerini ifşa etmeden yalnızca belgesel bazında `AVG(rating)` ve `COUNT(*)` istatistiklerini döndürür.
- **Ortam Değişkeni Güvenliği**: `.env` dosyası `.gitignore` içinde yer alır; API anahtarları kaynak kod deposuna dahil edilmez.

---

## Analitik SQL Sorguları

[database/schema.sql](database/schema.sql) dosyasının sonunda ders değerlendirmesi için `JOIN`, `LEFT JOIN`, `GROUP BY`, `HAVING`, `AVG`, `COUNT` ve `STRING_AGG` içeren 4 adet hazır analitik sorgu yer almaktadır:

1. Kıtalara göre belgesel sayısı, ortalama süre ve topluluk ortalama puanı
2. Kategorilere göre belgesel dağılımı, en yeni yapım yılı ve ortalama puan
3. En yüksek puanlı ve izleme listelerine en çok eklenen ilk 10 belgesel
4. Birden fazla kategoriye sahip çok disiplinli belgeseller ve ortalama puanları

---

## Ekran Görüntüleri

> Aşağıdaki görsel alanlarını projenin canlı ekran görüntüleriyle (`docs/screenshots/` altına ekleyerek) güncelleyebilirsiniz.

| İnteraktif Dünya Haritası & Kesişim Filtreleri | Belgesel Detay, Puanlama & Benzer Öneriler |
| :---: | :---: |
| ![Ana Sayfa ve Dünya Haritası](docs/screenshots/home-map.png) | ![Belgesel Detay Modalı](docs/screenshots/documentary-modal.png) |

| Güvenli Giriş / Kayıt (Supabase Auth) | Koleksiyon İstatistik Panosu |
| :---: | :---: |
| ![Giriş ve Kayıt Modalı](docs/screenshots/auth-modal.png) | ![İstatistik Panosu](docs/screenshots/stats-modal.png) |

---

## Yerel Kurulum Adımları

### 1. Depoyu Klonlayın ve Bağımlılıkları Kurun

```bash
git clone https://github.com/<kullanici-adiniz>/atlas-kesif.git
cd atlas-kesif
npm install
```

### 2. Ortam Değişkenlerini Yapılandırın

`.env.example` dosyasını kopyalayarak `.env` dosyasını oluşturun ve kendi Supabase proje bilgilerinizi girin:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Supabase Veritabanını Kurun

1. [Supabase Dashboard](https://supabase.com/dashboard) üzerinden projenizi açın.
2. Sol menüden **SQL Editor** ekranına gidin.
3. `database/schema.sql` dosyasının içeriğini yapıştırıp **Run** butonuna tıklayın.
4. *(İsteğe bağlı — hızlı test için)* **Authentication → Providers → Email** bölümünden "Confirm email" seçeneğini ihtiyacınıza göre yönetin.

### 4. Uygulamayı Çalıştırın

```bash
# Geliştirme sunucusu
npm run dev

# Tip kontrolü
npm run typecheck

# Üretim derlemesi
npm run build
```

---

## Lisans

Bu proje eğitim ve portfolyo amaçlı geliştirilmiştir.
