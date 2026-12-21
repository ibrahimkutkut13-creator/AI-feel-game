import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, ChevronDown, ChevronUp, Copy, Pause, Play, RotateCcw } from 'lucide-react';
import { PERSONA_ORDER } from '../engine/funsim';
import { SCIENTIFIC_CITATIONS } from '../engine/citations';
import {
  EMOTION_META,
  SomaEngine,
  type AffectPoint,
  type EmotionKey,
} from '../engine/soma';
import { SCENARIOS } from '../engine/scenarios';
import type { EngineWeights, PersonaKey, TelemetryRecord } from '../engine/types';
import { PERSONA_LABELS, type Lang } from '../i18n/labels';

interface EmbodiedFeelViewProps {
  activeRecords: TelemetryRecord[];
  activeSessionName: string;
  primaryPersona: PersonaKey;
  onChangePersona: (p: PersonaKey) => void;
  onSelectScenario: (scenarioKey: string) => void;
  onLoadDiskSession: (sessionId: string) => Promise<void>;
  weights: EngineWeights;
  lang: Lang;
}

const POSITIVE_KEYS: EmotionKey[] = [
  'flow_locked_in',
  'clutch_electric',
  'triumph_catharsis',
  'awe_wonder',
  'curiosity_pull',
  'dread_suspense',
  'warm_relief',
];

const NEGATIVE_KEYS: EmotionKey[] = [
  'unfair_betrayal',
  'panic_overwhelm',
  'burnout_exhaustion',
  'hollow_deja_vu',
  'dead_boredom',
];

