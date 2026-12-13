import {
  ChevronUp,
  Circle,
  Download,
  Heart,
  Pause,
  Play,
  Radio,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { RadioStation, RecordedClip } from '../types/radio';
import type { PlaybackStatus } from '../hooks/useRadioEngine';
import { AudioVisualizer } from './AudioVisualizer';
import { StationLogo } from './StationLogo';

interface PlayerStudioProps {
  station: RadioStation;
  status: PlaybackStatus;
  errorMessage: string | null;
  volume: number;
  isMuted: boolean;
  isFavorite: boolean;
  isRecording: boolean;
  recordingSeconds: number;
  recordingBytes: number;
  recordingBlockedReason: string | null;
  latestClip: RecordedClip | null;
  analyser: AnalyserNode | null;
  isDark: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleFavorite: () => void;
  onStartRecording: () => void;
  onStopRecording: () => Promise<RecordedClip | null>;
  onDownloadClip: (clip: RecordedClip) => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function PlayerStudio({
  station,
  status,
  errorMessage,
  volume,
  isMuted,
  isFavorite,
  isRecording,
  recordingSeconds,
  recordingBytes,
  recordingBlockedReason,
  latestClip,
  analyser,
  isDark,
  onTogglePlay,
  onPrev,
  onNext,
  onVolumeChange,
  onToggleMute,
  onToggleFavorite,
  onStartRecording,
  onStopRecording,
  onDownloadClip,
}: PlayerStudioProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [recentSavedClip, setRecentSavedClip] = useState<RecordedClip | null>(null);

  const isPlaying = status === 'playing';
  const isLoading = status === 'loading';

  const handleRecordClick = async () => {
    if (isRecording) {
      const clip = await onStopRecording();
      if (clip) setRecentSavedClip(clip);
    } else {
      setRecentSavedClip(null);
      onStartRecording();
    }
  };

  const displayedClip = recentSavedClip ?? latestClip;

  const studioContent = (
    <div className="flex flex-col gap-5">
      {/* Station identity header */}
      <div className="flex items-start gap-4">
        <StationLogo
          name={station.name}
          favicon={station.favicon}
          brandColor={station.brandColor}
          size="xl"
          className="shadow-sm"
        />

        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Radio
                className={`w-3.5 h-3.5 ${
                  isPlaying ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'
                }`}
              />
              {isLoading
                ? 'Connexion au flux…'
                : isPlaying
                ? 'En direct'
                : status === 'error'
                ? 'Signal interrompu'
                : 'Prêt à l’écoute'}
            </span>

            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              className="min-h-[40px] min-w-[40px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
            >
              <Heart
                className={`w-[18px] h-[18px] ${
                  isFavorite ? 'fill-rose-600 text-rose-600 dark:fill-rose-500 dark:text-rose-500' : ''
                }`}
              />
            </button>
          </div>

          <h2 className="font-display font-bold text-xl leading-tight text-slate-900 dark:text-slate-100 truncate mt-1">
            {station.name}
          </h2>

          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
            {[station.country || 'Monde', station.language, station.codec]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>

      {/* Live audio spectrum visualizer */}
      <div className="rounded-2xl bg-slate-50 dark:bg-[#0D1016] border border-slate-200/70 dark:border-slate-800/90 px-4 py-3.5">
        <AudioVisualizer
          analyser={analyser}
          isPlaying={isPlaying}
          isRecording={isRecording}
          isDark={isDark}
          height={82}
        />
        {errorMessage && (
          <p className="text-xs text-rose-600 dark:text-rose-400 mt-2 text-center">
            {errorMessage}
          </p>
        )}
      </div>

      {/* Primary transport controls */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Station précédente"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          className="flex-1 h-12 rounded-2xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white font-medium text-sm flex items-center justify-center gap-2.5 transition-transform active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 whitespace-nowrap"
        >
          {isLoading ? (
            <>
              <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
              <span>Chargement</span>
            </>
          ) : isPlaying ? (
            <>
              <Pause className="w-4 h-4 fill-current" />
              <span>Mettre en pause</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current ml-0.5" />
              <span>Écouter le direct</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onNext}
          aria-label="Station suivante"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Volume control */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Réactiver le son' : 'Couper le son'}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
        >
          {isMuted || volume === 0 ? (
            <VolumeX className="w-4 h-4" />
          ) : (
            <Volume2 className="w-4 h-4" />
          )}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={isMuted ? 0 : volume}
          onChange={(e) => onVolumeChange(Number(e.target.value))}
          aria-label="Volume"
          style={{
            background: `linear-gradient(to right, #e11d48 ${(isMuted ? 0 : volume) * 100}%, ${
              isDark ? '#1e293b' : '#e2e8f0'
            } ${(isMuted ? 0 : volume) * 100}%)`,
          }}
          className="studio-slider flex-1 h-1 rounded-full"
        />
        <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 w-9 text-right">
          {Math.round((isMuted ? 0 : volume) * 100)}%
        </span>
      </div>

      {/* Divider */}
      <div className="h-px bg-slate-200/80 dark:bg-slate-800/90" />

      {/* MP3 Recording Studio */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100">
              Enregistrement MP3
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Capture audio en temps réel au format .mp3
            </p>
          </div>
          {isRecording && (
            <span className="font-mono-tabular text-xs font-semibold text-rose-600 dark:text-rose-400">
              {formatDuration(recordingSeconds)} · {formatSize(recordingBytes)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleRecordClick}
          className={`w-full h-11 rounded-xl font-medium text-sm flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 whitespace-nowrap ${
            isRecording
              ? 'bg-rose-600 text-white hover:bg-rose-700'
              : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {isRecording ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Arrêter et sauvegarder le MP3</span>
            </>
          ) : (
            <>
              <Circle className="w-3.5 h-3.5 fill-rose-600 text-rose-600 dark:fill-rose-500 dark:text-rose-500" />
              <span>Enregistrer la radio en MP3</span>
            </>
          )}
        </button>

        {recordingBlockedReason && (
          <p className="text-xs text-amber-700 dark:text-amber-400">
            {recordingBlockedReason}
          </p>
        )}

        {displayedClip && !isRecording && (
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800/80">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                {displayedClip.fileName}
              </p>
              <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                {formatDuration(displayedClip.durationSec)} · {formatSize(displayedClip.sizeBytes)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDownloadClip(displayedClip)}
              className="shrink-0 h-9 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Télécharger MP3</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Studio Panel */}
      <aside className="hidden lg:block sticky top-24 rounded-3xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/90 p-6 shadow-sm">
        {studioContent}
      </aside>

      {/* Mobile & Tablet Compact Bottom Mini-Player (<= 15% mobile height cap) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-[#13161C]/95 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-3 h-16 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setMobileExpanded(true)}
            className="flex items-center gap-3 min-w-0 flex-1 text-left py-1.5"
          >
            <StationLogo
              name={station.name}
              favicon={station.favicon}
              brandColor={station.brandColor}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                {station.name}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isRecording
                  ? `Enregistrement MP3 · ${formatDuration(recordingSeconds)}`
                  : isLoading
                  ? 'Connexion…'
                  : isPlaying
                  ? 'En direct · Toucher pour ouvrir'
                  : 'Toucher pour ouvrir le lecteur'}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleRecordClick}
              aria-label={isRecording ? 'Arrêter enregistrement MP3' : 'Enregistrer MP3'}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                isRecording
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {isRecording ? (
                <Square className="w-4 h-4 fill-current" />
              ) : (
                <Circle className="w-4 h-4 fill-rose-600 text-rose-600 dark:fill-rose-500 dark:text-rose-500" />
              )}
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Mettre en pause' : 'Lire'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
            >
              {isLoading ? (
                <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileExpanded(true)}
              aria-label="Agrandir le lecteur"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400"
            >
              <ChevronUp className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Full Player Sheet */}
      {mobileExpanded && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end justify-center"
          onClick={() => setMobileExpanded(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-[#13161C] border-t border-slate-200 dark:border-slate-800 p-6 pb-8 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto" />
              <button
                type="button"
                onClick={() => setMobileExpanded(false)}
                aria-label="Fermer le lecteur"
                className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {studioContent}
          </div>
        </div>
      )}
    </>
  );
}
