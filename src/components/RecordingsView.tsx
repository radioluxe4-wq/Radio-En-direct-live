import { Check, Download, FileAudio, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { RecordedClip } from '../types/radio';
import { StationLogo } from './StationLogo';

interface RecordingsViewProps {
  clips: RecordedClip[];
  onDownload: (clip: RecordedClip) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, nextName: string) => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

function ClipRow({
  clip,
  onDownload,
  onDelete,
  onRename,
}: {
  clip: RecordedClip;
  onDownload: (clip: RecordedClip) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, nextName: string) => void;
}) {
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(clip.fileName);

  useEffect(() => {
    const url = URL.createObjectURL(clip.blob);
    setAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [clip.blob]);

  const handleSaveName = () => {
    if (draftName.trim()) {
      onRename(clip.id, draftName.trim());
    }
    setEditing(false);
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#13161C] border border-slate-200/80 dark:border-slate-800/90 p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <StationLogo name={clip.stationName} favicon={clip.stationFavicon} size="sm" />
          <div className="min-w-0 flex-1">
            {editing ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveName();
                    if (e.key === 'Escape') setEditing(false);
                  }}
                  autoFocus
                  className="w-full max-w-xs px-2.5 py-1 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-600"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  aria-label="Valider le nom"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">
                {clip.fileName}
              </h3>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {clip.stationName} ·{' '}
              <span className="font-mono-tabular">{formatDuration(clip.durationSec)}</span> ·{' '}
              <span className="font-mono-tabular">{formatSize(clip.sizeBytes)}</span> ·{' '}
              {new Date(clip.createdAt).toLocaleDateString('fr-FR', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setDraftName(clip.fileName);
              setEditing((prev) => !prev);
            }}
            title="Renommer"
            aria-label="Renommer le fichier"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(clip.id)}
            title="Supprimer"
            aria-label="Supprimer cet enregistrement"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {audioUrl && (
          <audio controls src={audioUrl} className="w-full h-9 rounded-lg" preload="metadata" />
        )}
        <button
          type="button"
          onClick={() => onDownload(clip)}
          className="shrink-0 h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Télécharger MP3</span>
        </button>
      </div>
    </div>
  );
}

export function RecordingsView({
  clips,
  onDownload,
  onDelete,
  onRename,
}: RecordingsViewProps) {
  if (clips.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800/90 bg-white dark:bg-[#13161C] p-10 text-center">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto mb-3">
          <FileAudio className="w-6 h-6" />
        </div>
        <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
          Aucun enregistrement MP3 pour le moment
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1.5">
          Lancez une station puis cliquez sur « Enregistrer la radio en MP3 » dans le lecteur pour sauvegarder et télécharger vos émissions.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {clips.map((clip) => (
        <ClipRow
          key={clip.id}
          clip={clip}
          onDownload={onDownload}
          onDelete={onDelete}
          onRename={onRename}
        />
      ))}
    </div>
  );
}
