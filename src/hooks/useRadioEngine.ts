import { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Mp3Encoder } from '@breezystack/lamejs';
import type { RadioStation, RecordedClip } from '../types/radio';
import {
  deleteRecordedClip,
  getAllRecordedClips,
  renameRecordedClip,
  saveRecordedClip,
} from '../services/recordingsDb';

export type PlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

function floatTo16BitPCM(input: Float32Array): Int16Array {
  const output = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, input[i]));
    output[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return output;
}

function sanitizeFileName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 42);
}

function formatStamp(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(
    d.getHours()
  )}-${pad(d.getMinutes())}`;
}

export function useRadioEngine(initialStation: RadioStation) {
  const [currentStation, setCurrentStation] = useState<RadioStation>(initialStation);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [volume, setVolumeState] = useState<number>(0.85);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [recordingBytes, setRecordingBytes] = useState<number>(0);
  const [recordings, setRecordings] = useState<RecordedClip[]>([]);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const [recordingBlockedReason, setRecordingBlockedReason] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const usingDirectFallbackRef = useRef<boolean>(false);

  // MP3 recording state refs
  const encoderRef = useRef<Mp3Encoder | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const muteSinkRef = useRef<GainNode | null>(null);
  const mp3ChunksRef = useRef<BlobPart[]>([]);
  const recordedBytesRef = useRef<number>(0);
  const recordingStartRef = useRef<number>(0);
  const recordingStationRef = useRef<RadioStation | null>(null);

  // Load saved MP3 clips from IndexedDB on mount
  useEffect(() => {
    getAllRecordedClips().then(setRecordings).catch(() => {});
  }, []);

  // Ensure single HTMLAudioElement exists
  const ensureAudioElement = useCallback(() => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = 'none';
      el.crossOrigin = 'anonymous';
      el.volume = volume;
      audioRef.current = el;
    }
    return audioRef.current;
  }, [volume]);

  // Wire Web Audio graph (for visualizer + MP3 encoding)
  const ensureAudioGraph = useCallback(() => {
    const el = ensureAudioElement();
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(el);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      const gain = ctx.createGain();
      gain.gain.value = isMuted ? 0 : volume;

      source.connect(analyser);
      analyser.connect(gain);
      gain.connect(ctx.destination);

      audioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      analyserRef.current = analyser;
      gainNodeRef.current = gain;
      setAnalyserNode(analyser);
    }

    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, [ensureAudioElement, isMuted, volume]);

  const stopRecording = useCallback(async () => {
    if (!encoderRef.current) return null;

    const encoder = encoderRef.current;
    encoderRef.current = null;

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      processorRef.current = null;
    }

    if (muteSinkRef.current) {
      try {
        muteSinkRef.current.disconnect();
      } catch {
        // Ignore
      }
      muteSinkRef.current = null;
    }

    const tail = encoder.flush();
    if (tail.length > 0) {
      mp3ChunksRef.current.push(new Uint8Array(tail));
    }

    const blob = new Blob(mp3ChunksRef.current, { type: 'audio/mpeg' });
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - recordingStartRef.current) / 1000)
    );
    const station = recordingStationRef.current ?? currentStation;
    const now = Date.now();
    const clip: RecordedClip = {
      id: `rec-${now}-${Math.random().toString(36).slice(2, 7)}`,
      stationId: station.id,
      stationName: station.name,
      stationFavicon: station.favicon,
      fileName: `${sanitizeFileName(station.name)}_${formatStamp(now)}.mp3`,
      createdAt: now,
      durationSec,
      sizeBytes: blob.size,
      blob,
    };

    mp3ChunksRef.current = [];
    recordedBytesRef.current = 0;
    setIsRecording(false);
    setRecordingSeconds(0);
    setRecordingBytes(0);

    if (blob.size > 0) {
      setRecordings((prev) => [clip, ...prev]);
      saveRecordedClip(clip).catch(() => {});
      return clip;
    }
    return null;
  }, [currentStation]);

  // Timer tick while recording
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordingSeconds(Math.floor((Date.now() - recordingStartRef.current) / 1000));
      setRecordingBytes(recordedBytesRef.current);
    }, 250);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const cleanupHls = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
  }, []);

  const playStation = useCallback(
    async (station: RadioStation) => {
      // If recording another station, finalize cleanly first
      if (encoderRef.current) {
        await stopRecording();
      }

      setCurrentStation(station);
      setStatus('loading');
      setErrorMessage(null);
      setRecordingBlockedReason(null);

      const el = ensureAudioElement();
      cleanupHls();
      el.pause();
      el.removeAttribute('src');
      el.load();

      // Wire audio graph inside user gesture
      try {
        ensureAudioGraph();
      } catch {
        // Continue even if AudioContext cannot initialize yet
      }

      const isHlsUrl =
        station.url.toLowerCase().includes('.m3u8') ||
        station.url.toLowerCase().includes('medi1.com/medi1');
      const proxiedUrl = `/api/stream?url=${encodeURIComponent(station.url)}`;

      const attachStandardListeners = (fallbackUrl?: string) => {
        const onPlaying = () => {
          setStatus('playing');
          setErrorMessage(null);
        };
        const onWaiting = () => {
          setStatus('loading');
        };
        const onPause = () => {
          setStatus((prev) => (prev === 'error' ? 'error' : 'paused'));
        };
        const onError = () => {
          if (fallbackUrl && !usingDirectFallbackRef.current) {
            usingDirectFallbackRef.current = true;
            setRecordingBlockedReason(
              'Flux lu en mode direct (enregistrement MP3 indisponible sans proxy CORS).'
            );
            el.crossOrigin = null as unknown as string;
            el.removeAttribute('crossorigin');
            el.src = fallbackUrl;
            el.play().catch(() => {
              setStatus('error');
              setErrorMessage('Impossible de lire ce flux audio.');
            });
            return;
          }
          setStatus('error');
          setErrorMessage('Cette station ne répond pas pour le moment.');
        };

        el.onplaying = onPlaying;
        el.onwaiting = onWaiting;
        el.onpause = onPause;
        el.onerror = onError;
      };

      usingDirectFallbackRef.current = false;

      if (isHlsUrl && Hls.isSupported()) {
        const startHls = (srcUrl: string, allowRetryProxy: boolean) => {
          cleanupHls();
          const hls = new Hls({
            enableWorker: true,
            lowLatencyMode: true,
          });
          hlsRef.current = hls;
          hls.loadSource(srcUrl);
          hls.attachMedia(el);

          el.onplaying = () => {
            setStatus('playing');
            setErrorMessage(null);
          };
          el.onwaiting = () => setStatus('loading');
          el.onpause = () => setStatus((prev) => (prev === 'error' ? 'error' : 'paused'));

          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            el.play().catch(() => {
              setStatus('paused');
            });
          });

          hls.on(Hls.Events.ERROR, (_event, data) => {
            if (data.fatal) {
              if (allowRetryProxy) {
                startHls(proxiedUrl, false);
              } else {
                setStatus('error');
                setErrorMessage('Flux HLS temporairement indisponible.');
              }
            }
          });
        };

        el.crossOrigin = 'anonymous';
        startHls(proxiedUrl, false);
        return;
      }

      // Standard MP3 / AAC stream or Safari native HLS
      el.crossOrigin = 'anonymous';
      attachStandardListeners(station.url);
      el.src = proxiedUrl;
      try {
        await el.play();
      } catch {
        // Wait for fallback or user gesture
      }
    },
    [cleanupHls, ensureAudioElement, ensureAudioGraph, stopRecording]
  );

  const togglePlay = useCallback(async () => {
    const el = ensureAudioElement();
    if (status === 'idle' || status === 'error' || !el.src) {
      await playStation(currentStation);
      return;
    }

    if (el.paused) {
      try {
        ensureAudioGraph();
        setStatus('loading');
        await el.play();
        setStatus('playing');
      } catch {
        await playStation(currentStation);
      }
    } else {
      if (encoderRef.current) {
        await stopRecording();
      }
      el.pause();
      setStatus('paused');
    }
  }, [currentStation, ensureAudioElement, ensureAudioGraph, playStation, status, stopRecording]);

  const startRecording = useCallback(async () => {
    if (encoderRef.current) return;

    if (usingDirectFallbackRef.current) {
      setRecordingBlockedReason(
        'Enregistrement MP3 indisponible sur ce flux sans proxy CORS.'
      );
      return;
    }

    if (status !== 'playing') {
      await playStation(currentStation);
    }

    const ctx = ensureAudioGraph();
    const analyser = analyserRef.current;
    if (!ctx || !analyser) {
      setRecordingBlockedReason("Initialisation audio en cours, réessayez dans un instant.");
      return;
    }

    const sampleRate = ctx.sampleRate || 44100;
    const encoder = new Mp3Encoder(2, sampleRate, 128);
    const processor = ctx.createScriptProcessor(4096, 2, 2);
    const muteSink = ctx.createGain();
    muteSink.gain.value = 0;

    mp3ChunksRef.current = [];
    recordedBytesRef.current = 0;
    recordingStartRef.current = Date.now();
    recordingStationRef.current = currentStation;

    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      if (!encoderRef.current) return;
      const leftFloat = event.inputBuffer.getChannelData(0);
      const rightFloat =
        event.inputBuffer.numberOfChannels > 1
          ? event.inputBuffer.getChannelData(1)
          : leftFloat;

      const leftPcm = floatTo16BitPCM(leftFloat);
      const rightPcm = floatTo16BitPCM(rightFloat);
      const encoded = encoderRef.current.encodeBuffer(leftPcm, rightPcm);
      if (encoded.length > 0) {
        mp3ChunksRef.current.push(new Uint8Array(encoded));
        recordedBytesRef.current += encoded.length;
      }
    };

    analyser.connect(processor);
    processor.connect(muteSink);
    muteSink.connect(ctx.destination);

    encoderRef.current = encoder;
    processorRef.current = processor;
    muteSinkRef.current = muteSink;

    setRecordingBlockedReason(null);
    setRecordingSeconds(0);
    setRecordingBytes(0);
    setIsRecording(true);
  }, [currentStation, ensureAudioGraph, playStation, status]);

  const setVolume = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(1, next));
      setVolumeState(clamped);
      if (clamped > 0 && isMuted) {
        setIsMuted(false);
      }
      if (audioRef.current) {
        audioRef.current.volume = clamped;
      }
      if (gainNodeRef.current) {
        gainNodeRef.current.gain.value = clamped;
      }
    },
    [isMuted]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
      }
      if (gainNodeRef.current) {
        gainNodeRef.current.gain.value = next ? 0 : volume;
      }
      return next;
    });
  }, [volume]);

  const removeRecording = useCallback(async (id: string) => {
    setRecordings((prev) => prev.filter((item) => item.id !== id));
    await deleteRecordedClip(id).catch(() => {});
  }, []);

  const renameRecording = useCallback(async (id: string, nextName: string) => {
    const clean = nextName.trim().endsWith('.mp3') ? nextName.trim() : `${nextName.trim()}.mp3`;
    setRecordings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, fileName: clean } : item))
    );
    await renameRecordedClip(id, clean).catch(() => {});
  }, []);

  const downloadRecording = useCallback((clip: RecordedClip) => {
    const url = URL.createObjectURL(clip.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = clip.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupHls();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [cleanupHls]);

  return {
    currentStation,
    status,
    errorMessage,
    volume,
    isMuted,
    isRecording,
    recordingSeconds,
    recordingBytes,
    recordings,
    analyserNode,
    recordingBlockedReason,
    playStation,
    togglePlay,
    startRecording,
    stopRecording,
    setVolume,
    toggleMute,
    removeRecording,
    renameRecording,
    downloadRecording,
  };
}
