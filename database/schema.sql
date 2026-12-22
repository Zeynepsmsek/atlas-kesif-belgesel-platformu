-- ============================================================================
-- ATLAS KESIF — ILISKISEL VERITABANI SEMASI, RLS GUVENLIGI VE ORNEK VERILER
-- ============================================================================
-- Veritabani Yonetim Sistemleri Final Projesi
-- Platform : PostgreSQL 15+ / Supabase (Auth + Row Level Security)
-- Kullanim : Supabase Dashboard -> SQL Editor icinde tek seferde calistirin.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0) TEMIZLIK (Idempotent Kurulum)
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.get_documentary_rating_stats() CASCADE;

DROP TABLE IF EXISTS
  public.documentary_categories,
  public.documentary_regions,
  public.watchlist,
  public.user_ratings,
  public.documentaries,
  public.categories,
  public.regions,
  public.profiles,
  public.belgesel_kategori,
  public.belgesel_bolge,
  public.izleme_listesi,
  public.puanlama,
  public.belgesel,
  public.kategori,
  public.ulke,
  public.bolge
CASCADE;

-- ----------------------------------------------------------------------------
-- 1) ANA TABLOLAR (3NF Normalizasyon)
-- ----------------------------------------------------------------------------

-- Kullanici profilleri (parolalar Supabase Auth auth.users tablosunda hashli tutulur)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cografi bolgeler / kitalar ve merkez koordinatlari
CREATE TABLE public.regions (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  continent TEXT NOT NULL,
  latitude NUMERIC(9, 4) NOT NULL,
  longitude NUMERIC(9, 4) NOT NULL
);

-- Belgeseller ana tablosu
CREATE TABLE public.documentaries (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  release_year INTEGER NOT NULL CHECK (release_year BETWEEN 1900 AND 2100),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  image_url TEXT NOT NULL,
  video_url TEXT
);

-- Belgesel kategorileri
CREATE TABLE public.categories (
  id SERIAL PRIMARY KEY,
  name TEXT UNIQUE NOT NULL
);

-- ----------------------------------------------------------------------------
-- 2) COKA-COK (MANY-TO-MANY) ILISKI TABLOLARI
-- ----------------------------------------------------------------------------

-- Bir belgesel birden fazla kategoriye, bir kategori birden fazla belgesele ait olabilir
CREATE TABLE public.documentary_categories (
  documentary_id INTEGER NOT NULL REFERENCES public.documentaries(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  PRIMARY KEY (documentary_id, category_id)
);

-- Bir belgesel birden fazla bolgeyi, bir bolge birden fazla belgeseli kapsayabilir
CREATE TABLE public.documentary_regions (
  documentary_id INTEGER NOT NULL REFERENCES public.documentaries(id) ON DELETE CASCADE,
  region_id INTEGER NOT NULL REFERENCES public.regions(id) ON DELETE CASCADE,
  PRIMARY KEY (documentary_id, region_id)
);

-- ----------------------------------------------------------------------------
-- 3) KULLANICIYA OZEL TABLOLAR (auth.users Referansli)
-- ----------------------------------------------------------------------------

-- Kisisel izleme listesi
CREATE TABLE public.watchlist (
  id SERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  documentary_id INTEGER NOT NULL REFERENCES public.documentaries(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, documentary_id)
);

-- Kullanici 1-5 yildiz puanlamalari
CREATE TABLE public.user_ratings (
  id SERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  documentary_id INTEGER NOT NULL REFERENCES public.documentaries(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, documentary_id)
);

-- Sorgu ve JOIN performansi icin indeksler
CREATE INDEX idx_documentary_categories_category_id ON public.documentary_categories(category_id);
CREATE INDEX idx_documentary_regions_region_id ON public.documentary_regions(region_id);
CREATE INDEX idx_watchlist_user_id ON public.watchlist(user_id);
CREATE INDEX idx_watchlist_documentary_id ON public.watchlist(documentary_id);
CREATE INDEX idx_user_ratings_user_id ON public.user_ratings(user_id);
CREATE INDEX idx_user_ratings_documentary_id ON public.user_ratings(documentary_id);