export const EmbodiedFeelView: React.FC<EmbodiedFeelViewProps> = ({
  activeRecords,
  activeSessionName,
  primaryPersona,
  onChangePersona,
  onSelectScenario,
  onLoadDiskSession,
  weights,
  lang,
}) => {
  const [cursorIdx, setCursorIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(2);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [showCitations, setShowCitations] = useState(false);

  const soma = useMemo(() => new SomaEngine(0.2, undefined, weights), [weights]);

  const experience = useMemo(
    () => soma.analyzeExperience(activeRecords, primaryPersona, 12),
    [soma, activeRecords, primaryPersona]
  );

  const timeline = experience.affect_timeline;

  // Reset playhead cleanly when switching sessions
  useEffect(() => {
    setPlaying(false);
    // Start at the most emotionally salient beat (or quit peak) so first load is immediately vivid!
    if (experience.felt_beats.length > 1) {
      const interesting =
        experience.felt_beats.find(
          (b) =>
            b.dominant_emotion === 'unfair_betrayal' ||
            b.dominant_emotion === 'clutch_electric' ||
            b.dominant_emotion === 'triumph_catharsis' ||
            b.somatic_flash
        ) ?? experience.felt_beats[Math.min(2, experience.felt_beats.length - 1)];
      const idx = timeline.findIndex((p) => p.t >= interesting.t);
      setCursorIdx(idx >= 0 ? idx : 0);
    } else {
      setCursorIdx(0);
    }
  }, [activeRecords, primaryPersona, experience.felt_beats, timeline]);

  // Live playback loop
  useEffect(() => {
    if (!playing || timeline.length === 0) return;
    const intervalMs = Math.round(200 / speed);
    const id = window.setInterval(() => {
      setCursorIdx((prev) => {
        if (prev >= timeline.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [playing, speed, timeline.length]);

  const current: AffectPoint | undefined = timeline[Math.min(cursorIdx, Math.max(0, timeline.length - 1))];
  const liveMonologue = useMemo(
    () => (current ? soma.synthesizeFirstPersonBeat(current) : ''),
    [soma, current]
  );

  const handleCopyMcpPayload = async () => {
    const { affect_timeline: _omit, ...mcpPayload } = experience;
    try {
      await navigator.clipboard.writeText(JSON.stringify(mcpPayload, null, 2));
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      setCopiedPayload(false);
    }
  };

  const jumpToTime = (t: number) => {
    setPlaying(false);
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < timeline.length; i++) {
      const d = Math.abs(timeline[i].t - t);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    setCursorIdx(bestIdx);
  };

  if (!current) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
        No telemetry samples loaded.
      </div>
    );
  }

  const domMeta = EMOTION_META[current.dominant_emotion];
  const secMeta = EMOTION_META[current.secondary_emotion];
  const totalDur = timeline[timeline.length - 1]?.t ?? 1;

  // Autonomic HR & HRV SVG chart geometry
  const bioW = 540;
  const bioH = 165;
  const bPadL = 40;
  const bPadR = 16;
  const bPadT = 20;
  const bPadB = 24;
  const bPlotW = bioW - bPadL - bPadR;
  const bPlotH = bioH - bPadT - bPadB;

  const bx = (t: number) => bPadL + (t / Math.max(0.1, totalDur)) * bPlotW;
  const byHr = (hr: number) => bPadT + bPlotH * (1 - Math.max(0, Math.min(1, (hr - 55) / 120)));
  const byHrv = (hrv: number) => bPadT + bPlotH * (1 - Math.max(0, Math.min(1, (hrv - 10) / 90)));

  const hrPath = timeline
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${bx(p.t).toFixed(1)} ${byHr(p.somatic.hr_bpm).toFixed(1)}`)
    .join(' ');
  const hrvPath = timeline
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${bx(p.t).toFixed(1)} ${byHrv(p.somatic.hrv_ms).toFixed(1)}`)
    .join(' ');
  const quitPath = timeline
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${bx(p.t).toFixed(1)} ${(bPadT + bPlotH * (1 - p.cognitive_modulators.impatience_quit_urge)).toFixed(1)}`
    )
    .join(' ');

  // PAD Phase Plane SVG geometry (Valence [-1..1] x Arousal [0..1])
  const padW = 360;
  const padH = 230;
  const pPadL = 36;
  const pPadR = 18;
  const pPadT = 20;
  const pPadB = 28;
  const pPlotW = padW - pPadL - pPadR;
  const pPlotH = padH - pPadT - pPadB;
  const pxVal = (v: number) => pPadL + ((v + 1) / 2) * pPlotW;
  const pyAro = (a: number) => pPadT + (1 - a) * pPlotH;

  const padPath = timeline
    .slice(0, cursorIdx + 1)
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${pxVal(p.pad.pleasure).toFixed(1)} ${pyAro(p.pad.arousal).toFixed(1)}`)
    .join(' ');

  const cog = current.cognitive_modulators;
  const quitPct = Math.round(cog.impatience_quit_urge * 100);

  return (
    <div className="space-y-6">
      {/* Top Interoceptive Replay & Build Selector Strip */}
      <section className="bg-white border border-slate-200 rounded-lg px-5 py-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-base font-semibold text-slate-900">
              {lang === 'ar'
                ? 'محرك الشعور الداخلي SomaEngine v3.0 — التجربة الشعورية الحية للذكاء الاصطناعي'
                : 'SomaEngine v3.0 — Embodied Interoceptive Emotion Core'}
            </h1>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {lang === 'ar'
                ? 'الدائرتان #6 و #7 (الاستدلال النشط -dFE/dt، نبض القلب وتوتر العضلات، 12 شعوراً، وذاكرة العلامات الجسدية لداماسيو) تتيح لنموذج الذكاء الاصطناعي عيش مشاعر اللعبة لحظة بلحظة.'
                : 'Circuits #6 & #7 (Active Inference -dFE/dt, Autonomic HR/HRV, 3D PAD, 12 Game Emotions, Damasio Somatic Markers & Cognitive Modulators) let an AI coding model literally relive and feel your game beat-by-beat.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyMcpPayload()}
              data-testid="copy-mcp-felt-btn"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
            >
              {copiedPayload ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {copiedPayload
                  ? lang === 'ar'
                    ? 'تم نسخ حمولة الشعور'
                    : 'Copied MCP Felt Payload'
                  : lang === 'ar'
                    ? 'نسخ حمولة الشعور لـ MCP'
                    : 'Copy MCP Felt Payload'}
              </span>
            </button>
          </div>
        </div>

        {/* Quick Experience Presets + Persona Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] font-mono uppercase text-slate-400 mr-1">
              {lang === 'ar' ? 'تجربة سريعة:' : 'Relive:'}
            </span>
            <button
              type="button"
              onClick={() => void onLoadDiskSession('demo_build_v1')}
              className="px-2.5 py-1 text-xs font-mono border border-slate-200 rounded hover:border-blue-600 hover:text-blue-700 bg-slate-50"
            >
              demo_build_v1 (Broken)
            </button>
            <button
              type="button"
              onClick={() => void onLoadDiskSession('demo_build_v3')}
              className="px-2.5 py-1 text-xs font-mono border border-slate-200 rounded hover:border-blue-600 hover:text-blue-700 bg-slate-50"
            >
              demo_build_v3 (Enhanced)
            </button>
            {SCENARIOS.filter((s) =>
              ['clutch_duel', 'toxic_injection', 'reskinned_clones', 'fair_boss', 'sawtooth_ideal'].includes(s.key)
            ).map((sc) => (
              <button
                key={sc.key}
                type="button"
                onClick={() => onSelectScenario(sc.key)}
                className="px-2.5 py-1 text-xs border border-slate-200 rounded hover:border-blue-600 hover:text-blue-700 bg-white"
              >
                {lang === 'ar' ? sc.labelAr : sc.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded" role="group" aria-label="Embodied persona">
            {PERSONA_ORDER.map((pk) => (
              <button
                key={pk}
                type="button"
                onClick={() => onChangePersona(pk)}
                aria-pressed={primaryPersona === pk}
                className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                  primaryPersona === pk
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {PERSONA_LABELS[pk][lang]}
              </button>
            ))}
          </div>
        </div>

        {/* Temporal Playback Controls & Scrubber */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              if (cursorIdx >= timeline.length - 1) setCursorIdx(0);
              setPlaying((p) => !p);
            }}
            data-testid="soma-play-btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? (lang === 'ar' ? 'إيقاف' : 'Pause') : (lang === 'ar' ? 'عيش التجربة' : 'Relive Play')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setCursorIdx(0);
            }}
            aria-label="Reset replay to start"
            className="p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1 text-[11px] font-mono">
            {([1, 2, 4] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`px-2 py-1 rounded border ${
                  speed === sp
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>

          <div className="flex-1 min-w-[200px] flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={Math.max(0, timeline.length - 1)}
              value={cursorIdx}
              onChange={(e) => {
                setPlaying(false);
                setCursorIdx(Number(e.target.value));
              }}
              aria-label="Emotional replay timeline scrubber"
              className="w-full accent-blue-600 cursor-pointer"
            />
            <span className="text-xs font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
              t={current.t.toFixed(1)}s / {totalDur.toFixed(1)}s
            </span>
          </div>
        </div>
      </section>

      {/* Live First-Person Interoceptive Monologue (at current playhead t) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              {activeSessionName} · {current.zone}
            </span>
            <span
              data-testid="live-dominant-emotion"
              className="text-sm font-semibold"
              style={{ color: domMeta.color }}
            >
              ● {lang === 'ar' ? domMeta.labelAr : domMeta.label} ({Math.round(current.dominant_intensity * 100)}%)
            </span>
            <span className="text-xs font-mono text-slate-500">
              + {lang === 'ar' ? secMeta.labelAr : secMeta.label} ({Math.round(current.secondary_intensity * 100)}%)
            </span>
          </div>

          <div
            dir="ltr"
            className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-slate-600"
          >
            <span>
              P <strong className="text-slate-900">{current.pad.pleasure >= 0 ? '+' : ''}{current.pad.pleasure.toFixed(2)}</strong>
            </span>
            <span>
              A <strong className="text-slate-900">{current.pad.arousal.toFixed(2)}</strong>
            </span>
            <span>
              D <strong className="text-slate-900">{current.pad.dominance >= 0 ? '+' : ''}{current.pad.dominance.toFixed(2)}</strong>
            </span>
            <span>
              -dFE/dt{' '}
              <strong
                className={
                  current.active_inference.error_reduction_velocity >= 0.1
                    ? 'text-emerald-700'
                    : current.active_inference.error_reduction_velocity <= -0.1
                      ? 'text-rose-700'
                      : 'text-slate-900'
                }
              >
                {current.active_inference.error_reduction_velocity >= 0 ? '+' : ''}
                {current.active_inference.error_reduction_velocity.toFixed(2)}
              </strong>
            </span>
          </div>
        </div>

        <p
          dir="ltr"
          data-testid="live-felt-monologue"
          className="text-sm text-slate-900 leading-relaxed mt-3 font-medium text-left"
        >
          “{liveMonologue}”
        </p>

        {current.somatic.somatic_flash && (
          <div
            dir="ltr"
            className="mt-3 text-xs font-mono text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-2 text-left"
          >
            ▲ DAMASIO SOMATIC MARKER FLASH: {current.somatic.somatic_flash}
          </div>
        )}
      </section>

      {/* Main 2-Column Affective Lab Stage */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Autonomic Body + Cognitive Modulators + Damasio Memory */}
        <div className="xl:col-span-6 space-y-6">
          {/* Autonomic Interoception Monitor */}
          <section className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {lang === 'ar' ? 'المراقب الجسدي اللاإرادي (HR · HRV · Gut-Drop)' : 'Autonomic Interoception Monitor'}
                </h2>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                  Sympathetic HR (bpm) · Parasympathetic Vagal HRV (ms) · Quit Impulse
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {current.somatic.breath_rate_rpm} rpm breath
              </span>
            </div>

            <div dir="ltr" className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-left">
              <div className="border border-slate-100 bg-slate-50/50 rounded p-2.5">
                <div className="text-[10px] font-mono uppercase text-slate-500">Heart Rate</div>
                <div className="text-xl font-mono font-bold text-rose-700 tabular-nums mt-0.5">
                  {Math.round(current.somatic.hr_bpm)}
                  <span className="text-[11px] font-normal text-slate-400 ml-1">bpm</span>
                </div>
              </div>
              <div className="border border-slate-100 bg-slate-50/50 rounded p-2.5">
                <div className="text-[10px] font-mono uppercase text-slate-500">Vagal HRV</div>
                <div className="text-xl font-mono font-bold text-emerald-700 tabular-nums mt-0.5">
                  {Math.round(current.somatic.hrv_ms)}
                  <span className="text-[11px] font-normal text-slate-400 ml-1">ms</span>
                </div>
              </div>
              <div className="border border-slate-100 bg-slate-50/50 rounded p-2.5">
                <div className="text-[10px] font-mono uppercase text-slate-500">Gut-Drop</div>
                <div
                  className={`text-xl font-mono font-bold tabular-nums mt-0.5 ${
                    current.somatic.gut_drop >= 0.15
                      ? 'text-emerald-700'
                      : current.somatic.gut_drop <= -0.15
                        ? 'text-rose-700'
                        : 'text-slate-800'
                  }`}
                >
                  {current.somatic.gut_drop >= 0 ? '+' : ''}
                  {current.somatic.gut_drop.toFixed(2)}
                </div>
              </div>
              <div className="border border-slate-100 bg-slate-50/50 rounded p-2.5">
                <div className="text-[10px] font-mono uppercase text-slate-500">Muscle Tension</div>
                <div className="text-xl font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                  {Math.round(current.somatic.muscle_tension * 100)}
                  <span className="text-[11px] font-normal text-slate-400 ml-0.5">%</span>
                </div>
              </div>
            </div>

            <div dir="ltr" className="mt-3 overflow-x-auto">
              <svg
                viewBox={`0 0 ${bioW} ${bioH}`}
                className="w-full h-auto cursor-crosshair"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const relX = ((e.clientX - rect.left) / rect.width) * bioW;
                  const frac = Math.max(0, Math.min(1, (relX - bPadL) / bPlotW));
                  jumpToTime(frac * totalDur);
                }}
              >
                {[0, 0.5, 1].map((frac) => {
                  const y = bPadT + frac * bPlotH;
                  return (
                    <line
                      key={frac}
                      x1={bPadL}
                      x2={bioW - bPadR}
                      y1={y}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth={1}
                    />
                  );
                })}
                <path d={hrvPath} fill="none" stroke="#10B981" strokeWidth={1.6} strokeDasharray="4 3" />
                <path d={quitPath} fill="none" stroke="#D97706" strokeWidth={1.6} />
                <path d={hrPath} fill="none" stroke="#DC2626" strokeWidth={2} />
                {/* Live Playhead */}
                <line
                  x1={bx(current.t)}
                  x2={bx(current.t)}
                  y1={bPadT}
                  y2={bioH - bPadB}
                  stroke="#0F172A"
                  strokeWidth={1.5}
                  strokeDasharray="3 2"
                />
                <circle
                  cx={bx(current.t)}
                  cy={byHr(current.somatic.hr_bpm)}
                  r={4}
                  fill="#DC2626"
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
                <text x={bPadL} y={13} fontSize={10} fontFamily="IBM Plex Mono, monospace" fill="#DC2626">
                  — HR (bpm)
                </text>
                <text x={bPadL + 84} y={13} fontSize={10} fontFamily="IBM Plex Mono, monospace" fill="#059669">
                  --- HRV (ms)
                </text>
                <text x={bPadL + 178} y={13} fontSize={10} fontFamily="IBM Plex Mono, monospace" fill="#D97706">
                  — Quit Urge
                </text>
                <text x={bPadL} y={bioH - 6} fontSize={10} fontFamily="IBM Plex Mono, monospace" fill="#64748B">
                  0s
                </text>
                <text
                  x={bioW - bPadR}
                  y={bioH - 6}
                  textAnchor="end"
                  fontSize={10}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#64748B"
                >
                  {totalDur.toFixed(0)}s
                </text>
              </svg>
            </div>
          </section>

          {/* Cognitive-Affective Behavioral Modulators */}
          <section className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {lang === 'ar' ? 'المُعدِّلات الإدراكية والسلوكية للوكيل' : 'Cognitive-Affective Behavioral Modulators'}
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  How live emotions reshape the AI playtester’s attention, patience, exploration & motor steadiness
                </p>
              </div>
              <span
                className={`text-xs font-mono font-semibold ${
                  quitPct >= 70 ? 'text-rose-700' : quitPct >= 35 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {quitPct >= 70 ? '✖ RAGE-QUIT RISK' : quitPct >= 35 ? '▲ CHURN WATCH' : '● ENGAGED'}
              </span>
            </div>

            <div className="space-y-3 mt-3">
              {[
                {
                  label: 'Impatience / Quit Urge',
                  value: cog.impatience_quit_urge,
                  display: `${quitPct}%`,
                  color: quitPct >= 70 ? '#DC2626' : quitPct >= 35 ? '#D97706' : '#64748B',
                },
                {
                  label: 'Attention Aperture (vs Tunneling)',
                  value: cog.attention_aperture,
                  display: `${Math.round(cog.attention_aperture * 100)}%`,
                  color: '#2563EB',
                },
                {
                  label: 'Exploration Drive (Epistemic Pull)',
                  value: cog.exploration_drive,
                  display: `${Math.round(cog.exploration_drive * 100)}%`,
                  color: '#0891B2',
                },
                {
                  label: 'Risk Appetite',
                  value: cog.risk_appetite,
                  display: `${Math.round(cog.risk_appetite * 100)}%`,
                  color: '#7C3AED',
                },
                {
                  label: 'Motor Steadiness (Reaction Jitter)',
                  value: Math.min(1, cog.reaction_jitter_ms / 98),
                  display: `${cog.reaction_jitter_ms.toFixed(1)} ms`,
                  color: cog.reaction_jitter_ms >= 42 ? '#EA580C' : '#059669',
                },
              ].map((m) => (
                <div key={m.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700">{m.label}</span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">{m.display}</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{ width: `${Math.round(m.value * 100)}%`, backgroundColor: m.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Damasio Somatic Marker Bank */}
          <section className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {lang === 'ar' ? 'بنك العلامات الجسدية لداماسيو (الندوب والمراسي)' : 'Damasio Somatic Marker Memory Bank'}
                </h2>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                  Circuit #7 · Emotional tags burned into amygdala/insula memory
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {experience.somatic_memory.scars.length} scars · {experience.somatic_memory.anchors.length} anchors
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
              <div>
                <div className="text-[11px] font-mono uppercase text-rose-700 font-semibold mb-2">
                  Negative Somatic Scars
                </div>
                {experience.somatic_memory.scars.length === 0 ? (
                  <p className="text-xs text-slate-500">No lasting unfair scars recorded.</p>
                ) : (
                  <div className="space-y-1.5">
                    {experience.somatic_memory.scars.map((sc) => (
                      <div
                        key={sc.target}
                        className="flex items-center justify-between text-xs font-mono bg-rose-50/70 border border-rose-200/70 rounded px-2.5 py-1.5"
                      >
                        <span className="text-slate-800 truncate">{sc.target}</span>
                        <span className="text-rose-700 font-semibold tabular-nums">{sc.marker.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="text-[11px] font-mono uppercase text-emerald-700 font-semibold mb-2">
                  Positive Pull Anchors
                </div>
                {experience.somatic_memory.anchors.length === 0 ? (
                  <p className="text-xs text-slate-500">No positive pull anchors formed yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {experience.somatic_memory.anchors.map((an) => (
                      <div
                        key={an.target}
                        className="flex items-center justify-between text-xs font-mono bg-emerald-50/70 border border-emerald-200/70 rounded px-2.5 py-1.5"
                      >
                        <span className="text-slate-800 truncate">{an.target}</span>
                        <span className="text-emerald-700 font-semibold tabular-nums">+{an.marker.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Right: 12-Emotion Activation Matrix + PAD Phase Plane */}
        <div className="xl:col-span-6 space-y-6">
          {/* 12 Orthogonal Game Emotions */}
          <section className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {lang === 'ar' ? 'مصفوفة المشاعر الـ 12 اللحظية' : '12-Emotion Live Activation Matrix'}
                </h2>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                  Palette richness: {experience.emotional_summary.emotional_palette_count} / 7 positive/dramatic registers
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">t={current.t.toFixed(1)}s</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 mt-3">
              {[...POSITIVE_KEYS, ...NEGATIVE_KEYS].map((key) => {
                const val = current.emotions[key];
                const meta = EMOTION_META[key];
                const isDom = current.dominant_emotion === key;
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={isDom ? 'font-semibold text-slate-900' : 'text-slate-700'}>
                        {lang === 'ar' ? meta.labelAr : meta.label}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-slate-600">
                        {val.toFixed(2)}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-150"
                        style={{
                          width: `${Math.round(val * 100)}%`,
                          backgroundColor: meta.color,
                          opacity: val >= 0.15 ? 1 : 0.45,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3D PAD Core Affect Phase Plane */}
          <section className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {lang === 'ar' ? 'مسار الشعور في فضاء PAD (المتعة × الإثارة × السيطرة)' : 'PAD Core Affect Phase Plane'}
                </h2>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                  Mehrabian & Russell Circumplex · Dominance D={current.pad.dominance >= 0 ? '+' : ''}
                  {current.pad.dominance.toFixed(2)}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">
                FE={current.active_inference.free_energy.toFixed(2)}
              </span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <svg
                viewBox={`0 0 ${padW} ${padH}`}
                className="w-full h-auto"
                role="img"
                aria-label="PAD Core Affect Valence vs Arousal trajectory"
              >
                {/* Quadrant axes */}
                <rect
                  x={pPadL}
                  y={pPadT}
                  width={pPlotW}
                  height={pPlotH}
                  fill="#F8FAFC"
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <line
                  x1={pxVal(0)}
                  x2={pxVal(0)}
                  y1={pPadT}
                  y2={pPadT + pPlotH}
                  stroke="#CBD5E1"
                  strokeDasharray="4 4"
                />
                <line
                  x1={pPadL}
                  x2={pPadL + pPlotW}
                  y1={pyAro(0.5)}
                  y2={pyAro(0.5)}
                  stroke="#CBD5E1"
                  strokeDasharray="4 4"
                />

                {/* Quadrant semantic labels */}
                <text x={pPadL + 6} y={pPadT + 14} fontSize={9.5} fontFamily="IBM Plex Mono, monospace" fill="#B91C1C">
                  TILT / PANIC / DREAD
                </text>
                <text
                  x={pPadL + pPlotW - 6}
                  y={pPadT + 14}
                  textAnchor="end"
                  fontSize={9.5}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#1D4ED8"
                >
                  FLOW / CLUTCH / TRIUMPH
                </text>
                <text
                  x={pPadL + 6}
                  y={pPadT + pPlotH - 6}
                  fontSize={9.5}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#64748B"
                >
                  BOREDOM / DEJA VU
                </text>
                <text
                  x={pPadL + pPlotW - 6}
                  y={pPadT + pPlotH - 6}
                  textAnchor="end"
                  fontSize={9.5}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#047857"
                >
                  WARM RELIEF / SAFE HARBOR
                </text>

                {/* Trajectory trail up to cursorIdx */}
                <path d={padPath} fill="none" stroke="#2563EB" strokeWidth={1.75} strokeOpacity={0.75} />

                {/* Live position */}
                <circle
                  cx={pxVal(current.pad.pleasure)}
                  cy={pyAro(current.pad.arousal)}
                  r={5.5}
                  fill={domMeta.color}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />

                {/* Axis labels */}
                <text x={pPadL} y={padH - 8} fontSize={9.5} fontFamily="IBM Plex Mono, monospace" fill="#64748B">
                  Valence -1
                </text>
                <text
                  x={pPadL + pPlotW / 2}
                  y={padH - 8}
                  textAnchor="middle"
                  fontSize={9.5}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#475569"
                >
                  Pleasure (P)
                </text>
                <text
                  x={pPadL + pPlotW}
                  y={padH - 8}
                  textAnchor="end"
                  fontSize={9.5}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#64748B"
                >
                  +1
                </text>
                <text
                  x={12}
                  y={pPadT + pPlotH / 2}
                  textAnchor="middle"
                  fontSize={9.5}
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#475569"
                  transform={`rotate(-90 12 ${pPadT + pPlotH / 2})`}
                >
                  Arousal (A)
                </text>
              </svg>
            </div>
          </section>
        </div>
      </div>

      {/* First-Person Embodied Review & Chronological Felt Beats */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {lang === 'ar'
                ? 'المراجعة الشعورية بضمير المتكلم (ما يتلقاه الذكاء الاصطناعي عبر MCP)'
                : 'AI First-Person Embodied Review & Chronological Felt Beats'}
            </h2>
            <p className="text-[11px] font-mono text-slate-500 mt-0.5">
              MCP tool: embody_replay_experience · Click any beat to jump the interoceptive playhead
            </p>
          </div>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            Peak HR {Math.round(experience.emotional_summary.peak_hr_bpm)} bpm · Min HRV{' '}
            {Math.round(experience.emotional_summary.min_hrv_ms)} ms · Peak Quit{' '}
            {Math.round(experience.emotional_summary.peak_quit_urge * 100)}%
          </span>
        </div>

        <p className="text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-md px-4 py-3 leading-relaxed">
          {experience.first_person_review}
        </p>

        <div className="divide-y divide-slate-100">
          {experience.felt_beats.map((b) => {
            const m = EMOTION_META[b.dominant_emotion];
            const isNear = Math.abs(b.t - current.t) <= 0.6;
            return (
              <button
                key={`${b.t}-${b.dominant_emotion}`}
                type="button"
                onClick={() => jumpToTime(b.t)}
                className={`w-full text-left py-2.5 px-3 rounded transition-colors flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 ${
                  isNear ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div className="space-y-0.5 max-w-4xl">
                  <div className="flex flex-wrap items-baseline gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      t={b.t.toFixed(1)}s
                    </span>
                    <span className="font-mono text-slate-400">{b.zone}</span>
                    <span className="font-semibold" style={{ color: m.color }}>
                      ● {lang === 'ar' ? m.labelAr : m.label} ({Math.round(b.dominant_intensity * 100)}%)
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{b.felt_monologue}</p>
                </div>
                <div className="text-[11px] font-mono text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                  {Math.round(b.hr_bpm)} bpm · HRV {Math.round(b.hrv_ms)} ms
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Collapsible Peer-Reviewed Neuroscience & Affective Studies Reference */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCitations((v) => !v)}
          aria-expanded={showCitations}
          className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-slate-50/70 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {lang === 'ar'
                  ? 'المرجعية العلمية المحكَّمة (7 دوائر عصبية-شعورية · 12 دراسة منشورة)'
                  : 'Peer-Reviewed Scientific Foundation (7 Neuro-Affective Circuits · 12 Studies)'}
              </h2>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                PNAS · Science · Nature · PLoS Comput. Biol. · Neural Computation · Annu. Rev. Neurosci. · JPSP
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700">
            <span>
              {showCitations
                ? lang === 'ar'
                  ? 'إخفاء المراجع'
                  : 'Hide Citations'
                : lang === 'ar'
                  ? 'عرض الدراسات'
                  : 'Inspect Studies'}
            </span>
            {showCitations ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {showCitations && (
          <div className="border-t border-slate-200 divide-y divide-slate-100">
            {SCIENTIFIC_CITATIONS.map((ref) => (
              <div key={ref.id} className="px-5 py-3.5 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-blue-700">
                    {lang === 'ar' ? ref.circuitAr : ref.circuit}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">
                    Invariants #{ref.invariants.join(', #')}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-900">
                  {ref.authors} ({ref.year}). <em>{ref.title}</em>.{' '}
                  <span className="font-normal text-slate-600">{ref.venue}.</span>
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'ar' ? ref.mechanismMappedAr : ref.mechanismMapped}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
