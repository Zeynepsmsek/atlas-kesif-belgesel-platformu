import { Star, Plus, Check, Clock, Play, MapPin } from 'lucide-react';
import { useState } from 'react';
import { formatUniqueRegions } from '@/lib/api';
import type { Documentary } from '@/types';

interface DocumentaryCardProps {
  documentary: Documentary;
  inWatchlist: boolean;
  userRating?: number;
  onToggleWatchlist: (id: number) => void;
  onOpen: (doc: Documentary) => void;
}

const categoryColors: Record<string, string> = {
  Tarih: 'bg-amber-500/25 text-amber-200 border-amber-400/30',
  Kültür: 'bg-rose-500/25 text-rose-200 border-rose-400/30',
  Coğrafya: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/30',
  Doğa: 'bg-teal-500/25 text-teal-200 border-teal-400/30',
  Bilim: 'bg-sky-500/25 text-sky-200 border-sky-400/30',
};

export default function DocumentaryCard({
  documentary,
  inWatchlist,
  userRating,
  onToggleWatchlist,
  onOpen,
}: DocumentaryCardProps) {
  const [imgLoaded, setImgLoaded] = useState(false);

  const roundedStars = Math.round(documentary.avgRating);

  return (
    <div
      onClick={() => onOpen(documentary)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(documentary);
        }
      }}
      className="group relative flex flex-col rounded-xl overflow-hidden bg-slate-900/55 border border-slate-800/70 hover:border-slate-600/70 transition-all duration-500 hover:scale-[1.02] hover:shadow-2xl hover:shadow-black/50 cursor-pointer"
    >
      {/* Cover image */}
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-800">
        {!imgLoaded && (
          <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-slate-800 to-slate-900" />
        )}
        <img
          src={documentary.imageUrl}
          alt={documentary.title}
          loading="lazy"
          onLoad={() => setImgLoaded(true)}
          className={`w-full h-full object-cover transition-all duration-700 group-hover:scale-110 ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

        {/* Play indicator on hover */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="w-13 h-13 p-3.5 rounded-full bg-amber-400/90 flex items-center justify-center shadow-xl shadow-amber-500/30 scale-75 group-hover:scale-100 transition-transform duration-300">
            <Play className="w-5 h-5 text-slate-950 ml-0.5" fill="currentColor" />
          </div>
        </div>

        {/* Category badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 max-w-[70%]">
          {documentary.categories.map((cat) => (
            <span
              key={cat}
              className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-full border backdrop-blur-md ${
                categoryColors[cat] ?? 'bg-slate-700/60 text-slate-200 border-slate-600'
              }`}
            >
              {cat}
            </span>
          ))}
        </div>

        {/* Duration */}
        <span className="absolute top-3 right-3 px-2 py-1 text-[11px] font-medium rounded-md bg-black/70 backdrop-blur-sm text-slate-200 flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-400" />
          {documentary.durationMinutes} dk
        </span>

        {/* Community rating + user rating badge */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-sm">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`w-3 h-3 ${
                    star <= roundedStars
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-600/80'
                  }`}
                />
              ))}
            </div>
            <span className="text-[11px] font-semibold text-slate-200">
              {documentary.ratingCount > 0
                ? `${documentary.avgRating.toFixed(1)} (${documentary.ratingCount})`
                : 'Yeni'}
            </span>
          </div>

          {userRating !== undefined && (
            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/30 text-[11px] font-semibold text-amber-200 backdrop-blur-sm">
              Puanın: {userRating}★
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-slate-100 leading-snug group-hover:text-white transition-colors">
              {documentary.title}
            </h3>
            <span className="text-xs text-slate-500 font-medium shrink-0 mt-0.5">
              {documentary.releaseYear}
            </span>
          </div>

          <p className="text-sm text-slate-400 leading-relaxed line-clamp-2">
            {documentary.description}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
          <span className="flex items-center gap-1 text-xs text-slate-400 font-medium truncate">
            <MapPin className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
            <span className="truncate">{formatUniqueRegions(documentary.regions)}</span>
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchlist(documentary.id);
            }}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-300 ${
              inWatchlist
                ? 'bg-emerald-500/20 text-emerald-300 hover:bg-rose-500/20 hover:text-rose-200'
                : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
            }`}
          >
            {inWatchlist ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Listede
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                Listeye Ekle
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
