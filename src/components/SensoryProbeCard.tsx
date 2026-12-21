import React, { useRef, useState } from 'react';
import { Check, Copy, Image as ImageIcon, Upload, Volume2 } from 'lucide-react';
import {
  probeAudioSamples,
  probeImagePixels,
  type AudioProbeResult,
  type FrameProbeResult,
} from '../engine/sensoryProbe';
import type { Lang } from '../i18n/labels';

interface SensoryProbeCardProps {
  lang: Lang;
}

function generateProceduralHitPcm(kind: 'juicy' | 'flat', sampleRate = 44100): Float32Array {
  const durationSec = 0.28;
  const n = Math.floor(sampleRate * durationSec);
  const buf = new Float32Array(n);

  if (kind === 'juicy') {
    // Real punchy combat hit: 12ms crisp broadband transient crack + 115Hz->44Hz sub-bass drop
    let phase = 0;
    let seed = 1337;
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      const freq = 44 + 78 * Math.exp(-t * 32);
      phase += (2 * Math.PI * freq) / sampleRate;
      const subEnv = Math.exp(-t * 14);
      const sub = Math.sin(phase) * subEnv * 0.84;

      // Deterministic LCG noise burst for initial impact transient
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const noise = (seed / 0xffffffff) * 2 - 1;
      const crackEnv = Math.exp(-t * 95);
      const crack = noise * crackEnv * 0.42;

      buf[i] = Math.max(-0.96, Math.min(0.96, sub + crack));
    }
  } else {
    // Dry flat prototype click: quiet steady mid-high 540Hz sine beep with flat envelope
    for (let i = 0; i < n; i++) {
      const t = i / sampleRate;
      const env = t < 0.01 ? t / 0.01 : t > durationSec - 0.02 ? (durationSec - t) / 0.02 : 1.0;
      buf[i] = Math.sin(2 * Math.PI * 540 * t) * 0.14 * Math.max(0, env);
    }
  }
  return buf;
}

function playPcmBuffer(samples: Float32Array, sampleRate = 44100): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const audioBuf = ctx.createBuffer(1, samples.length, sampleRate);
    audioBuf.copyToChannel(new Float32Array(samples), 0);
    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    const gain = ctx.createGain();
    gain.gain.value = 0.25;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    src.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // Headless or autoplay-blocked browsers simply skip audible playback while keeping real DSP probe
  }
}

