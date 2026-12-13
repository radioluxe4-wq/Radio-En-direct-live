import { Moon, Plus, Search, Sun } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AddStationModal } from './components/AddStationModal';
import { BrandLogo } from './components/BrandLogo';
import { PlayerStudio } from './components/PlayerStudio';
import { RecordingsView } from './components/RecordingsView';
import { StationCard } from './components/StationCard';
import { CURATED_STATIONS } from './data/curatedStations';
import { useRadioEngine } from './hooks/useRadioEngine';
import { searchDirectoryStations } from './services/radioApi';
import type { AppView, RadioStation } from './types/radio';

type CuratedFilter = 'all' | 'news' | 'france' | 'international' | 'culture' | 'music';

const FAVORITES_KEY = 'ondelive_favorites_v1';
const CUSTOM_STATIONS_KEY = 'ondelive_custom_stations_v1';
const THEME_KEY = 'ondelive_theme_v1';

const CURATED_FILTERS: Array<{ id: CuratedFilter; label: string }> = [
  { id: 'all', label: 'Toutes' },
  { id: 'news', label: 'Actualités' },
  { id: 'france', label: 'France' },
  { id: 'international', label: 'Monde' },
  { id: 'culture', label: 'Culture' },
  { id: 'music', label: 'Musique' },
];

const EXPLORE_COUNTRIES: Array<{ code: string; label: string }> = [
  { code: '', label: 'Tous les pays' },
  { code: 'FR', label: 'France' },
  { code: 'BE', label: 'Belgique' },
  { code: 'CH', label: 'Suisse' },
  { code: 'CA', label: 'Canada' },
  { code: 'MA', label: 'Maroc' },
  { code: 'DZ', label: 'Algérie' },
  { code: 'TN', label: 'Tunisie' },
  { code: 'SN', label: 'Sénégal' },
  { code: 'CI', label: "Côte d'Ivoire" },
  { code: 'GB', label: 'Royaume-Uni' },
  { code: 'US', label: 'États-Unis' },
  { code: 'DE', label: 'Allemagne' },
  { code: 'ES', label: 'Espagne' },
  { code: 'IT', label: 'Italie' },
];

const EXPLORE_TAGS: Array<{ tag: string; label: string }> = [
  { tag: 'news', label: 'Actualités' },
  { tag: 'talk', label: 'Débats & Talk' },
  { tag: 'public radio', label: 'Radios publiques' },
  { tag: 'sport', label: 'Sport' },
  { tag: 'jazz', label: 'Jazz' },
  { tag: 'classical', label: 'Classique' },
  { tag: '', label: 'Populaires' },
];

