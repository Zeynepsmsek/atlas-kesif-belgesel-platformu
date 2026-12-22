import { useEffect } from 'react';
import { MapPin, Tag, Trophy, Star, X, BarChart3 } from 'lucide-react';
import { formatUniqueRegions } from '@/lib/api';
import type { Documentary, Region, RegionInfo } from '@/types';

interface StatsModalProps {
  open: boolean;
  onClose: () => void;
  documentaries: Documentary[];
  regions: RegionInfo[];
  onSelectDocumentary?: (doc: Documentary) => void;
  onSelectRegion?: (region: Region) => void;
}

export default function StatsModal({
  open,
  onClose,
  documentaries,
  regions,
  onSelectDocumentary,
  onSelectRegion,
}: StatsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const byRegion = regions
    .map((r) => {
      const regionDocs = documentaries.filter((d) => d.regions.includes(r.name));
      return {
        name: r.name,
        coords: `${r.latitude.toFixed(1)}°, ${r.longitude.toFixed(1)}°`,
        count: regionDocs.length,
      };
    })
    .sort((a, b) => b.count - a.count);

  const categoryNames = Array.from(
    new Set(documentaries.flatMap((d) => d.categories))
  );
  const byCategory = categoryNames
    .map((c) => ({
      name: c,
      count: documentaries.filter((d) => d.categories.includes(c)).length,
    }))
    .sort((a, b) => b.count - a.count);

  const ratedDocs = documentaries
    .filter((d) => d.ratingCount > 0)
    .sort((a, b) => {
      if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
      return b.ratingCount - a.ratingCount;
    })
    .slice(0, 5);

  const totalVotes = documentaries.reduce((acc, d) => acc + d.ratingCount, 0);
  const weightedSum = documentaries.reduce(
    (acc, d) => acc + d.avgRating * d.ratingCount,
    0
  );
  const globalAvg = totalVotes > 0 ? (weightedSum / totalVotes).toFixed(1) : '—';

  const maxRegion = Math.max(...byRegion.map((r) => r.count), 1);
  const maxCategory = Math.max(...byCategory.map((c) => c.count), 1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Koleksiyon İstatistikleri"
    >
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-700/60 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-slate-900/95 backdrop-blur-md border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-bold text-white">Koleksiyon İstatistikleri</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          {/* Summary KPI cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/40 text-center">
              <p className="text-2xl font-bold text-amber-400">{documentaries.length}</p>
              <p className="text-xs text-slate-400 mt-0.5">Belgesel</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/40 text-center">
              <p className="text-2xl font-bold text-teal-400">{regions.length}</p>
              <p className="text-xs text-slate-400 mt-0.5">Kıta / Bölge</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/40 text-center">
              <p className="text-2xl font-bold text-rose-400">{categoryNames.length}</p>
              <p className="text-xs text-slate-400 mt-0.5">Kategori</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/40 text-center">
              <p className="text-2xl font-bold text-sky-400">{globalAvg}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Ort. Puan {totalVotes > 0 ? `(${totalVotes})` : ''}
              </p>
            </div>
          </div>

          {/* Continent distribution */}
          <section>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-200 mb-3">
              <MapPin className="w-4 h-4 text-amber-400" />
              Kıtalara Göre Dağılım
            </h3>
            <div className="space-y-2.5">
              {byRegion.map((r) => (
                <button
                  key={r.name}
                  type="button"
                  onClick={() => {
                    if (onSelectRegion) {
                      onSelectRegion(r.name);
                      onClose();
                    }
                  }}
                  className="w-full text-left group/row p-1.5 -mx-1.5 rounded-lg hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-200 font-medium group-hover/row:text-amber-300 transition-colors">
                      {r.name}
                    </span>
                    <span className="text-slate-400">
                      {r.count} belgesel · <span className="text-slate-500">{r.coords}</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-700"
                      style={{ width: `${(r.count / maxRegion) * 100}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Category distribution */}
          <section>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-200 mb-3">
              <Tag className="w-4 h-4 text-rose-400" />
              Kategorilere Göre Dağılım
            </h3>
            <div className="space-y-2.5">
              {byCategory.map((c) => (
                <div key={c.name}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-200 font-medium">{c.name}</span>
                    <span className="text-slate-400">{c.count} belgesel</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 to-rose-300 transition-all duration-700"
                      style={{ width: `${(c.count / maxCategory) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Top Rated Documentaries */}
          <section className="pt-2 border-t border-slate-800">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-200 mb-3">
              <Trophy className="w-4 h-4 text-amber-400" />
              En Yüksek Puanlı Belgeseller
            </h3>

            {ratedDocs.length > 0 ? (
              <div className="space-y-2">
                {ratedDocs.map((doc, idx) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      if (onSelectDocumentary) {
                        onClose();
                        onSelectDocumentary(doc);
                      }
                    }}
                    className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-slate-800/45 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-600/70 text-left transition-all"
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        idx === 0
                          ? 'bg-amber-400 text-slate-950'
                          : idx === 1
                            ? 'bg-slate-300 text-slate-950'
                            : idx === 2
                              ? 'bg-amber-700 text-amber-100'
                              : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <img
                      src={doc.imageUrl}
                      alt={doc.title}
                      className="w-12 h-9 rounded-md object-cover shrink-0 bg-slate-800"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-100 truncate">
                        {doc.title}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {formatUniqueRegions(doc.regions)} · {doc.releaseYear}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 shrink-0">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span className="text-xs font-bold">{doc.avgRating.toFixed(1)}</span>
                      <span className="text-[11px] text-amber-200/70">({doc.ratingCount})</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-800 text-center">
                <p className="text-sm text-slate-300 font-medium">
                  Henüz topluluk puanlaması yapılmadı
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Giriş yapıp bir belgesele yıldız puanı verdiğinizde en yüksek puanlılar burada listelenir.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
