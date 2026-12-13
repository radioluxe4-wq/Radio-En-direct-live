import { useEffect, useState } from 'react';
import { Radio } from 'lucide-react';

interface StationLogoProps {
  name: string;
  favicon?: string;
  brandColor?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<StationLogoProps['size']>, string> = {
  sm: 'w-9 h-9 rounded-lg text-xs',
  md: 'w-12 h-12 rounded-xl text-sm',
  lg: 'w-14 h-14 rounded-2xl text-base',
  xl: 'w-20 h-20 rounded-2xl text-xl',
};

const PALETTE = [
  '#E11D48',
  '#1D4ED8',
  '#0F766E',
  '#B45309',
  '#7C3AED',
  '#0369A1',
  '#BE123C',
  '#1E293B',
];

function pickColor(name: string, brandColor?: string): string {
  if (brandColor) return brandColor;
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

function getMonogram(name: string): string {
  const words = name
    .replace(/[^a-zA-ZÀ-ÿ0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'FM';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function StationLogo({
  name,
  favicon,
  brandColor,
  size = 'md',
  className = '',
}: StationLogoProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [favicon, name]);

  const sizeClass = SIZE_CLASSES[size];
  const color = pickColor(name, brandColor);
  const monogram = getMonogram(name);

  if (favicon && !failed) {
    return (
      <div
        className={`${sizeClass} relative shrink-0 overflow-hidden bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center ${className}`}
      >
        <img
          src={favicon}
          alt={`Logo ${name}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain p-1.5"
        />
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: color }}
      className={`${sizeClass} relative shrink-0 overflow-hidden flex items-center justify-center font-display font-bold tracking-tight text-white shadow-inner ${className}`}
      aria-label={`Logo ${name}`}
    >
      {monogram || <Radio className="w-1/2 h-1/2" />}
    </div>
  );
}