-- ----------------------------------------------------------------------------
-- 4) AUTH TETIKLEYICISI (Yeni Kayit Aninda Otomatik Profile Olusturma)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base_username TEXT;
BEGIN
  base_username := NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'username', '')), '');
  IF base_username IS NULL THEN
    base_username := split_part(COALESCE(NEW.email, NEW.id::text), '@', 1);
  END IF;

  INSERT INTO public.profiles (id, username)
  VALUES (NEW.id, base_username)
  ON CONFLICT (id) DO UPDATE
    SET username = EXCLUDED.username;

  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    INSERT INTO public.profiles (id, username)
    VALUES (NEW.id, base_username || '_' || substr(NEW.id::text, 1, 6))
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 5) TOPLULUK PUAN ORTALAMASI FONKSIYONU (Anonim & Guvenli Agregasyon)
-- ----------------------------------------------------------------------------
-- Bireysel user_ratings satirlari RLS ile korunurken, topluluk ortalama puanlari
-- kullanici kimligi ifsa edilmeden guvenli sekilde hesaplanir.

CREATE OR REPLACE FUNCTION public.get_documentary_rating_stats()
RETURNS TABLE (
  documentary_id INTEGER,
  avg_rating NUMERIC(3, 2),
  rating_count BIGINT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    ur.documentary_id,
    ROUND(AVG(ur.rating)::numeric, 2) AS avg_rating,
    COUNT(*)::bigint AS rating_count
  FROM public.user_ratings ur
  GROUP BY ur.documentary_id;
$$;

-- ----------------------------------------------------------------------------
-- 6) ROW LEVEL SECURITY (RLS) POLITIKALARI VE YETKILER
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documentaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documentary_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documentary_regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watchlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_ratings ENABLE ROW LEVEL SECURITY;

-- Rol yetkileri
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.regions, public.documentaries, public.categories,
  public.documentary_categories, public.documentary_regions TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.watchlist, public.user_ratings TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.watchlist_id_seq, public.user_ratings_id_seq TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_documentary_rating_stats() TO anon, authenticated;

-- Katalog tablolari: Herkese acik okunabilir (salt okunur)
CREATE POLICY "Public read regions"
  ON public.regions FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read documentaries"
  ON public.documentaries FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read categories"
  ON public.categories FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read documentary_categories"
  ON public.documentary_categories FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read documentary_regions"
  ON public.documentary_regions FOR SELECT TO anon, authenticated USING (true);

-- Profiles: Her kullanici yalnizca kendi profilini gorebilir ve guncelleyebilir
CREATE POLICY "Users read own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Watchlist: Her kullanici yalnizca kendi user_id kayitlarini yonetebilir
CREATE POLICY "Users select own watchlist"
  ON public.watchlist FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own watchlist"
  ON public.watchlist FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own watchlist"
  ON public.watchlist FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own watchlist"
  ON public.watchlist FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- User Ratings: Her kullanici yalnizca kendi user_id puanlarini yonetebilir
CREATE POLICY "Users select own ratings"
  ON public.user_ratings FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own ratings"
  ON public.user_ratings FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users update own ratings"
  ON public.user_ratings FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own ratings"
  ON public.user_ratings FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 7) ORNEK VERILER (7 Kita, 5 Kategori, 36 Belgesel ve Coka-Cok Iliskiler)
-- ----------------------------------------------------------------------------

-- 7 Kita / Bolge (gercek merkez enlem & boylam degerleriyle)
INSERT INTO public.regions (name, continent, latitude, longitude) VALUES
  ('Avrupa', 'Avrupa', 54.5260, 15.2551),
  ('Asya', 'Asya', 34.0479, 100.6197),
  ('Afrika', 'Afrika', -8.7832, 34.5085),
  ('Kuzey Amerika', 'Kuzey Amerika', 48.1667, -100.1667),
  ('Güney Amerika', 'Güney Amerika', -14.2350, -51.9253),
  ('Okyanusya', 'Okyanusya', -25.2744, 133.7751),
  ('Antarktika', 'Antarktika', -82.8628, 135.0000);

-- 5 Temel Kategori
INSERT INTO public.categories (name) VALUES
  ('Tarih'),
  ('Kültür'),
  ('Coğrafya'),
  ('Doğa'),
  ('Bilim');