function renderSyntheticFrame(kind: 'clean' | 'soup'): {
  result: FrameProbeResult;
  previewUrl: string;
} {
  const w = 128;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  if (kind === 'clean') {
    // Cohesive twilight palette with strong figure-ground focal contrast
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(1, '#1E293B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle ground horizon band
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, h - 20, w, 20);

    // Clear focal hero silhouette in center
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 2, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(w / 2 - 4, h / 2 - 6, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Visual soup: high-frequency rainbow noise + chaotic neon flashes + blown highlights
    const img = ctx.createImageData(w, h);
    let seed = 424242;
    const palette: Array<[number, number, number]> = [
      [255, 0, 128],
      [0, 255, 190],
      [255, 245, 0],
      [80, 0, 255],
      [255, 70, 0],
      [255, 255, 255],
      [10, 10, 14],
    ];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const pick = palette[((x * 3 + y * 5 + (seed >>> 24)) >>> 0) % palette.length];
        const idx = (y * w + x) * 4;
        img.data[idx] = pick[0];
        img.data[idx + 1] = pick[1];
        img.data[idx + 2] = pick[2];
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Overlapping blown-out bloom flashes
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.arc(((i * 29) % 110) + 9, ((i * 23) % 78) + 9, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const imageData = ctx.getImageData(0, 0, w, h);
  const result = probeImagePixels(imageData.data, w, h);
  return { result, previewUrl: canvas.toDataURL('image/png') };
}

export const SensoryProbeCard: React.FC<SensoryProbeCardProps> = ({ lang }) => {
  const [audioRes, setAudioRes] = useState<{ label: string; data: AudioProbeResult } | null>(null);
  const [frameRes, setFrameRes] = useState<{
    label: string;
    data: FrameProbeResult;
    previewUrl: string;
  } | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'audio' | 'frame' | null>(null);

  const audioFileRef = useRef<HTMLInputElement | null>(null);
  const imageFileRef = useRef<HTMLInputElement | null>(null);

  const runSyntheticAudio = (kind: 'juicy' | 'flat') => {
    setProbeError(null);
    const sampleRate = 44100;
    const pcm = generateProceduralHitPcm(kind, sampleRate);
    playPcmBuffer(pcm, sampleRate);
    const data = probeAudioSamples(pcm, sampleRate);
    setAudioRes({
      label: kind === 'juicy' ? 'Synthesized Juicy Hit SFX (280ms)' : 'Synthesized Flat Click SFX (280ms)',
      data,
    });
  };

  const runSyntheticFrame = (kind: 'clean' | 'soup') => {
    setProbeError(null);
    try {
      const { result, previewUrl } = renderSyntheticFrame(kind);
      setFrameRes({
        label: kind === 'clean' ? 'Clean Silhouette Frame (128×96)' : 'Visual Soup Clutter Frame (128×96)',
        data: result,
        previewUrl,
      });
    } catch (err) {
      setProbeError(err instanceof Error ? err.message : 'Frame probe failed.');
    }
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProbeError(null);
    try {
      const arrayBuf = await file.arrayBuffer();
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) throw new Error('Web Audio API unavailable in this browser.');
      const ctx = new AudioCtx();
      try {
        const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
        const ch0 = decoded.getChannelData(0);
        const maxSamples = Math.min(ch0.length, decoded.sampleRate * 10);
        const mono = new Float32Array(maxSamples);
        if (decoded.numberOfChannels > 1) {
          const ch1 = decoded.getChannelData(1);
          for (let i = 0; i < maxSamples; i++) mono[i] = 0.5 * (ch0[i] + ch1[i]);
        } else {
          mono.set(ch0.subarray(0, maxSamples));
        }
        const data = probeAudioSamples(mono, decoded.sampleRate);
        setAudioRes({ label: file.name, data });
      } finally {
        void ctx.close().catch(() => {});
      }
    } catch (err) {
      setProbeError(err instanceof Error ? err.message : 'Could not decode audio file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProbeError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const maxEdge = 160;
          const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
          const w = Math.max(2, Math.round(img.width * scale));
          const h = Math.max(2, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw new Error('Canvas 2D context unavailable.');
          ctx.drawImage(img, 0, 0, w, h);
          const pixels = ctx.getImageData(0, 0, w, h);
          const data = probeImagePixels(pixels.data, w, h);
          setFrameRes({
            label: `${file.name} (${img.width}×${img.height})`,
            data,
            previewUrl: canvas.toDataURL('image/png'),
          });
        } catch (err) {
          setProbeError(err instanceof Error ? err.message : 'Could not probe image pixels.');
        }
      };
      img.onerror = () => setProbeError('Unsupported image format.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const copySnippet = async (kind: 'audio' | 'frame', obj: Record<string, number>) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(obj));
      setCopiedKey(kind);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            {lang === 'ar'
              ? 'فاحص الأصول الحسية الحقيقي (DSP للصوت + Sobel للصور — الدائرة #8)'
              : 'Live Frame & Audio Sensory Probe (Real Signal DSP + Sobel Clutter)'}
          </h2>
          <p className="text-[11px] font-mono text-slate-500 mt-0.5">
            MCP: probe_sensory_asset · HTTP: POST /api/embody/probe-sensory · Zero-dependency psychophysical extraction
          </p>
        </div>
        <span className="text-[11px] font-mono text-slate-500">
          {lang === 'ar' ? 'ارفع صوت/صورة حقيقية أو جرّب الاختبار الفوري' : 'Upload real WAV/MP3/PNG or run 1-click signal test'}
        </span>
      </div>

      {probeError && (
        <div role="alert" className="text-xs font-mono text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-2">
          ✖ {probeError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Audio SFX Transient & Sub-Bass Probe */}
        <div className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50/30">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-indigo-600 shrink-0" />
              <h3 className="text-xs font-semibold text-slate-900">
                {lang === 'ar' ? 'فاحص الصوت والضربات (Audio Punch & Clarity)' : 'Audio SFX Impact Probe (PCM / WAV / MP3)'}
              </h3>
            </div>
            <input
              ref={audioFileRef}
              type="file"
              accept="audio/*"
              onChange={(e) => void handleUploadAudio(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => audioFileRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded"
            >
              <Upload className="w-3 h-3" />
              <span>{lang === 'ar' ? 'رفع صوت' : 'Upload Audio'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="probe-juicy-sfx-btn"
              onClick={() => runSyntheticAudio('juicy')}
              className="px-2.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded transition-colors"
            >
              {lang === 'ar' ? 'توليد وفحص ضربة Juicy' : 'Synthesize & Probe Juicy Hit SFX'}
            </button>
            <button
              type="button"
              data-testid="probe-flat-sfx-btn"
              onClick={() => runSyntheticAudio('flat')}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded transition-colors"
            >
              {lang === 'ar' ? 'توليد وفحص نقرة جافة' : 'Synthesize & Probe Flat Click SFX'}
            </button>
          </div>

          {audioRes ? (
            <div dir="ltr" data-testid="audio-probe-result" className="space-y-2.5 pt-2 border-t border-slate-200/80 text-left">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                <span className="font-mono text-slate-600 truncate">{audioRes.label}</span>
                <span
                  className={`font-mono font-semibold ${
                    audioRes.data.verdict === 'PUNCHY_JUICY_HIT'
                      ? 'text-emerald-700'
                      : audioRes.data.verdict === 'CLIPPED_HARSH'
                        ? 'text-rose-700'
                        : audioRes.data.verdict === 'CLEAN_IMPACT'
                          ? 'text-blue-700'
                          : 'text-amber-700'
                  }`}
                >
                  {audioRes.data.verdict === 'PUNCHY_JUICY_HIT' ? '● ' : audioRes.data.verdict === 'CLIPPED_HARSH' ? '✖ ' : '▲ '}
                  {audioRes.data.verdict}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="text-[10px] text-slate-500 uppercase">audio_punch</div>
                  <div className="text-base font-bold text-indigo-700">{audioRes.data.audio_punch.toFixed(3)}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="text-[10px] text-slate-500 uppercase">audio_clarity</div>
                  <div className="text-base font-bold text-slate-900">{audioRes.data.audio_clarity.toFixed(3)}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="text-[10px] text-slate-500 uppercase">Crest / Sub</div>
                  <div className="text-xs font-semibold text-slate-800 mt-0.5">
                    {audioRes.data.crest_factor_db.toFixed(1)} dB · {Math.round(audioRes.data.low_end_weight * 100)}%
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{audioRes.data.summary}</p>

              <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[11px] font-mono text-slate-700">
                <span className="truncate">
                  {`{"audio_punch":${audioRes.data.audio_punch},"audio_clarity":${audioRes.data.audio_clarity}}`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void copySnippet('audio', {
                      audio_punch: audioRes.data.audio_punch,
                      audio_clarity: audioRes.data.audio_clarity,
                    })
                  }
                  className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 shrink-0"
                >
                  {copiedKey === 'audio' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'audio' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 pt-1">
              {lang === 'ar'
                ? 'يقيس ميل البداية اللحظية (35ms)، معامل القمة (Crest Factor)، ووزن الترددات المنخفضة (<180Hz) لإنتاج audio_punch حقيقي.'
                : 'Measures 35ms transient onset slope, crest factor (dB), 180 Hz sub-bass thump weight, and digital clipping to emit real Circuit #8 audio_punch.'}
            </p>
          )}
        </div>

        {/* Right: Visual Frame Readability & Clutter Probe */}
        <div className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50/30">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-teal-600 shrink-0" />
              <h3 className="text-xs font-semibold text-slate-900">
                {lang === 'ar' ? 'فاحص وضوح الإطار وفوضى VFX (Sobel + Palette)' : 'Visual Frame Clarity & VFX Clutter Probe (PNG / JPG)'}
              </h3>
            </div>
            <input
              ref={imageFileRef}
              type="file"
              accept="image/*"
              onChange={handleUploadImage}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => imageFileRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded"
            >
              <Upload className="w-3 h-3" />
              <span>{lang === 'ar' ? 'رفع صورة' : 'Upload Frame'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="probe-clean-frame-btn"
              onClick={() => runSyntheticFrame('clean')}
              className="px-2.5 py-1.5 text-xs font-medium text-white bg-teal-600 hover:bg-teal-700 rounded transition-colors"
            >
              {lang === 'ar' ? 'فحص إطار واضح ونظيف' : 'Probe Clean Silhouette Frame'}
            </button>
            <button
              type="button"
              data-testid="probe-soup-frame-btn"
              onClick={() => runSyntheticFrame('soup')}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded transition-colors"
            >
              {lang === 'ar' ? 'فحص إطار فوضى بصرية' : 'Probe Visual Soup Frame'}
            </button>
          </div>

          {frameRes ? (
            <div dir="ltr" data-testid="frame-probe-result" className="space-y-2.5 pt-2 border-t border-slate-200/80 text-left">
              <div className="flex items-start gap-3">
                <img
                  src={frameRes.previewUrl}
                  alt={frameRes.label}
                  className="w-20 h-15 object-cover rounded border border-slate-300 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-600 truncate">{frameRes.label}</span>
                    <span
                      className={`font-mono font-semibold ${
                        frameRes.data.verdict === 'CRISP_READABLE'
                          ? 'text-emerald-700'
                          : frameRes.data.verdict === 'VISUAL_SOUP_CROWDED'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {frameRes.data.verdict === 'CRISP_READABLE'
                        ? '● '
                        : frameRes.data.verdict === 'VISUAL_SOUP_CROWDED'
                          ? '✖ '
                          : '▲ '}
                      {frameRes.data.verdict}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{frameRes.data.summary}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="text-[10px] text-slate-500 uppercase">visual_clarity</div>
                  <div className="text-base font-bold text-teal-700">{frameRes.data.visual_clarity.toFixed(3)}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="text-[10px] text-slate-500 uppercase">vfx_clutter</div>
                  <div
                    className={`text-base font-bold ${
                      frameRes.data.vfx_clutter >= 0.5 ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    {frameRes.data.vfx_clutter.toFixed(3)}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded p-2">
                  <div className="text-[10px] text-slate-500 uppercase">art_cohesion</div>
                  <div className="text-base font-bold text-slate-900">{frameRes.data.art_cohesion.toFixed(3)}</div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded px-2.5 py-1.5 text-[11px] font-mono text-slate-700">
                <span className="truncate">
                  {`{"visual_clarity":${frameRes.data.visual_clarity},"vfx_clutter":${frameRes.data.vfx_clutter},"art_cohesion":${frameRes.data.art_cohesion}}`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void copySnippet('frame', {
                      visual_clarity: frameRes.data.visual_clarity,
                      vfx_clutter: frameRes.data.vfx_clutter,
                      art_cohesion: frameRes.data.art_cohesion,
                    })
                  }
                  className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 shrink-0"
                >
                  {copiedKey === 'frame' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'frame' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 pt-1">
              {lang === 'ar'
                ? 'يحسب تباين الشكل والخلفية (Figure-Ground) وكثافة حواف Sobel وتناغم الألوان الدائري لاكتشاف الفوضى البصرية حقيقياً.'
                : 'Computes Rec.709 RMS luminance contrast, Sobel edge density (Rosenholtz clutter), figure-ground separation, and circular hue cohesion directly from pixels.'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
