import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Star,
  X,
  Plus,
  Check,
  Clock,
  MapPin,
  Calendar,
  Play,
  ExternalLink,
  Users,
  Lock,
  Sparkles,
  ChevronUp,
} from 'lucide-react';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeTrailerSearchUrl,
  buildYouTubeWatchUrl,
  extractYouTubeVideoId,
  formatUniqueRegions,
} from '@/lib/api';
import type { Documentary } from '@/types';

interface DocumentaryModalProps {
  documentary: Documentary | null;
  allDocumentaries: Documentary[];
  onClose: () => void;
  onSelectDocumentary: (doc: Documentary) => void;
  inWatchlist: boolean;
  onToggleWatchlist: (id: number) => void;
  userRating?: number;
  onRate: (id: number, rating: number) => void;
  isAuthenticated: boolean;
}

const categoryColors: Record<string, string> = {
  Tarih: 'bg-amber-500/25 text-amber-200 border-amber-400/30',
  Kültür: 'bg-rose-500/25 text-rose-200 border-rose-400/30',
  Coğrafya: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/30',
  Doğa: 'bg-teal-500/25 text-teal-200 border-teal-400/30',
  Bilim: 'bg-sky-500/25 text-sky-200 border-sky-400/30',
};

export default function DocumentaryModal({
  documentary,
  allDocumentaries,
  onClose,
  onSelectDocumentary,
  inWatchlist,
  onToggleWatchlist,
  userRating,
  onRate,
  isAuthenticated,
}: DocumentaryModalProps) {
  const [hoveredStar, setHoveredStar] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (documentary) {
      setHoveredStar(0);
      setImgLoaded(false);
      setIsPlayingVideo(false);
      panelRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      document.body.style.overflow = 'hidden';
    } else {
      setIsPlayingVideo(false);
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [documentary]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const similarDocs = useMemo(() => {
    if (!documentary) return [];

    return allDocumentaries
      .filter((candidate) => candidate.id !== documentary.id)
      .map((candidate) => {
        const sharedRegions = candidate.regions.filter((r) =>
          documentary.regions.includes(r)
        ).length;
        const sharedCategories = candidate.categories.filter((c) =>
          documentary.categories.includes(c)
        ).length;
        const score = sharedRegions * 2 + sharedCategories * 1.5;
        return { doc: candidate, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.doc.avgRating !== a.doc.avgRating) return b.doc.avgRating - a.doc.avgRating;
        return b.doc.releaseYear - a.doc.releaseYear;
      })
      .slice(0, 4)
      .map((item) => item.doc);
  }, [documentary, allDocumentaries]);

  if (!documentary) return null;

  const activeUserStar = hoveredStar > 0 ? hoveredStar : (userRating ?? 0);
  const communityStars = Math.round(documentary.avgRating);

  const youtubeVideoId = extractYouTubeVideoId(documentary.videoUrl);
  const youtubeEmbedUrl = youtubeVideoId ? buildYouTubeEmbedUrl(youtubeVideoId) : null;
  const youtubeWatchUrl = youtubeVideoId
    ? buildYouTubeWatchUrl(youtubeVideoId)
    : buildYouTubeTrailerSearchUrl(documentary.title);

  const handlePlayTrailer = () => {
    if (youtubeEmbedUrl) {
      setIsPlayingVideo(true);
    } else {
      window.open(youtubeWatchUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const regionDisplay = formatUniqueRegions(documentary.regions);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={documentary.title}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700/60 shadow-2xl"
      >
        {/* Hero cover or embedded YouTube player */}
        <div className="relative aspect-video bg-black">
          {isPlayingVideo && youtubeEmbedUrl ? (
            <iframe
              key={youtubeEmbedUrl}
              src={youtubeEmbedUrl}
              title={`${documentary.title} — YouTube Video Oynatıcı`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="w-full h-full border-0"
            />
          ) : (
            <>
              {!imgLoaded && (
                <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-slate-800 to-slate-900" />
              )}
              <img
                src={documentary.imageUrl}
                alt={documentary.title}
                onLoad={() => setImgLoaded(true)}
                className={`w-full h-full object-cover ${
                  imgLoaded ? 'opacity-100' : 'opacity-0'
                } transition-opacity duration-500`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/35 to-transparent" />

              {/* Play button overlay */}
              <button
                type="button"
                onClick={handlePlayTrailer}
                aria-label={`${documentary.title} videosunu oynat`}
                className="absolute inset-0 flex items-center justify-center group/trailer"
              >
                <span className="w-16 h-16 rounded-full bg-amber-400/95 flex items-center justify-center shadow-xl shadow-amber-500/30 transition-transform duration-300 group-hover/trailer:scale-110">
                  <Play className="w-7 h-7 text-slate-950 ml-1" fill="currentColor" />
                </span>
              </button>

              <div className="absolute bottom-4 left-5 right-5 pointer-events-none">
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {documentary.categories.map((cat) => (
                    <span
                      key={cat}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border backdrop-blur-md ${
                        categoryColors[cat] ?? 'bg-slate-700/60 text-slate-200 border-slate-600'
                      }`}
                    >
                      {cat}
                    </span>
                  ))}
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white leading-tight drop-shadow">
                  {documentary.title}
                </h2>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="absolute top-3 right-3 z-10 w-9 h-9 flex items-center justify-center rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-slate-200 hover:bg-black/90 hover:text-white transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Bar directly beneath player when video is active */}
        {isPlayingVideo && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 bg-slate-950/90 border-b border-slate-800">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                {documentary.title}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={youtubeWatchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-200 border border-rose-400/30 hover:bg-rose-500/25 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                YouTube&apos;da İzle
              </a>
              <button
                type="button"
                onClick={() => setIsPlayingVideo(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition-colors"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                Oynatıcıyı Kapat
              </button>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Meta row */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-400">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-amber-400" />
              {regionDisplay}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-500" />
              {documentary.releaseYear}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-500" />
              {documentary.durationMinutes} dk
            </span>
          </div>

          {/* Description */}
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {documentary.description}
          </p>

          {/* Community + Personal Rating Box */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Community average */}
            <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/40">
              <div className="flex items-center justify-between mb-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <Users className="w-3.5 h-3.5 text-teal-400" />
                  Topluluk Ortalaması
                </p>
                {documentary.ratingCount > 0 && (
                  <span className="text-[11px] text-slate-500">
                    {documentary.ratingCount} oy
                  </span>
                )}
              </div>

              {documentary.ratingCount > 0 ? (
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl font-bold text-white">
                    {documentary.avgRating.toFixed(1)}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-4 h-4 ${
                          star <= communityStars
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-slate-500">/ 5</span>
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-1.5">
                  Henüz topluluk puanı yok — ilk puanı siz verin!
                </p>
              )}
            </div>

            {/* User personal rating */}
            <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/40">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Sizin Puanınız
                </p>
                {!isAuthenticated ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-amber-300/80">
                    <Lock className="w-3 h-3" />
                    Giriş gerekir
                  </span>
                ) : userRating !== undefined ? (
                  <span className="text-[11px] text-emerald-400 font-medium">
                    Kaydedildi
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => onRate(documentary.id, star)}
                    onMouseEnter={() => setHoveredStar(star)}
                    onMouseLeave={() => setHoveredStar(0)}
                    aria-label={`${star} yıldız ver`}
                    className="p-0.5 transition-transform hover:scale-125 active:scale-110"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors duration-150 ${
                        star <= activeUserStar
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-600 hover:text-amber-300/60'
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs font-semibold text-amber-300">
                  {activeUserStar > 0 ? `${activeUserStar} / 5` : 'Puan ver'}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            {!isPlayingVideo ? (
              <button
                type="button"
                onClick={handlePlayTrailer}
                className="flex-1 flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-slate-800 text-slate-100 border border-slate-700 hover:bg-slate-700 hover:border-slate-500 transition-all duration-300"
              >
                <Play className="w-4 h-4 fill-amber-400 text-amber-400" />
                Fragmanı Oynat
              </button>
            ) : (
              <a
                href={youtubeWatchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-slate-800 text-slate-100 border border-slate-700 hover:bg-slate-700 hover:border-slate-500 transition-all duration-300"
              >
                <ExternalLink className="w-4 h-4 text-rose-400" />
                YouTube&apos;da İzle
              </a>
            )}

            <button
              type="button"
              onClick={() => onToggleWatchlist(documentary.id)}
              className={`flex-1 flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl transition-all duration-300 ${
                inWatchlist
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 hover:bg-rose-500/20 hover:text-rose-200 hover:border-rose-400/30'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-lg shadow-amber-500/25'
              }`}
            >
              {inWatchlist ? (
                <>
                  <Check className="w-4 h-4" />
                  İzleme Listesinde (Çıkar)
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  İzleme Listesine Ekle
                </>
              )}
            </button>
          </div>

          {!isPlayingVideo && (
            <div className="flex justify-center sm:justify-start">
              <a
                href={youtubeWatchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                YouTube&apos;da İzle ({youtubeWatchUrl})
              </a>
            </div>
          )}

          {/* Similar Documentaries */}
          {similarDocs.length > 0 && (
            <div className="pt-4 border-t border-slate-800">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-200 mb-3">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Aynı Bölge / Kategorideki Benzer Belgeseller
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {similarDocs.map((sim) => (
                  <button
                    key={sim.id}
                    type="button"
                    onClick={() => onSelectDocumentary(sim)}
                    className="group/sim flex items-center gap-3 p-2.5 rounded-xl bg-slate-800/40 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-600/70 text-left transition-all"
                  >
                    <img
                      src={sim.imageUrl}
                      alt={sim.title}
                      loading="lazy"
                      className="w-20 h-14 rounded-lg object-cover shrink-0 bg-slate-800"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-200 group-hover/sim:text-amber-200 truncate transition-colors">
                        {sim.title}
                      </p>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {formatUniqueRegions(sim.regions)} · {sim.releaseYear}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[11px] text-slate-500">
                          {sim.categories.slice(0, 2).join(', ')}
                        </span>
                        {sim.ratingCount > 0 && (
                          <span className="ml-auto inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-300">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                            {sim.avgRating.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