-- 36 Belgesel (tum kitalari dengeli kapsayan koleksiyon, oEmbed ile dogrulanmis video_url)
INSERT INTO public.documentaries (id, title, description, release_year, duration_minutes, image_url, video_url) VALUES
  (1,  'Antik Yunan İmparatorluğu', 'Yunanistan yarımadasında Antik Yunan medeniyetinin yükselişini, felsefenin ve demokrasinin doğuşunu keşfedin.', 2023, 52, 'https://images.pexels.com/photos/38440456/pexels-photo-38440456.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=6bDrYTXQLu8'),
  (2,  'Roma''nın İzlerinde', 'İtalya''dan Avrupa''nın dört bir yanına uzanan Roma İmparatorluğu''nun mimari ve hukuki mirası.', 2022, 48, 'https://images.pexels.com/photos/29583850/pexels-photo-29583850.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=VelFkGje-Tw'),
  (3,  'Anadolu''nun Kayıp Şehirleri', 'Türkiye''nin doğusu ve batısı arasında binlerce yıllık Anadolu medeniyetlerinin gizemli kalıntıları.', 2024, 60, 'https://images.pexels.com/photos/18237167/pexels-photo-18237167.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=fr0m7Wsp5oU'),
  (4,  'Taş Devri Mimarisi', 'İngiltere ve Kuzey Avrupa''daki en eski megalitik taş yapıların mühendislik sırları.', 2021, 45, 'https://images.pexels.com/photos/28243405/pexels-photo-28243405.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=OU9G7R5GxAg'),
  (5,  'Renklerin Dansı: Geleneksel Festivaller', 'Asya kıtasının canlı, ritüel dolu ve yüzlerce yıllık festival geleneklerine derin bir bakış.', 2023, 55, 'https://images.pexels.com/photos/25130492/pexels-photo-25130492.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=8OogRuRESpg'),
  (6,  'Afrika Ritimleri', 'Afrika müzik ve dans geleneklerinin kıtanın topluluk hafızasındaki kalbine yolculuk.', 2022, 50, 'https://images.pexels.com/photos/34728322/pexels-photo-34728322.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=1_6PpmDNczg'),
  (7,  'Sokak Müzisyenleri', 'Avrupa şehirlerinin tarihi meydanlarında yaşayan sokak müziği kültürü ve sanatçıları.', 2024, 42, 'https://images.pexels.com/photos/32701414/pexels-photo-32701414.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=Qk2OfONuQfg'),
  (8,  'Nijerya''nın Kutlamaları', 'Nijerya''nın renkli geleneksel kıyafetleri, el sanatları ve müzik dolu bölgesel şenlikleri.', 2023, 58, 'https://images.pexels.com/photos/31704103/pexels-photo-31704103.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=hZdyHiEp-j8'),
  (9,  'Alplerin Gölgesinde', 'Avrupa''nın en görkemli sıradağlarının buzul vadileri, dağ köyleri ve dramatik manzaraları.', 2024, 47, 'https://images.pexels.com/photos/675257/pexels-photo-675257.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=qxn0MLhH2vE'),
  (10, 'Fırtınalı Zirveler', 'Bulutların ötesindeki yüksek Avrupa dağ geçitlerinin ve sert ikliminin epik hikayesi.', 2022, 43, 'https://images.pexels.com/photos/25365022/pexels-photo-25365022.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=a9mfcDyvAds'),
  (11, 'Karlı Zirveler: Himalayalar', 'Nepal ve Asya''nın karla kaplı görkemli Himalaya dağ sıralarının sessiz ve zorlu coğrafyası.', 2023, 51, 'https://images.pexels.com/photos/28352783/pexels-photo-28352783.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=Z2ofJtxwweI'),
  (12, 'Namib Çölü''nün Kumları', 'Namibya çölünün devasa altın kumullarının ve zorlu çöl ekosisteminin nefes kesen manzaraları.', 2024, 46, 'https://images.pexels.com/photos/35972428/pexels-photo-35972428.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=rZE4jNli1q0'),
  (13, 'Savana Krallığı', 'Kenya savanasında yaşayan vahşi hayvanların avlanma stratejileri ve mevsimsel dengesi.', 2023, 54, 'https://images.pexels.com/photos/19281386/pexels-photo-19281386.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=KuGC_-Q5o-M'),
  (14, 'Zürafaların Dünyası', 'Tanzanya ovalarında zürafaların zarif yaşamına ve sürü iletişimine yakından bilimsel bir bakış.', 2022, 40, 'https://images.pexels.com/photos/19647165/pexels-photo-19647165.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=3-QqmQ_MIe4'),
  (15, 'Savannanın Çizgileri', 'Zebraların Doğu Afrika savanasındaki büyük göç yolculuğu ve hayatta kalma mücadelesi.', 2024, 49, 'https://images.pexels.com/photos/13098880/pexels-photo-13098880.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=AACxwpPHppY'),
  (16, 'Samanyolu''nun Sırları', 'Kuzey Amerika ve Avrupa gözlemevlerinden galaksimizin derinliklerine yapılan astronomik keşif yolculuğu.', 2024, 62, 'https://images.pexels.com/photos/34764650/pexels-photo-34764650.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=LQ5WxGasrsA'),
  (17, 'Yıldızların Ötesinde', 'Modern teleskopların gözünden gece gökyüzünün, bulutsuların ve uzak galaksilerin görkemi.', 2023, 57, 'https://images.pexels.com/photos/1341279/pexels-photo-1341279.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=uSMGENDH_QI'),
  (18, 'Okyanusun Derinlikleri', 'Okyanusya sularındaki yunusların, balinaların ve derin deniz ekosisteminin gizemli hikayesi.', 2024, 56, 'https://images.pexels.com/photos/27768664/pexels-photo-27768664.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=kAphgHhlteM'),
  (19, 'Mavi Suların Altında', 'Pasifik ve Okyanusya derinliklerindeki vatozlar, resifler ve renkli deniz canlıları.', 2022, 44, 'https://images.pexels.com/photos/7169288/pexels-photo-7169288.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=ENyw7y2gdWU'),
  (20, 'Tapınakların Sessizliği', 'Uzak Doğu ve Güneydoğu Asya tapınaklarının manevi atmosferi ve yüzyıllık mimari zarafeti.', 2023, 53, 'https://images.pexels.com/photos/35933150/pexels-photo-35933150.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=Ra-2a7wX8_g'),
  (21, 'Çin''in Ahşap Sanatı', 'Çin''in tarihi tapınaklarındaki çivisiz ahşap işçiliğinin eşsiz ustalık ve tarih detayları.', 2021, 41, 'https://images.pexels.com/photos/32762553/pexels-photo-32762553.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=MUGqmfL1flE'),
  (22, 'Bangkok''un Altın Çatıları', 'Tayland tapınaklarının görkemli altın çatı mimarisi ve yaşayan şehir kültürü.', 2024, 50, 'https://images.pexels.com/photos/30882228/pexels-photo-30882228.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=xC4h7SA6sBc'),
  (23, 'Atacama: Çölün Gece Yüzü', 'Güney Amerika''daki dünyanın en kurak çölünün kumulları ve gökyüzü gözlemleri için eşsiz atmosferi.', 2023, 45, 'https://images.pexels.com/photos/28638835/pexels-photo-28638835.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=vnAUwKNgVa4'),
  (24, 'Denizaltı Dünyası', 'Avustralya ve Okyanusya sularındaki biyolüminesans canlılar ve neon renkli deniz anemonları.', 2022, 38, 'https://images.pexels.com/photos/7186219/pexels-photo-7186219.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=pZsRVJyJ9CU'),
  (25, 'Büyük Kanyonun Katmanları', 'ABD''deki Büyük Kanyon''un milyonlarca yılda oluşan renkli jeolojik kaya katmanları ve uçsuz bucaksız manzarası.', 2023, 52, 'https://images.pexels.com/photos/13641027/pexels-photo-13641027.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=WfXRTZdyIe0'),
  (26, 'Maya Uygarlığının İzleri', 'Meksika''daki Chichén Itzá ve Palenque şehirlerinde Maya medeniyetinin astronomi ve tapınak mirası.', 2022, 58, 'https://images.pexels.com/photos/28121872/pexels-photo-28121872.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=AVCeDfhUHYE'),
  (27, 'Yellowstone''un Vahşi Hayatı', 'ABD''nin Yellowstone Ulusal Parkı''nda bizonların, kurtların ve jeotermal doğanın serbest yaşamı.', 2024, 49, 'https://images.pexels.com/photos/8357202/pexels-photo-8357202.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=jl9iaXQY8sw'),
  (28, 'Kayalık Dağların Efsanesi', 'Kuzey Amerika''nın Kayalık Dağları''nda karla kaplı zirvelerin ve alpin vadilerin mevsimsel dönüşümü.', 2023, 45, 'https://images.pexels.com/photos/34358939/pexels-photo-34358939.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=Th2zIZwKL1Y'),
  (29, 'Amazon''un Gizli Dünyası', 'Brezilya''daki Amazon yağmur ormanlarının derinliklerinde gizli nehirler ve endemik canlı türleri.', 2024, 61, 'https://images.pexels.com/photos/17025853/pexels-photo-17025853.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=kLVsv7HvcOI'),
  (30, 'Machu Picchu: Bulutların Kenti', 'Peru''nun And Dağları''nda, bulutların üzerindeki İnka kenti Machu Picchu''nun mühendislik sırları.', 2022, 55, 'https://images.pexels.com/photos/37885473/pexels-photo-37885473.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=cnMa-Sm9H4k'),
  (31, 'Patagonya''nın Buzulları', 'Arjantin ve Şili''nin Patagonya bölgesinde dev buzulların ve karlı And zirvelerinin dramatik güzelliği.', 2023, 50, 'https://images.pexels.com/photos/21918410/pexels-photo-21918410.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=P7Mjyl2AReU'),
  (32, 'Büyük Set Resifi', 'Avustralya''nın Büyük Set Resifi''nde renkli mercanlar ve binlerce deniz canlısının hassas ekosistemi.', 2024, 57, 'https://images.pexels.com/photos/34492256/pexels-photo-34492256.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=6erx-iRIC-8'),
  (33, 'Kızıl Çölün Kalbi', 'Avustralya''nın Outback çölünde kızıl toprağın, kaya oluşumlarının ve yerli kültürünün hikayesi.', 2023, 47, 'https://images.pexels.com/photos/32915493/pexels-photo-32915493.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=p3amfhR59go'),
  (34, 'Buzulların Diyarında', 'Antarktika''nın dev buzulları, masmavi fiyortları ve kutup ışığının buz kütleleriyle dansı.', 2023, 54, 'https://images.pexels.com/photos/40929480/pexels-photo-40929480.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=rplG42457-I'),
  (35, 'İmparator Penguenler', 'Antarktika''nın eksi elli dereceye varan kışında imparator penguenlerin olağanüstü hayatta kalma mücadelesi.', 2022, 59, 'https://images.pexels.com/photos/46235/emperor-penguins-antarctic-life-animal-46235.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=IPiIquWn6J8'),
  (36, 'Kutup Buzunun Sırrı', 'Antarktika''daki bilim insanları, binlerce yıllık buz çekirdeklerinde Dünya''nın iklim hafızasını çözüyor.', 2024, 48, 'https://images.pexels.com/photos/20558234/pexels-photo-20558234.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', 'https://www.youtube.com/watch?v=MOYB7LdUUQI');