function loadSavedList<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('news');
  const [curatedFilter, setCuratedFilter] = useState<CuratedFilter>('news');
  const [searchQuery, setSearchQuery] = useState('');

  // Explore directory state (Radio Browser 30k+ stations)
  const [exploreTag, setExploreTag] = useState('news');
  const [exploreCountry, setExploreCountry] = useState('');
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreResults, setExploreResults] = useState<RadioStation[]>([]);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [exploreError, setExploreError] = useState<string | null>(null);

  // User persisted collections
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    loadSavedList<string[]>(FAVORITES_KEY, [
      'curated-franceinfo',
      'curated-franceinter',
      'curated-rfi-monde',
      'curated-bbc-world',
    ])
  );
  const [customStations, setCustomStations] = useState<RadioStation[]>(() =>
    loadSavedList<RadioStation[]>(CUSTOM_STATIONS_KEY, [])
  );
  const [knownStationsMap, setKnownStationsMap] = useState<Record<string, RadioStation>>(() => {
    const map: Record<string, RadioStation> = {};
    for (const s of CURATED_STATIONS) map[s.id] = s;
    return map;
  });

  // Theme state
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  const [addModalOpen, setAddModalOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage error
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteIds));
    } catch {
      // Ignore
    }
  }, [favoriteIds]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_STATIONS_KEY, JSON.stringify(customStations));
    } catch {
      // Ignore
    }
  }, [customStations]);

  const engine = useRadioEngine(CURATED_STATIONS[0]);

  // Register any explored or custom stations so Favorites can resolve them
  useEffect(() => {
    setKnownStationsMap((prev) => {
      const next = { ...prev };
      for (const s of customStations) next[s.id] = s;
      for (const s of exploreResults) next[s.id] = s;
      return next;
    });
  }, [customStations, exploreResults]);

  // Fetch Radio Browser global directory when Explore tab or filters change
  useEffect(() => {
    if (view !== 'explore') return;

    let cancelled = false;
    setExploreLoading(true);
    setExploreError(null);

    const timer = window.setTimeout(async () => {
      try {
        const list = await searchDirectoryStations({
          query: exploreQuery.trim() || undefined,
          tag: exploreTag || undefined,
          countryCode: exploreCountry || undefined,
          limit: 36,
        });
        if (!cancelled) {
          setExploreResults(list);
          if (list.length === 0) {
            setExploreError('Aucune station trouvée pour ces critères.');
          }
        }
      } catch {
        if (!cancelled) {
          setExploreError("Impossible de charger l'annuaire mondial pour le moment.");
        }
      } finally {
        if (!cancelled) setExploreLoading(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [view, exploreQuery, exploreTag, exploreCountry]);

  const allCuratedAndCustom = useMemo(
    () => [...customStations, ...CURATED_STATIONS],
    [customStations]
  );

  const filteredCurated = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCuratedAndCustom.filter((s) => {
      if (curatedFilter === 'news' && s.category !== 'news' && !s.tags.includes('actualités') && !s.tags.includes('news')) {
        return false;
      }
      if (curatedFilter === 'france' && s.countryCode !== 'FR') return false;
      if (curatedFilter === 'international' && s.countryCode === 'FR') return false;
      if (curatedFilter === 'culture' && s.category !== 'culture') return false;
      if (curatedFilter === 'music' && s.category !== 'music') return false;

      if (q) {
        const hay = `${s.name} ${s.country} ${s.tags} ${s.description ?? ''}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [allCuratedAndCustom, curatedFilter, searchQuery]);

  const favoriteStations = useMemo(() => {
    return favoriteIds
      .map((id) => knownStationsMap[id])
      .filter((s): s is RadioStation => Boolean(s));
  }, [favoriteIds, knownStationsMap]);

  const activeList = useMemo(() => {
    if (view === 'explore') return exploreResults;
    if (view === 'favorites') return favoriteStations;
    return filteredCurated;
  }, [exploreResults, favoriteStations, filteredCurated, view]);

  const handleToggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev]
    );
  }, []);

  const handleAddCustomStation = useCallback(
    (station: RadioStation) => {
      setCustomStations((prev) => [station, ...prev]);
      setView('news');
      setCuratedFilter('all');
      engine.playStation(station);
    },
    [engine]
  );

  const handleDeleteCustomStation = useCallback((id: string) => {
    setCustomStations((prev) => prev.filter((s) => s.id !== id));
    setFavoriteIds((prev) => prev.filter((fid) => fid !== id));
  }, []);

  const handlePrevNext = useCallback(
    (direction: -1 | 1) => {
      const pool = activeList.length > 0 ? activeList : CURATED_STATIONS;
      const idx = pool.findIndex((s) => s.id === engine.currentStation.id);
      const nextIdx =
        idx === -1
          ? 0
          : (idx + direction + pool.length) % pool.length;
      engine.playStation(pool[nextIdx]);
    },
    [activeList, engine]
  );

  const navItems: Array<{ id: AppView; label: string; mobileLabel: string }> = [
    { id: 'news', label: 'Actualités', mobileLabel: 'Actualités' },
    { id: 'explore', label: 'Explorer', mobileLabel: 'Explorer' },
    { id: 'favorites', label: 'Favoris', mobileLabel: 'Favoris' },
    { id: 'recordings', label: 'Enregistrements', mobileLabel: 'MP3' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] dark:bg-[#0B0D11] text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar */}
      <header className="relative md:sticky md:top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/90 bg-white/90 dark:bg-[#0B0D11]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand mark + single-line wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setView('news');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 rounded-lg"
          >
            <BrandLogo size={32} />
            <span className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-slate-100">
              OndeLive
            </span>
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 rounded ${
                    active
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                  {item.id === 'recordings' && engine.recordings.length > 0 && (
                    <span className="ml-1.5 font-mono-tabular text-xs text-rose-600 dark:text-rose-400">
                      ({engine.recordings.length})
                    </span>
                  )}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[19px] h-0.5 bg-rose-600 dark:bg-rose-500 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
            >
              <Plus className="w-4 h-4" />
              <span>Ajouter</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 lg:py-8">
        {/* Mobile Segmented Navigation (in-flow so sticky height stays <= 10%) */}
        <div className="md:hidden mb-5">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`h-10 rounded-xl text-xs font-medium transition-colors whitespace-nowrap px-2 ${
                    active
                      ? 'bg-white dark:bg-[#13161C] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {item.mobileLabel}
                  {item.id === 'recordings' && engine.recordings.length > 0
                    ? ` (${engine.recordings.length})`
                    : ''}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left / Primary Catalog Column */}
          <section className="lg:col-span-7 xl:col-span-8 flex flex-col gap-5 min-w-0">
            {/* Editorial Headline & Theme Toggle */}
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
                  {view === 'news' && "Les grandes radios d'actualités & culture"}
                  {view === 'explore' && 'Annuaire mondial des radios en direct'}
                  {view === 'favorites' && 'Vos stations favorites'}
                  {view === 'recordings' && 'Vos enregistrements MP3'}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {view === 'news' &&
                    'Écoutez les journaux, débats et directs en un geste ou capturez n’importe quelle émission en MP3.'}
                  {view === 'explore' &&
                    'Recherchez parmi des milliers de stations internationales par pays, langue ou thématique.'}
                  {view === 'favorites' &&
                    'Retrouvez rapidement vos radios enregistrées sur cet appareil.'}
                  {view === 'recordings' &&
                    'Réécoutez, renommez ou téléchargez vos fichiers audio encodés au format MP3.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                aria-label={isDark ? 'Passer au thème clair' : 'Passer au thème sombre'}
                title={isDark ? 'Thème clair' : 'Thème sombre'}
                className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#13161C] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
              >
                {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
              </button>
            </div>

            {/* Filters & Search Toolbar for Curated / News */}
            {view === 'news' && (
              <div className="flex flex-col gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filtrer par nom, pays ou sujet (ex. France Info, BBC, économie)…"
                    className="w-full h-11 pl-10 pr-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#13161C] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-600"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {CURATED_FILTERS.map((tab) => {
                    const active = curatedFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCuratedFilter(tab.id)}
                        className={`h-9 px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                            : 'bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Filters & Search Toolbar for Global Explore */}
            {view === 'explore' && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="relative sm:col-span-2">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={exploreQuery}
                      onChange={(e) => setExploreQuery(e.target.value)}
                      placeholder="Rechercher n'importe quelle radio mondiale…"
                      className="w-full h-11 pl-10 pr-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#13161C] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-600"
                    />
                  </div>

                  <select
                    value={exploreCountry}
                    onChange={(e) => setExploreCountry(e.target.value)}
                    aria-label="Filtrer par pays"
                    className="h-11 px-3.5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#13161C] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-600"
                  >
                    {EXPLORE_COUNTRIES.map((c) => (
                      <option key={c.code || 'all'} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {EXPLORE_TAGS.map((t) => {
                    const active = exploreTag === t.tag;
                    return (
                      <button
                        key={t.tag || 'popular'}
                        type="button"
                        onClick={() => setExploreTag(t.tag)}
                        className={`h-9 px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                            : 'bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Main View Content */}
            {view === 'recordings' ? (
              <RecordingsView
                clips={engine.recordings}
                onDownload={engine.downloadRecording}
                onDelete={engine.removeRecording}
                onRename={engine.renameRecording}
              />
            ) : view === 'explore' && exploreLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-[78px] rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#13161C] p-4 flex items-center gap-3.5 animate-pulse"
                  >
                    <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-3/5 rounded bg-slate-200 dark:bg-slate-800" />
                      <div className="h-3 w-2/5 rounded bg-slate-200 dark:bg-slate-800" />
                    </div>
                  </div>
                ))}
              </div>
            ) : activeList.length === 0 ? (
              <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#13161C] p-10 text-center">
                <p className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                  {view === 'favorites'
                    ? 'Aucune station favorite pour le moment'
                    : exploreError || 'Aucune station trouvée'}
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                  {view === 'favorites'
                    ? 'Touchez le cœur sur n’importe quelle radio pour l’ajouter ici.'
                    : 'Essayez un autre mot-clé, pays ou catégorie.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeList.map((station) => (
                  <StationCard
                    key={station.id}
                    station={station}
                    isActive={engine.currentStation.id === station.id}
                    playbackStatus={engine.status}
                    isFavorite={favoriteIds.includes(station.id)}
                    onSelect={engine.playStation}
                    onTogglePlay={engine.togglePlay}
                    onToggleFavorite={handleToggleFavorite}
                    onDeleteCustom={handleDeleteCustomStation}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Right Sticky Audio Player & MP3 Studio */}
          <div className="lg:col-span-5 xl:col-span-4">
            <PlayerStudio
              station={engine.currentStation}
              status={engine.status}
              errorMessage={engine.errorMessage}
              volume={engine.volume}
              isMuted={engine.isMuted}
              isFavorite={favoriteIds.includes(engine.currentStation.id)}
              isRecording={engine.isRecording}
              recordingSeconds={engine.recordingSeconds}
              recordingBytes={engine.recordingBytes}
              recordingBlockedReason={engine.recordingBlockedReason}
              latestClip={engine.recordings[0] ?? null}
              analyser={engine.analyserNode}
              isDark={isDark}
              onTogglePlay={engine.togglePlay}
              onPrev={() => handlePrevNext(-1)}
              onNext={() => handlePrevNext(1)}
              onVolumeChange={engine.setVolume}
              onToggleMute={engine.toggleMute}
              onToggleFavorite={() => handleToggleFavorite(engine.currentStation.id)}
              onStartRecording={engine.startRecording}
              onStopRecording={engine.stopRecording}
              onDownloadClip={engine.downloadRecording}
            />
          </div>
        </div>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="hidden lg:block border-t border-slate-200/80 dark:border-slate-800/80 py-6 mt-8">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>OndeLive — Lecteur radio minimaliste & enregistreur MP3</span>
          <span>Compatible mobile, tablette et ordinateur</span>
        </div>
      </footer>

      <AddStationModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdd={handleAddCustomStation}
      />
    </div>
  );
}
