export type Category = 'Tarih' | 'Kültür' | 'Coğrafya' | 'Doğa' | 'Bilim';

export type Region =
  | 'Avrupa'
  | 'Asya'
  | 'Afrika'
  | 'Kuzey Amerika'
  | 'Güney Amerika'
  | 'Okyanusya'
  | 'Antarktika'
  | 'Tümü';

export type ContinentRegion = Exclude<Region, 'Tümü'>;

export type SortOption =
  | 'default'
  | 'rating_desc'
  | 'year_desc'
  | 'duration_desc'
  | 'duration_asc';

export interface Documentary {
  id: number;
  title: string;
  description: string;
  releaseYear: number;
  durationMinutes: number;
  imageUrl: string;
  videoUrl: string | null;
  regions: ContinentRegion[];
  categories: Category[];
  avgRating: number;
  ratingCount: number;
}

export interface RegionInfo {
  id: number;
  name: ContinentRegion;
  continent: string;
  latitude: number;
  longitude: number;
}

export interface UserProfile {
  id: string;
  email: string;
  username: string;
}

export interface CommunityRatingStat {
  avgRating: number;
  ratingCount: number;
}
