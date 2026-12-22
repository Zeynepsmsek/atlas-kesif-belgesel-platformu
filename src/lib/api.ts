import { supabase } from '@/lib/supabase';
import type {
  Category,
  CommunityRatingStat,
  ContinentRegion,
  Documentary,
  RegionInfo,
  UserProfile,
} from '@/types';

interface DocumentaryJoinRow {
  id: number;
  title: string;
  description: string;
  release_year: number;
  duration_minutes: number;
  image_url: string;
  documentary_categories: { categories: { name: string } | null }[] | null;
  documentary_regions: { regions: { name: string } | null }[] | null;
}

interface RegionRow {
  id: number;
  name: string;
  continent: string;
  latitude: number | string;
  longitude: number | string;
}

interface RatingStatRpcRow {
  documentary_id: number;
  avg_rating: number | string;
  rating_count: number | string;
}

interface WatchlistRow {
  documentary_id: number;
}

interface UserRatingRow {
  documentary_id: number;
  rating: number;
}

export async function fetchCommunityRatingStats(): Promise<Record<number, CommunityRatingStat>> {
  const { data, error } = await supabase.rpc('get_documentary_rating_stats');
  if (error) {
    console.warn('Topluluk puan istatistikleri alınamadı:', error.message);
    return {};
  }

  const stats: Record<number, CommunityRatingStat> = {};
  for (const row of (data ?? []) as RatingStatRpcRow[]) {
    stats[Number(row.documentary_id)] = {
      avgRating: Number(row.avg_rating) || 0,
      ratingCount: Number(row.rating_count) || 0,
    };
  }
  return stats;
}

export async function fetchDocumentaries(): Promise<Documentary[]> {
  const [docsResult, ratingStats] = await Promise.all([
    supabase
      .from('documentaries')
      .select(`
        id,
        title,
        description,
        release_year,
        duration_minutes,
        image_url,
        documentary_categories(categories(name)),
        documentary_regions(regions(name))
      `)
      .order('id', { ascending: true }),
    fetchCommunityRatingStats(),
  ]);

  if (docsResult.error) {
    throw new Error(`Belgeseller yüklenemedi: ${docsResult.error.message}`);
  }

  const rows = (docsResult.data ?? []) as unknown as DocumentaryJoinRow[];
  return rows.map((row) => {
    const regions = (row.documentary_regions ?? [])
      .map((dr) => dr.regions?.name as ContinentRegion | undefined)
      .filter((r): r is ContinentRegion => Boolean(r));

    const categories = (row.documentary_categories ?? [])
      .map((dc) => dc.categories?.name as Category | undefined)
      .filter((c): c is Category => Boolean(c));

    const stat = ratingStats[row.id];

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      releaseYear: row.release_year,
      durationMinutes: row.duration_minutes,
      imageUrl: row.image_url,
      regions: regions.length > 0 ? regions : ['Avrupa'],
      categories,
      avgRating: stat?.avgRating ?? 0,
      ratingCount: stat?.ratingCount ?? 0,
    };
  });
}

export async function fetchRegions(): Promise<RegionInfo[]> {
  const { data, error } = await supabase
    .from('regions')
    .select('id, name, continent, latitude, longitude')
    .order('id', { ascending: true });

  if (error) {
    throw new Error(`Bölgeler yüklenemedi: ${error.message}`);
  }

  return ((data ?? []) as RegionRow[]).map((r) => ({
    id: r.id,
    name: r.name as ContinentRegion,
    continent: r.continent,
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
  }));
}

export async function fetchUserProfile(
  userId: string,
  email: string,
  metadataUsername?: string
): Promise<UserProfile> {
  const fallbackName =
    metadataUsername?.trim() || email.split('@')[0] || 'Kullanıcı';

  const { data, error } = await supabase
    .from('profiles')
    .select('id, username')
    .eq('id', userId)
    .maybeSingle();

  if (!error && data?.username) {
    return {
      id: userId,
      email,
      username: data.username,
    };
  }

  // Profil tetikleyici öncesi yoksa veya boşsa güvenli biçimde oluşturmayı dene
  if (!data) {
    const { data: inserted } = await supabase
      .from('profiles')
      .upsert({ id: userId, username: fallbackName }, { onConflict: 'id' })
      .select('username')
      .maybeSingle();

    if (inserted?.username) {
      return { id: userId, email, username: inserted.username };
    }
  }

  return {
    id: userId,
    email,
    username: fallbackName,
  };
}

export async function fetchWatchlist(userId: string): Promise<number[]> {
  const { data, error } = await supabase
    .from('watchlist')
    .select('documentary_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`İzleme listesi yüklenemedi: ${error.message}`);
  }

  return ((data ?? []) as WatchlistRow[]).map((row) => row.documentary_id);
}

export async function addToWatchlist(userId: string, documentaryId: number): Promise<void> {
  const { error } = await supabase
    .from('watchlist')
    .insert({ user_id: userId, documentary_id: documentaryId });

  if (error && error.code !== '23505') {
    throw new Error(`İzleme listesine eklenemedi: ${error.message}`);
  }
}

export async function removeFromWatchlist(userId: string, documentaryId: number): Promise<void> {
  const { error } = await supabase
    .from('watchlist')
    .delete()
    .eq('user_id', userId)
    .eq('documentary_id', documentaryId);

  if (error) {
    throw new Error(`İzleme listesinden çıkarılamadı: ${error.message}`);
  }
}

export async function fetchUserRatings(userId: string): Promise<Record<number, number>> {
  const { data, error } = await supabase
    .from('user_ratings')
    .select('documentary_id, rating')
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Kullanıcı puanları yüklenemedi: ${error.message}`);
  }

  const ratings: Record<number, number> = {};
  for (const row of (data ?? []) as UserRatingRow[]) {
    ratings[row.documentary_id] = row.rating;
  }
  return ratings;
}

export async function saveUserRating(
  userId: string,
  documentaryId: number,
  rating: number
): Promise<void> {
  const { error } = await supabase.from('user_ratings').upsert(
    {
      user_id: userId,
      documentary_id: documentaryId,
      rating,
    },
    { onConflict: 'user_id,documentary_id' }
  );

  if (error) {
    throw new Error(`Puan kaydedilemedi: ${error.message}`);
  }
}

export function buildYouTubeTrailerSearchUrl(title: string): string {
  const query = `${title} belgesel fragman`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}
