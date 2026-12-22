import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe,
  Compass,
  Search,
  X,
  RotateCcw,
  ChevronDown,
  Loader2,
  ArrowUpDown,
  LogIn,
  LogOut,
  Bookmark,
  User as UserIcon,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import WorldMap from '@/components/WorldMap';
import DocumentaryCard from '@/components/DocumentaryCard';
import CategoryFilter from '@/components/CategoryFilter';
import DocumentaryModal from '@/components/DocumentaryModal';
import StatsModal from '@/components/StatsModal';
import AuthModal from '@/components/AuthModal';
import { supabase } from '@/lib/supabase';
import {
  fetchDocumentaries,
  fetchRegions,
  fetchCommunityRatingStats,
  fetchUserProfile,
  fetchWatchlist,
  addToWatchlist,
  removeFromWatchlist,
  fetchUserRatings,
  saveUserRating,
} from '@/lib/api';
import type {
  Category,
  Documentary,
  Region,
  RegionInfo,
  SortOption,
  UserProfile,
} from '@/types';

type PendingAction =
  | { type: 'watchlist'; documentaryId: number }
  | { type: 'rate'; documentaryId: number; rating: number }
  | { type: 'open_watchlist' };

interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

export default function App() {
  const [selectedRegion, setSelectedRegion] = useState<Region>('Tümü');
  const [selectedCategories, setSelectedCategories] = useState<Category[]>([]);
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [showWatchlistOnly, setShowWatchlistOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [documentaries, setDocumentaries] = useState<Documentary[]>([]);
  const [regions, setRegions] = useState<RegionInfo[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);

  // Auth & user-specific state
  const [session, setSession] = useState<Session | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [watchlist, setWatchlist] = useState<Set<number>>(new Set());
  const [userRatings, setUserRatings] = useState<Record<number, number>>({});
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authPromptMessage, setAuthPromptMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Adres çubuğunda #error=... şeklinde bir hash parametresi varsa sayfa yüklendiğinde temizle
  useEffect(() => {
    if (window.location.hash && window.location.hash.includes('error=')) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
  }, []);

  // Load public catalog (accessible without authentication)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [docs, regionList] = await Promise.all([
          fetchDocumentaries(),
          fetchRegions(),
        ]);
        if (cancelled) return;
        setDocumentaries(docs);
        setRegions(regionList);
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Veriler yüklenirken hata oluştu.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Subscribe to Supabase Auth state
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setSession(data.session ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        setSession(nextSession ?? null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // Load user-specific data (profile, watchlist, ratings) when signed in
  useEffect(() => {
    let cancelled = false;
    const user = session?.user;

    if (!user) {
      setUserProfile(null);
      setWatchlist(new Set());
      setUserRatings({});
      setShowWatchlistOnly(false);
      return;
    }

    (async () => {
      try {
        const metaUsername =
          typeof user.user_metadata?.username === 'string'
            ? user.user_metadata.username
            : undefined;

        const [profile, watchlistIds, ratings] = await Promise.all([
          fetchUserProfile(user.id, user.email ?? '', metaUsername),
          fetchWatchlist(user.id),
          fetchUserRatings(user.id),
        ]);
        if (cancelled) return;
        setUserProfile(profile);
        setWatchlist(new Set(watchlistIds));
        setUserRatings(ratings);
      } catch (err) {
        console.error('Kullanıcı verileri yüklenemedi:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session]);

  const refreshCommunityRatings = useCallback(async () => {
    const stats = await fetchCommunityRatingStats();
    setDocumentaries((prev) =>
      prev.map((doc) => {
        const stat = stats[doc.id];
        return {
          ...doc,
          avgRating: stat?.avgRating ?? 0,
          ratingCount: stat?.ratingCount ?? 0,
        };
      })
    );
  }, []);

  const executeWatchlistToggle = useCallback(
    async (userId: string, documentaryId: number, currentlyInList: boolean) => {
      setWatchlist((prev) => {
        const next = new Set(prev);
        if (currentlyInList) next.delete(documentaryId);
        else next.add(documentaryId);
        return next;
      });

      try {
        if (currentlyInList) {
          await removeFromWatchlist(userId, documentaryId);
          showToast('Belgesel izleme listenizden çıkarıldı.');
        } else {
          await addToWatchlist(userId, documentaryId);
          showToast('Belgesel izleme listenize eklendi.');
        }
      } catch (err) {
        console.error(err);
        setWatchlist((prev) => {
          const next = new Set(prev);
          if (currentlyInList) next.add(documentaryId);
          else next.delete(documentaryId);
          return next;
        });
        showToast('İzleme listesi güncellenemedi.', 'error');
      }
    },
    [showToast]
  );

  const executeRate = useCallback(
    async (userId: string, documentaryId: number, rating: number) => {
      const previous = userRatings[documentaryId];
      setUserRatings((prev) => ({ ...prev, [documentaryId]: rating }));

      try {
        await saveUserRating(userId, documentaryId, rating);
        await refreshCommunityRatings();
        showToast(`Puanınız kaydedildi: ${rating} / 5`);
      } catch (err) {
        console.error(err);
        setUserRatings((prev) => {
          const next = { ...prev };
          if (previous === undefined) delete next[documentaryId];
          else next[documentaryId] = previous;
          return next;
        });
        showToast('Puanınız kaydedilirken hata oluştu.', 'error');
      }
    },
    [userRatings, refreshCommunityRatings, showToast]
  );

  // Execute any queued action right after the user signs in
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId || !pendingAction) return;

    const action = pendingAction;
    setPendingAction(null);

    if (action.type === 'watchlist') {
      void executeWatchlistToggle(userId, action.documentaryId, false);
    } else if (action.type === 'rate') {
      void executeRate(userId, action.documentaryId, action.rating);
    } else if (action.type === 'open_watchlist') {
      setShowWatchlistOnly(true);
      scrollToDocs();
    }
  }, [session, pendingAction, executeWatchlistToggle, executeRate]);

  const scrollToDocs = () => {
    window.setTimeout(() => {
      listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const openAuthModal = (message: string | null = null) => {
    setAuthPromptMessage(message);
    setAuthModalOpen(true);
  };

  const handleToggleWatchlist = (documentaryId: number) => {
    const userId = session?.user?.id;
    if (!userId) {
      setPendingAction({ type: 'watchlist', documentaryId });
      openAuthModal('Belgeselleri kişisel izleme listenize eklemek için giriş yapın veya kayıt olun.');
      return;
    }
    void executeWatchlistToggle(userId, documentaryId, watchlist.has(documentaryId));
  };

  const handleRate = (documentaryId: number, rating: number) => {
    const userId = session?.user?.id;
    if (!userId) {
      setPendingAction({ type: 'rate', documentaryId, rating });
      openAuthModal('Belgesellere yıldız puanı vermek için giriş yapın veya kayıt olun.');
      return;
    }
    void executeRate(userId, documentaryId, rating);
  };

  const handleToggleWatchlistFilter = () => {
    if (!session?.user) {
      setPendingAction({ type: 'open_watchlist' });
      openAuthModal('Kişisel izleme listenizi görüntülemek için giriş yapın veya kayıt olun.');
      return;
    }
    setShowWatchlistOnly((prev) => {
      const next = !prev;
      if (next) scrollToDocs();
      return next;
    });
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      showToast('Çıkış yapılırken hata oluştu.', 'error');
      return;
    }
    showToast('Başarıyla çıkış yapıldı.');
  };

  const toggleCategory = (cat: Category) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const resetFilters = () => {
    setSelectedRegion('Tümü');
    setSelectedCategories([]);
    setShowWatchlistOnly(false);
    setSearchQuery('');
    setSortBy('default');
  };

  const handleSelectRegion = (region: Region) => {
    setSelectedRegion(region);
    if (region !== 'Tümü') {
      scrollToDocs();
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
  };

  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const doc of documentaries) {
      for (const r of doc.regions) {
        counts[r] = (counts[r] ?? 0) + 1;
      }
    }
    return counts;
  }, [documentaries]);

  // Intersection (AND) filtering + sorting
  const filteredAndSortedDocs = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('tr');

    const filtered = documentaries.filter((doc) => {
      if (showWatchlistOnly && !watchlist.has(doc.id)) return false;
      if (selectedRegion !== 'Tümü' && !doc.regions.includes(selectedRegion)) return false;
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.every((cat) => doc.categories.includes(cat))
      ) {
        return false;
      }
      if (query) {
        const matchTitle = doc.title.toLocaleLowerCase('tr').includes(query);
        const matchDesc = doc.description.toLocaleLowerCase('tr').includes(query);
        const matchRegion = doc.regions.some((r) =>
          r.toLocaleLowerCase('tr').includes(query)
        );
        const matchCategory = doc.categories.some((c) =>
          c.toLocaleLowerCase('tr').includes(query)
        );
        const matchYear = String(doc.releaseYear).includes(query);

        if (!matchTitle && !matchDesc && !matchRegion && !matchCategory && !matchYear) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...filtered];
    switch (sortBy) {
      case 'rating_desc':
        sorted.sort((a, b) => {
          if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
          if (b.ratingCount !== a.ratingCount) return b.ratingCount - a.ratingCount;
          return b.releaseYear - a.releaseYear;
        });
        break;
      case 'year_desc':
        sorted.sort((a, b) => b.releaseYear - a.releaseYear || a.id - b.id);
        break;
      case 'duration_desc':
        sorted.sort((a, b) => b.durationMinutes - a.durationMinutes);
        break;
      case 'duration_asc':
        sorted.sort((a, b) => a.durationMinutes - b.durationMinutes);
        break;
      default:
        sorted.sort((a, b) => a.id - b.id);
    }

    return sorted;
  }, [
    documentaries,
    selectedRegion,
    selectedCategories,
    showWatchlistOnly,
    watchlist,
    searchQuery,
    sortBy,
  ]);

  const selectedDoc = useMemo(
    () => documentaries.find((d) => d.id === selectedDocId) ?? null,
    [documentaries, selectedDocId]
  );

  const hasActiveFilters =
    selectedRegion !== 'Tümü' ||
    selectedCategories.length > 0 ||
    showWatchlistOnly ||
    searchQuery.trim() !== '' ||
    sortBy !== 'default';

  const isAuthenticated = Boolean(session?.user);

  return (
    <div className="min-h-screen bg-[#06090f] text-slate-200">
      {/* Ambient background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-amber-500/5 rounded-full blur-[140px]" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-teal-500/5 rounded-full blur-[120px]" />
      </div>

      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-30 border-b border-slate-800/40 backdrop-blur-md bg-slate-950/70">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => {
              resetFilters();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 text-left shrink-0 group"
          >
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:scale-105 transition-transform">
              <Compass className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                Atlas Keşif
              </h1>
              <p className="text-[11px] text-slate-500 hidden md:block">
                Belgesel Keşif Platformu
              </p>
            </div>
          </button>

          {/* Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim()) {
                  scrollToDocs();
                }
              }}
              placeholder="Belgesel, kıta, kategori veya yıl ara..."
              className="w-full pl-9 pr-9 py-2 text-sm rounded-lg bg-slate-900/70 border border-slate-800 focus:border-amber-500/50 focus:outline-none focus:ring-1 focus:ring-amber-500/25 placeholder:text-slate-500 text-slate-100 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Aramayı temizle"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Right actions: Stats + Auth */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowStats(true)}
              title="Koleksiyon istatistiklerini gör"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/70 border border-slate-800 hover:border-amber-500/40 text-sm text-slate-300 hover:text-amber-300 transition-all"
            >
              <Globe className="w-4 h-4 text-amber-400" />
              <span className="font-semibold text-white">{documentaries.length}</span>
              <span className="text-slate-500 hidden sm:inline">belgesel</span>
            </button>

            {isAuthenticated && userProfile ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleWatchlistFilter}
                  title="Kişisel izleme listem"
                  className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                    showWatchlistOnly
                      ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                      : 'bg-slate-900/70 text-slate-300 border-slate-800 hover:border-amber-500/40'
                  }`}
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 text-amber-400 ${
                      showWatchlistOnly ? 'fill-amber-400' : ''
                    }`}
                  />
                  <span>{watchlist.size}</span>
                </button>

                <div
                  title={userProfile.email}
                  className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/70 border border-slate-800"
                >
                  <div className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center">
                    <UserIcon className="w-3 h-3" />
                  </div>
                  <div className="leading-tight max-w-[130px]">
                    <p className="text-xs font-semibold text-slate-100 truncate">
                      {userProfile.username}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {userProfile.email}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSignOut}
                  title="Çıkış Yap"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900/70 border border-slate-800 text-slate-300 hover:text-rose-300 hover:border-rose-500/40 transition-all"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Çıkış Yap</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal(null)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20 transition-all"
              >
                <LogIn className="w-4 h-4" />
                <span>Giriş Yap / Kayıt Ol</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero — Interactive World Map */}
      <section className="relative h-screen min-h-[600px] flex flex-col">
        <div className="absolute inset-0 pt-16">
          <WorldMap
            selectedRegion={selectedRegion}
            onSelectRegion={handleSelectRegion}
            regionCounts={regionCounts}
          />
        </div>

        <div className="absolute top-20 left-0 right-0 z-10 text-center pointer-events-none px-4">
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white drop-shadow-2xl">
            Dünyanın Belgesellerini Keşfet
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-400 max-w-xl mx-auto">
            Haritadan bir kıta seç, kategorileri kesiştir ve kişisel belgesel atlasını oluştur
          </p>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[#06090f] to-transparent pointer-events-none" />

        {selectedRegion !== 'Tümü' && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-3">
            <div className="flex items-center gap-3 px-5 py-2.5 rounded-full bg-amber-500/15 backdrop-blur-md border border-amber-400/30 shadow-xl">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span className="text-sm font-semibold text-amber-200">
                {selectedRegion} seçildi — {filteredAndSortedDocs.length} belgesel
              </span>
            </div>
            <button
              type="button"
              onClick={scrollToDocs}
              aria-label="Belgesel listesine kaydır"
              className="flex flex-col items-center gap-1 text-slate-400 hover:text-amber-300 transition-colors"
            >
              <ChevronDown className="w-5 h-5 animate-bounce" />
            </button>
          </div>
        )}
      </section>

      {/* Category & Watchlist filter bar */}
      <section className="relative z-10 -mt-8 mb-2 px-4">
        <div className="max-w-[1600px] mx-auto">
          <CategoryFilter
            selectedCategories={selectedCategories}
            onToggleCategory={toggleCategory}
            watchlistCount={watchlist.size}
            showWatchlistOnly={showWatchlistOnly}
            onToggleWatchlistFilter={handleToggleWatchlistFilter}
            isAuthenticated={isAuthenticated}
          />
        </div>
      </section>

      {/* Documentary list */}
      <main
        ref={listRef}
        className="relative z-10 max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 scroll-mt-20"
      >
        {/* Header + Sort + Reset controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              {showWatchlistOnly
                ? 'İzleme Listem'
                : selectedRegion === 'Tümü'
                  ? 'Tüm Belgeseller'
                  : `${selectedRegion} Belgeselleri`}
            </h2>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-800/80 text-amber-300 border border-slate-700/60">
              {filteredAndSortedDocs.length} sonuç
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Sort selector */}
            <div className="relative flex items-center">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Belgeselleri sırala"
                className="pl-8 pr-8 py-2 text-xs sm:text-sm font-medium rounded-lg bg-slate-900/80 border border-slate-700/80 text-slate-200 hover:border-slate-600 focus:border-amber-500/50 focus:outline-none cursor-pointer appearance-none"
              >
                <option value="default">Sıralama: Varsayılan</option>
                <option value="rating_desc">En Yüksek Puan</option>
                <option value="year_desc">En Yeni</option>
                <option value="duration_desc">Süreye Göre (Uzun → Kısa)</option>
                <option value="duration_asc">Süreye Göre (Kısa → Uzun)</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
            </div>

            {/* Reset Filters */}
            <button
              type="button"
              onClick={resetFilters}
              disabled={!hasActiveFilters}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border transition-all ${
                hasActiveFilters
                  ? 'text-amber-200 bg-amber-500/10 border-amber-500/35 hover:bg-amber-500/20'
                  : 'text-slate-600 bg-slate-900/40 border-slate-800/70 cursor-not-allowed'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Filtreleri Sıfırla
            </button>
          </div>
        </div>

        {/* Active intersection filter chips */}
        {hasActiveFilters && (
          <div className="mb-6 flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-900/60 border border-slate-800/80">
            <span className="text-xs font-medium text-slate-500 mr-1">
              Aktif Kesişim Filtreleri (VE):
            </span>

            {selectedRegion !== 'Tümü' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/15 text-amber-200 border border-amber-400/30">
                Bölge: {selectedRegion}
                <button
                  type="button"
                  onClick={() => setSelectedRegion('Tümü')}
                  aria-label="Bölge filtresini kaldır"
                  className="hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedCategories.map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-teal-500/15 text-teal-200 border border-teal-400/30"
              >
                Kategori: {cat}
                <button
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  aria-label={`${cat} filtresini kaldır`}
                  className="hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {showWatchlistOnly && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-200 border border-emerald-400/30">
                İzleme Listem
                <button
                  type="button"
                  onClick={() => setShowWatchlistOnly(false)}
                  aria-label="İzleme listesi filtresini kaldır"
                  className="hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {searchQuery.trim() && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-sky-500/15 text-sky-200 border border-sky-400/30">
                Arama: &ldquo;{searchQuery.trim()}&rdquo;
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Aramayı kaldır"
                  className="hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>
        )}

        {/* Documentary Grid */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
            <p className="mt-4 text-slate-400">Belgeseller yükleniyor...</p>
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-full bg-rose-500/10 flex items-center justify-center mb-4">
              <AlertCircle className="w-7 h-7 text-rose-400" />
            </div>
            <p className="text-slate-200 font-medium">Veritabanı bağlantısı kurulamadı</p>
            <p className="text-sm text-slate-400 mt-1 max-w-lg">{loadError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 flex items-center gap-2 px-4 py-2 text-sm font-medium text-amber-300 hover:text-amber-200 border border-amber-500/30 hover:border-amber-500/50 rounded-lg transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              Tekrar Dene
            </button>
          </div>
        ) : filteredAndSortedDocs.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredAndSortedDocs.map((doc) => (
              <DocumentaryCard
                key={doc.id}
                documentary={doc}
                inWatchlist={watchlist.has(doc.id)}
                userRating={userRatings[doc.id]}
                onToggleWatchlist={handleToggleWatchlist}
                onOpen={(d) => setSelectedDocId(d.id)}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4">
              {showWatchlistOnly ? (
                <Bookmark className="w-7 h-7 text-slate-500" />
              ) : (
                <Search className="w-7 h-7 text-slate-500" />
              )}
            </div>
            <p className="text-slate-300 font-medium">
              {showWatchlistOnly && watchlist.size === 0
                ? 'İzleme listeniz henüz boş'
                : 'Seçilen kriterlere uyan belgesel bulunamadı'}
            </p>
            <p className="text-sm text-slate-500 mt-1 max-w-md">
              {showWatchlistOnly && watchlist.size === 0
                ? 'Beğendiğiniz belgesellerin üzerindeki "Listeye Ekle" butonuna tıklayarak kişisel listenizi oluşturabilirsiniz.'
                : 'Aktif bölge, kategori veya arama filtrelerini gevşetebilir ya da tüm filtreleri sıfırlayabilirsiniz.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 flex items-center gap-2 px-4 py-2 text-sm font-medium text-amber-300 hover:text-amber-200 border border-amber-500/30 hover:border-amber-500/50 rounded-lg transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                Filtreleri Sıfırla
              </button>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-800/40 mt-10">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>Atlas Keşif — İnteraktif Belgesel Keşif Platformu</p>
          <p>React · TypeScript · Supabase PostgreSQL &amp; Row Level Security</p>
        </div>
      </footer>

      {/* Modals */}
      <DocumentaryModal
        documentary={selectedDoc}
        allDocumentaries={documentaries}
        onClose={() => setSelectedDocId(null)}
        onSelectDocumentary={(doc) => setSelectedDocId(doc.id)}
        inWatchlist={selectedDoc ? watchlist.has(selectedDoc.id) : false}
        onToggleWatchlist={handleToggleWatchlist}
        userRating={selectedDoc ? userRatings[selectedDoc.id] : undefined}
        onRate={handleRate}
        isAuthenticated={isAuthenticated}
      />

      <StatsModal
        open={showStats}
        onClose={() => setShowStats(false)}
        documentaries={documentaries}
        regions={regions}
        onSelectDocumentary={(doc) => setSelectedDocId(doc.id)}
        onSelectRegion={handleSelectRegion}
      />

      <AuthModal
        open={authModalOpen}
        promptMessage={authPromptMessage}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthPromptMessage(null);
        }}
        onSuccess={() => {
          showToast('Hoş geldiniz! Oturum açıldı.');
        }}
      />

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[70] flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900/95 backdrop-blur-md border border-slate-700/80 shadow-2xl text-sm text-slate-100">
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
