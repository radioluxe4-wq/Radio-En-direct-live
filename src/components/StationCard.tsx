import { Heart, Pause, Play, Trash2 } from 'lucide-react';
import type { RadioStation } from '../types/radio';
import type { PlaybackStatus } from '../hooks/useRadioEngine';
import { StationLogo } from './StationLogo';

interface StationCardProps {
  station: RadioStation;
  isActive: boolean;
  playbackStatus: PlaybackStatus;
  isFavorite: boolean;
  onSelect: (station: RadioStation) => void;
  onTogglePlay: () => void;
  onToggleFavorite: (id: string) => void;
  onDeleteCustom?: (id: string) => void;
}

export function StationCard({
  station,
  isActive,
  playbackStatus,
  isFavorite,
  onSelect,
  onTogglePlay,
  onToggleFavorite,
  onDeleteCustom,
}: StationCardProps) {
  const isPlayingHere = isActive && playbackStatus === 'playing';
  const isLoadingHere = isActive && playbackStatus === 'loading';

  const handleCardClick = () => {
    if (isActive) {
      onTogglePlay();
    } else {
      onSelect(station);
    }
  };

  return (
    <div
      className={`group relative rounded-2xl border transition-colors duration-150 ${
        isActive
          ? 'bg-white dark:bg-[#171B24] border-rose-600/50 dark:border-rose-500/50 shadow-sm'
          : 'bg-white dark:bg-[#13161C] border-slate-200/80 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-center gap-3.5 p-3.5 sm:p-4">
        <button
          type="button"
          onClick={handleCardClick}
          className="flex flex-1 min-w-0 items-center gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 rounded-xl"
        >
          <div className="relative shrink-0">
            <StationLogo
              name={station.name}
              favicon={station.favicon}
              brandColor={station.brandColor}
              size="md"
            />
            <span
              className={`absolute inset-0 rounded-xl flex items-center justify-center transition-opacity duration-150 ${
                isActive
                  ? 'bg-slate-900/55 opacity-100'
                  : 'bg-slate-900/55 opacity-0 group-hover:opacity-100'
              }`}
              aria-hidden="true"
            >
              {isLoadingHere ? (
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              ) : isPlayingHere ? (
                <Pause className="w-4 h-4 text-white fill-white" />
              ) : (
                <Play className="w-4 h-4 text-white fill-white ml-0.5" />
              )}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-slate-100 truncate">
                {station.name}
              </h3>
              {isPlayingHere && (
                <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400 shrink-0">
                  En direct
                </span>
              )}
            </div>

            {station.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {station.description}
              </p>
            )}

            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
              <span className="truncate">{station.country || 'Monde'}</span>
              {station.codec && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular uppercase text-[11px]">{station.codec}</span>
                </>
              )}
              {station.bitrate > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-[11px]">{station.bitrate} kbps</span>
                </>
              )}
            </div>
          </div>
        </button>

        <div className="flex items-center shrink-0">
          {station.category === 'custom' && onDeleteCustom && (
            <button
              type="button"
              onClick={() => onDeleteCustom(station.id)}
              title="Supprimer cette station"
              aria-label={`Supprimer ${station.name}`}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleFavorite(station.id)}
            title={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            aria-label={isFavorite ? `Retirer ${station.name} des favoris` : `Ajouter ${station.name} aux favoris`}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
          >
            <Heart
              className={`w-[18px] h-[18px] transition-colors ${
                isFavorite ? 'fill-rose-600 text-rose-600 dark:fill-rose-500 dark:text-rose-500' : ''
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
