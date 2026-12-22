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
  video_url?: string | null;
  documentary_categories: { categories: { name: string } | null }[] | null;
  documentary_regions:
    | { regions: { name: string; continent?: string | null } | null }[]
    | null;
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
  const selectWithVideo = `
    id,
    title,
    description,
    release_year,
    duration_minutes,
    image_url,
    video_url,
    documentary_categories(categories(name)),
    documentary_regions(regions(name, continent))
  `;

  const selectWithoutVideo = `
    id,
    title,
    description,
    release_year,
    duration_minutes,
    image_url,
    documentary_categories(categories(name)),
    documentary_regions(regions(name, continent))
  `;

  const [initialResult, ratingStats] = await Promise.all([
    supabase.from('documentaries').select(selectWithVideo).order('id', { ascending: true }),
    fetchCommunityRatingStats(),
  ]);

  let rowsData: DocumentaryJoinRow[] = (initialResult.data ?? []) as unknown as DocumentaryJoinRow[];
  let docsError = initialResult.error;

  // Eğer veritabanında henüz video_url sütunu açılmadıysa uygulama kırılmadan devam etsin
  if (docsError && docsError.message.includes('video_url')) {
    const fallbackResult = await supabase
      .from('documentaries')
      .select(selectWithoutVideo)
      .order('id', { ascending: true });
    rowsData = (fallbackResult.data ?? []) as unknown as DocumentaryJoinRow[];
    docsError = fallbackResult.error;
  }

  if (docsError) {
    throw new Error(`Belgeseller yüklenemedi: ${docsError.message}`);
  }

  const rows = rowsData;
  return rows.map((row) => {
    const rawRegions = (row.documentary_regions ?? [])
      .map((dr) => dr.regions?.name as ContinentRegion | undefined)
      .filter((r): r is ContinentRegion => Boolean(r));
    const uniqueRegions = Array.from(new Set(rawRegions));

    const rawCategories = (row.documentary_categories ?? [])
      .map((dc) => dc.categories?.name as Category | undefined)
      .filter((c): c is Category => Boolean(c));
    const uniqueCategories = Array.from(new Set(rawCategories));

    const stat = ratingStats[row.id];

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      releaseYear: row.release_year,
      durationMinutes: row.duration_minutes,
      imageUrl: row.image_url,
      videoUrl: row.video_url ?? null,
      regions: uniqueRegions.length > 0 ? uniqueRegions : ['Avrupa'],
      categories: uniqueCategories,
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

export function extractYouTubeVideoId(videoUrl?: string | null): string | null {
  if (!videoUrl) return null;
  const trimmed = videoUrl.trim();
  if (!trimmed) return null;

  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`;
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function buildYouTubeTrailerSearchUrl(title: string): string {
  const query = `${title} belgesel fragman`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

export function formatUniqueRegions(regions: ContinentRegion[]): string {
  const unique = Array.from(new Set(regions.map((r) => r.trim()).filter(Boolean)));
  return unique.join(' · ');
}