-- Serial sayacini mevcut en yuksek ID'ye hizala
SELECT setval(
  pg_get_serial_sequence('public.documentaries', 'id'),
  (SELECT COALESCE(MAX(id), 1) FROM public.documentaries)
);

-- COKA-COK: Belgesel <-> Kategori Iliskileri (coklu kategori dahil)
INSERT INTO public.documentary_categories (documentary_id, category_id)
SELECT v.doc_id, c.id
FROM (VALUES
  -- Ana kategoriler (36 belgesel)
  (1,  'Tarih'),    (1,  'Kültür'),
  (2,  'Tarih'),    (2,  'Kültür'),
  (3,  'Tarih'),    (3,  'Kültür'),
  (4,  'Tarih'),    (4,  'Bilim'),
  (5,  'Kültür'),
  (6,  'Kültür'),
  (7,  'Kültür'),
  (8,  'Kültür'),
  (9,  'Coğrafya'), (9,  'Doğa'),
  (10, 'Coğrafya'),
  (11, 'Coğrafya'), (11, 'Doğa'),
  (12, 'Coğrafya'), (12, 'Doğa'),
  (13, 'Doğa'),
  (14, 'Doğa'),     (14, 'Bilim'),
  (15, 'Doğa'),
  (16, 'Bilim'),
  (17, 'Bilim'),
  (18, 'Doğa'),     (18, 'Bilim'),
  (19, 'Doğa'),
  (20, 'Kültür'),   (20, 'Tarih'),
  (21, 'Kültür'),   (21, 'Tarih'),
  (22, 'Kültür'),
  (23, 'Coğrafya'), (23, 'Bilim'),
  (24, 'Doğa'),     (24, 'Bilim'),
  (25, 'Coğrafya'), (25, 'Bilim'),
  (26, 'Tarih'),    (26, 'Kültür'),
  (27, 'Doğa'),     (27, 'Coğrafya'),
  (28, 'Coğrafya'), (28, 'Doğa'),
  (29, 'Doğa'),     (29, 'Coğrafya'),
  (30, 'Tarih'),    (30, 'Coğrafya'),
  (31, 'Coğrafya'), (31, 'Doğa'),
  (32, 'Doğa'),     (32, 'Bilim'),
  (33, 'Coğrafya'), (33, 'Kültür'),
  (34, 'Coğrafya'), (34, 'Doğa'),
  (35, 'Doğa'),
  (36, 'Bilim'),    (36, 'Coğrafya')
) AS v(doc_id, cat_name)
JOIN public.categories c ON c.name = v.cat_name
ON CONFLICT DO NOTHING;

