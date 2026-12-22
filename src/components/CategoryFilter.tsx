import { Scroll, Users, Mountain, Leaf, Telescope, Bookmark, X, Lock } from 'lucide-react';
import type { Category } from '@/types';

interface CategoryFilterProps {
  selectedCategories: Category[];
  onToggleCategory: (cat: Category) => void;
  watchlistCount: number;
  showWatchlistOnly: boolean;
  onToggleWatchlistFilter: () => void;
  isAuthenticated: boolean;
}

const categoryConfig: { name: Category; icon: typeof Scroll; color: string }[] = [
  { name: 'Tarih', icon: Scroll, color: 'amber' },
  { name: 'Kültür', icon: Users, color: 'rose' },
  { name: 'Coğrafya', icon: Mountain, color: 'emerald' },
  { name: 'Doğa', icon: Leaf, color: 'teal' },
  { name: 'Bilim', icon: Telescope, color: 'sky' },
];

const colorMap: Record<string, { active: string; idle: string }> = {
  amber: {
    active: 'bg-amber-500/20 text-amber-200 border-amber-400/40 shadow-amber-500/10',
    idle: 'hover:border-amber-400/30 hover:text-amber-200/80',
  },
  rose: {
    active: 'bg-rose-500/20 text-rose-200 border-rose-400/40 shadow-rose-500/10',
    idle: 'hover:border-rose-400/30 hover:text-rose-200/80',
  },
  emerald: {
    active: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40 shadow-emerald-500/10',
    idle: 'hover:border-emerald-400/30 hover:text-emerald-200/80',
  },
  teal: {
    active: 'bg-teal-500/20 text-teal-200 border-teal-400/40 shadow-teal-500/10',
    idle: 'hover:border-teal-400/30 hover:text-teal-200/80',
  },
  sky: {
    active: 'bg-sky-500/20 text-sky-200 border-sky-400/40 shadow-sky-500/10',
    idle: 'hover:border-sky-400/30 hover:text-sky-200/80',
  },
};

export default function CategoryFilter({
  selectedCategories,
  onToggleCategory,
  watchlistCount,
  showWatchlistOnly,
  onToggleWatchlistFilter,
  isAuthenticated,
}: CategoryFilterProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      {categoryConfig.map(({ name, icon: Icon, color }) => {
        const isActive = selectedCategories.includes(name);
        const colors = colorMap[color];

        return (
          <button
            key={name}
            type="button"
            onClick={() => onToggleCategory(name)}
            aria-pressed={isActive}
            className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-all duration-300 ${
              isActive
                ? `${colors.active} shadow-lg`
                : `text-slate-400 border-slate-700/60 bg-slate-900/50 backdrop-blur-sm ${colors.idle}`
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{name}</span>
            {isActive && <X className="w-3.5 h-3.5 ml-0.5 opacity-70" />}
          </button>
        );
      })}

      <div className="hidden sm:block w-px h-7 bg-slate-700/50 mx-1" />

      <button
        type="button"
        onClick={onToggleWatchlistFilter}
        aria-pressed={showWatchlistOnly}
        title={isAuthenticated ? 'Kayıtlı izleme listemi filtrele' : 'İzleme listenizi görmek için giriş yapın'}
        className={`flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium transition-all duration-300 ${
          showWatchlistOnly
            ? 'bg-amber-500/20 text-amber-200 border-amber-400/40 shadow-lg shadow-amber-500/10'
            : 'text-slate-400 border-slate-700/60 bg-slate-900/50 backdrop-blur-sm hover:border-amber-400/30 hover:text-amber-200/80'
        }`}
      >
        <Bookmark className={`w-4 h-4 shrink-0 ${showWatchlistOnly ? 'fill-amber-300' : ''}`} />
        <span>İzleme Listem</span>
        {isAuthenticated ? (
          <span
            className={`text-xs px-1.5 py-0.5 rounded-full ${
              showWatchlistOnly
                ? 'bg-amber-400/25 text-amber-100'
                : 'bg-slate-700/70 text-slate-300'
            }`}
          >
            {watchlistCount}
          </span>
        ) : (
          <Lock className="w-3 h-3 opacity-60" />
        )}
      </button>
    </div>
  );
}
