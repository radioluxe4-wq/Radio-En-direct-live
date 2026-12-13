import { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  isRecording: boolean;
  isDark: boolean;
  height?: number;
}

export function AudioVisualizer({
  analyser,
  isPlaying,
  isRecording,
  isDark,
  height = 84,
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const smoothedRef = useRef<Float32Array>(new Float32Array(40));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let phase = 0;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);

    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.width / dpr;
      const h = canvas.height / dpr;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, h);

      const barCount = Math.min(40, Math.max(24, Math.floor(width / 9)));
      const gap = 3;
      const totalGap = gap * (barCount - 1);
      const barWidth = Math.max(2, (width - totalGap) / barCount);
      const midY = h / 2;

      if (analyser && freqData && isPlaying) {
        analyser.getByteFrequencyData(freqData);
      }

      // Check if analyser actually has signal (some browsers briefly report 0 on buffer)
      let hasLiveSignal = false;
      if (freqData && isPlaying) {
        for (let i = 0; i < Math.min(freqData.length, 24); i += 1) {
          if (freqData[i] > 2) {
            hasLiveSignal = true;
            break;
          }
        }
      }

      phase += isPlaying && !prefersReducedMotion ? 0.065 : 0.012;

      // Subtle center horizon line
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();

      for (let i = 0; i < barCount; i += 1) {
        let target = 0.06;

        if (isPlaying) {
          if (hasLiveSignal && freqData) {
            const binIdx = Math.min(
              freqData.length - 1,
              Math.floor((i / barCount) * (freqData.length * 0.72))
            );
            target = Math.max(0.08, freqData[binIdx] / 255);
          } else if (!prefersReducedMotion) {
            // Smooth acoustic harmonic fallback when stream buffers or CORS restricts analyser
            const norm = i / barCount;
            const envelope = Math.sin(norm * Math.PI);
            const wave1 = Math.sin(phase * 1.4 + i * 0.35) * 0.28 + 0.34;
            const wave2 = Math.cos(phase * 2.1 - i * 0.22) * 0.18 + 0.2;
            target = Math.min(0.92, Math.max(0.1, (wave1 + wave2) * (0.45 + envelope * 0.55)));
          } else {
            target = 0.28;
          }
        }

        const prev = smoothedRef.current[i] ?? 0.06;
        const next = prev + (target - prev) * (isPlaying ? 0.24 : 0.12);
        smoothedRef.current[i] = next;

        const barHeight = Math.max(4, next * (h * 0.86));
        const x = i * (barWidth + gap);
        const y = midY - barHeight / 2;
        const radius = Math.min(barWidth / 2, 3);

        // Center bars brighter with signal crimson when recording or active
        const centerWeight = 1 - Math.abs(i / (barCount - 1) - 0.5) * 1.2;
        if (isRecording) {
          ctx.fillStyle = `rgba(225, 29, 72, ${0.45 + next * 0.55})`;
        } else if (isPlaying) {
          if (i % 5 === 0 || centerWeight > 0.65) {
            ctx.fillStyle = `rgba(225, 29, 72, ${0.4 + next * 0.55})`;
          } else {
            ctx.fillStyle = isDark
              ? `rgba(241, 245, 249, ${0.22 + next * 0.55})`
              : `rgba(15, 23, 42, ${0.22 + next * 0.55})`;
          }
        } else {
          ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(100, 116, 139, 0.22)';
        }

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, radius);
        ctx.fill();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [analyser, isPlaying, isRecording, isDark, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height: `${height}px` }}
      className="w-full block"
      aria-label="Visualiseur audio en direct"
    />
  );
}