-- COKA-COK: Belgesel <-> Bolge Iliskileri (7 kitaya dengeli dagilim + kitalararasi belgeseller)
INSERT INTO public.documentary_regions (documentary_id, region_id)
SELECT v.doc_id, r.id
FROM (VALUES
  -- Avrupa
  (1,  'Avrupa'), (2,  'Avrupa'), (4,  'Avrupa'), (7,  'Avrupa'),
  (9,  'Avrupa'), (10, 'Avrupa'),
  -- Asya
  (3,  'Asya'),   (5,  'Asya'),   (11, 'Asya'),
  (20, 'Asya'),   (21, 'Asya'),   (22, 'Asya'),
  -- Afrika
  (6,  'Afrika'), (8,  'Afrika'), (12, 'Afrika'),
  (13, 'Afrika'), (14, 'Afrika'), (15, 'Afrika'),
  -- Kuzey Amerika
  (16, 'Kuzey Amerika'), (17, 'Kuzey Amerika'), (25, 'Kuzey Amerika'),
  (26, 'Kuzey Amerika'), (27, 'Kuzey Amerika'), (28, 'Kuzey Amerika'),
  -- Guney Amerika
  (23, 'Güney Amerika'), (29, 'Güney Amerika'),
  (30, 'Güney Amerika'), (31, 'Güney Amerika'),
  -- Okyanusya
  (18, 'Okyanusya'), (19, 'Okyanusya'), (24, 'Okyanusya'),
  (32, 'Okyanusya'), (33, 'Okyanusya'),
  -- Antarktika
  (34, 'Antarktika'), (35, 'Antarktika'), (36, 'Antarktika'),
  -- Coka-cok ornegi: birden fazla bolgeyi kapsayan kitalararasi belgeseller
  (3,  'Avrupa'),        -- Anadolu hem Asya hem Avrupa koprusu
  (16, 'Avrupa'),        -- Samanyolu gozlemevleri Kuzey Amerika & Avrupa
  (17, 'Güney Amerika')  -- Yildizlarin Otesinde Kuzey & Guney Amerika gozlemevleri
) AS v(doc_id, region_name)
JOIN public.regions r ON r.name = v.region_name
ON CONFLICT DO NOTHING;


