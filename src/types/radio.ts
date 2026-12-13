export type StationCategory =
  | 'news'
  | 'france'
  | 'international'
  | 'culture'
  | 'music'
  | 'custom';

export interface RadioStation {
  id: string;
  name: string;
  url: string;
  favicon: string;
  country: string;
  countryCode: string;
  language: string;
  tags: string;
  codec: string;
  bitrate: number;
  category?: StationCategory;
  description?: string;
  brandColor?: string;
  isCurated?: boolean;
}

export interface RecordedClip {
  id: string;
  stationId: string;
  stationName: string;
  stationFavicon: string;
  fileName: string;
  createdAt: number;
  durationSec: number;
  sizeBytes: number;
  blob: Blob;
}

export type AppView = 'news' | 'explore' | 'favorites' | 'recordings';
