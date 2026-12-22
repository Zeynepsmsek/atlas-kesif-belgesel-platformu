-- ============================================================================
-- MEVCUT VERITABANI ICIN GUNCELLEME SCRIPTI (VERI KAYBI OLMADAN)
-- Mevcut kullanici, izleme listesi ve puan verilerini koruyarak
-- documentaries tablosuna video_url sutununu ekler ve 36 video linkini gunceller.
-- ============================================================================

ALTER TABLE public.documentaries
  ADD COLUMN IF NOT EXISTS video_url TEXT;

UPDATE public.documentaries AS d
SET video_url = v.video_url
FROM (VALUES
  (1,  'https://www.youtube.com/watch?v=6bDrYTXQLu8'),
  (2,  'https://www.youtube.com/watch?v=VelFkGje-Tw'),
  (3,  'https://www.youtube.com/watch?v=fr0m7Wsp5oU'),
  (4,  'https://www.youtube.com/watch?v=OU9G7R5GxAg'),
  (5,  'https://www.youtube.com/watch?v=8OogRuRESpg'),
  (6,  'https://www.youtube.com/watch?v=1_6PpmDNczg'),
  (7,  'https://www.youtube.com/watch?v=Qk2OfONuQfg'),
  (8,  'https://www.youtube.com/watch?v=hZdyHiEp-j8'),
  (9,  'https://www.youtube.com/watch?v=qxn0MLhH2vE'),
  (10, 'https://www.youtube.com/watch?v=a9mfcDyvAds'),
  (11, 'https://www.youtube.com/watch?v=Z2ofJtxwweI'),
  (12, 'https://www.youtube.com/watch?v=rZE4jNli1q0'),
  (13, 'https://www.youtube.com/watch?v=KuGC_-Q5o-M'),
  (14, 'https://www.youtube.com/watch?v=3-QqmQ_MIe4'),
  (15, 'https://www.youtube.com/watch?v=AACxwpPHppY'),
  (16, 'https://www.youtube.com/watch?v=LQ5WxGasrsA'),
  (17, 'https://www.youtube.com/watch?v=uSMGENDH_QI'),
  (18, 'https://www.youtube.com/watch?v=kAphgHhlteM'),
  (19, 'https://www.youtube.com/watch?v=ENyw7y2gdWU'),
  (20, 'https://www.youtube.com/watch?v=Ra-2a7wX8_g'),
  (21, 'https://www.youtube.com/watch?v=MUGqmfL1flE'),
  (22, 'https://www.youtube.com/watch?v=xC4h7SA6sBc'),
  (23, 'https://www.youtube.com/watch?v=vnAUwKNgVa4'),
  (24, 'https://www.youtube.com/watch?v=pZsRVJyJ9CU'),
  (25, 'https://www.youtube.com/watch?v=WfXRTZdyIe0'),
  (26, 'https://www.youtube.com/watch?v=AVCeDfhUHYE'),
  (27, 'https://www.youtube.com/watch?v=jl9iaXQY8sw'),
  (28, 'https://www.youtube.com/watch?v=Th2zIZwKL1Y'),
  (29, 'https://www.youtube.com/watch?v=kLVsv7HvcOI'),
  (30, 'https://www.youtube.com/watch?v=cnMa-Sm9H4k'),
  (31, 'https://www.youtube.com/watch?v=P7Mjyl2AReU'),
  (32, 'https://www.youtube.com/watch?v=6erx-iRIC-8'),
  (33, 'https://www.youtube.com/watch?v=p3amfhR59go'),
  (34, 'https://www.youtube.com/watch?v=rplG42457-I'),
  (35, 'https://www.youtube.com/watch?v=IPiIquWn6J8'),
  (36, 'https://www.youtube.com/watch?v=MOYB7LdUUQI')
) AS v(id, video_url)
WHERE d.id = v.id;