-- ============================================================================
-- 8) ANALITIK SQL SORGULARI (VERITABANI DERSI DEGERLENDIRME ORNEKLERI)
-- Asagidaki 4 sorguyu SQL Editor'de ayri ayri secip calistirabilirsiniz.
-- ============================================================================

/*
-- SORGU 1: Kitalara gore belgesel sayisi, ortalama sure ve topluluk ortalama puani
-- Kullanilan yapilar: INNER JOIN, LEFT JOIN, GROUP BY, COUNT(DISTINCT), AVG, ROUND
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

-- SORGU 2: Kategorilere gore belgesel dagilimi, en yeni yapim yili ve ortalama puan
-- Kullanilan yapilar: INNER JOIN, LEFT JOIN, GROUP BY, COUNT, MAX, AVG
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

-- SORGU 3: En yuksek puanli ve izleme listelerine en cok eklenen ilk 10 belgesel
-- Kullanilan yapilar: LEFT JOIN (coklu tablo), GROUP BY, AVG, COUNT(DISTINCT)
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

-- SORGU 4: Birden fazla kategoriye sahip cok disiplinli belgeseller ve ortalama puanlari
-- Kullanilan yapilar: JOIN, LEFT JOIN, GROUP BY, HAVING, STRING_AGG, AVG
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
*/
