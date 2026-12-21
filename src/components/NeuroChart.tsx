import React, { useMemo, useRef, useState } from 'react';
import type {
  EventRecord,
  MemorableMoment,
  PersonaConfig,
  RegimeSegment,
  TimelinePoint,
} from '../engine/types';
import { REGIME_META, type Lang } from '../i18n/labels';

interface NeuroChartProps {
  timeline: TimelinePoint[];
  segments: RegimeSegment[];
  memorableMoments: MemorableMoment[];
  events: EventRecord[];
  persona: PersonaConfig;
  selectedTime: number | null;
  onSelectTime: (t: number) => void;
  lang: Lang;
  comparisonTimeline?: TimelinePoint[] | null;
}

const CHART_WIDTH = 960;
const PAD_L = 52;
const PAD_R = 18;
const PLOT_W = CHART_WIDTH - PAD_L - PAD_R;

interface ChannelVisibility {
  fun: boolean;
  arousal: boolean;
  basal: boolean;
  noveltyFatigue: boolean;
  events: boolean;
}

export const NeuroChart: React.FC<NeuroChartProps> = ({
  timeline,
  segments,
  memorableMoments,
  events,
  persona,
  selectedTime,
  onSelectTime,
  lang,
  comparisonTimeline,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [channels, setChannels] = useState<ChannelVisibility>({
    fun: true,
    arousal: true,
    basal: true,
    noveltyFatigue: true,
    events: true,
  });

  const tMin = timeline[0]?.t ?? 0;
  const tMax = Math.max(tMin + 1, timeline[timeline.length - 1]?.t ?? 1);
  const span = tMax - tMin;

  const xOf = (t: number) => PAD_L + ((t - tMin) / span) * PLOT_W;

  const activeIndex = useMemo(() => {
    if (hoverIdx !== null && timeline[hoverIdx]) return hoverIdx;
    if (selectedTime !== null) {
      let best = 0;
      let dist = Infinity;
      for (let i = 0; i < timeline.length; i++) {
        const d = Math.abs(timeline[i].t - selectedTime);
        if (d < dist) {
          dist = d;
          best = i;
        }
      }
      return best;
    }
    return Math.floor(timeline.length / 2);
  }, [hoverIdx, selectedTime, timeline]);

  const activePoint = timeline[activeIndex] ?? timeline[0];

  const makePath = (
    pts: TimelinePoint[],
    yGetter: (p: TimelinePoint) => number,
    yTop: number,
    height: number,
    minVal = 0,
    maxVal = 1
  ) => {
    if (pts.length === 0) return '';
    return pts
      .map((p, idx) => {
        const x = xOf(p.t);
        const norm = (yGetter(p) - minVal) / (maxVal - minVal);
        const y = yTop + height * (1 - Math.max(0, Math.min(1, norm)));
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const makeArea = (
    pts: TimelinePoint[],
    yGetter: (p: TimelinePoint) => number,
    yTop: number,
    height: number,
    minVal = 0,
    maxVal = 1
  ) => {
    if (pts.length === 0) return '';
    const line = makePath(pts, yGetter, yTop, height, minVal, maxVal);
    const xEnd = xOf(pts[pts.length - 1].t).toFixed(1);
    const xStart = xOf(pts[0].t).toFixed(1);
    const yBase = (yTop + height).toFixed(1);
    return `${line} L${xEnd},${yBase} L${xStart},${yBase} Z`;
  };

  const handlePointer = (e: React.MouseEvent<SVGSVGElement>, lock = false) => {
    const svg = svgRef.current;
    if (!svg || timeline.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CHART_WIDTH;
    const clamped = Math.max(PAD_L, Math.min(PAD_L + PLOT_W, relX));
    const tTarget = tMin + ((clamped - PAD_L) / PLOT_W) * span;

    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < timeline.length; i++) {
      const d = Math.abs(timeline[i].t - tTarget);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    setHoverIdx(best);
    if (lock) onSelectTime(timeline[best].t);
  };

  // Layout vertical bands with dedicated title strips above each plot so curves never collide with titles
  const regimeY = 10;
  const regimeH = 18;

  const funY = 50;
  const funH = 144;

  const lcY = 224;
  const lcH = 108;

  const bgY = 362;
  const bgH = 108;

  const totalH = 500;

  const ticks = useMemo(() => {
    const count = 8;
    const step = span / count;
    return Array.from({ length: count + 1 }, (_, i) => tMin + i * step);
  }, [tMin, span]);

  const endWindowStart = tMin + span * 0.85;

  const toggleChannel = (key: keyof ChannelVisibility) => {
    setChannels((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      {/* Toolbar & Channel Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">
            {lang === 'ar' ? 'مرسمة الإشارات العصبية متعددة القنوات' : 'Multi-Channel Neuro-Dynamical Trace'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-500">
            dt = 0.2s · {timeline.length} {lang === 'ar' ? 'خطوة' : 'steps'} · {span.toFixed(1)}s
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Toggle telemetry channels">
          {(
            [
              ['fun', 'F(t)'],
              ['arousal', 'LC-NE A/E'],
              ['basal', 'D1/D2 Clutch'],
              ['noveltyFatigue', 'FlyBloom N'],
              ['events', lang === 'ar' ? 'الأحداث' : 'Events'],
            ] as Array<[keyof ChannelVisibility, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => toggleChannel(key)}
              aria-pressed={channels[key]}
              className={`px-2.5 py-1 text-xs font-mono rounded border transition-colors whitespace-nowrap shrink-0 ${
                channels[key]
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-500 border-slate-200 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Crosshair Telemetry Readout Strip */}
      {activePoint && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 border-b border-slate-100 bg-white text-xs font-mono tabular-nums">
          <span className="text-slate-900 font-semibold">t = {activePoint.t.toFixed(1)}s</span>
          <span className="text-slate-500">{activePoint.zone}</span>
          <span style={{ color: REGIME_META[activePoint.regime].color }} className="font-semibold">
            {lang === 'ar' ? REGIME_META[activePoint.regime].labelAr : REGIME_META[activePoint.regime].label}
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-blue-700 font-semibold">F {activePoint.F.toFixed(1)}</span>
          <span className="text-amber-700">
            A {activePoint.A.toFixed(2)} <span className="text-slate-400">({activePoint.A_tonic.toFixed(2)}t / +{activePoint.A_phasic.toFixed(2)}p)</span>
          </span>
          <span className="text-emerald-700">G {activePoint.G.toFixed(2)}</span>
          <span className="text-rose-700">V {activePoint.V.toFixed(2)}</span>
          <span className="text-violet-700">Clutch {activePoint.clutch.toFixed(2)}</span>
          <span className="text-cyan-700">N {activePoint.N.toFixed(2)}</span>
          <span className="text-rose-900">E {activePoint.E.toFixed(2)}</span>
          <span className="text-slate-600">Sal {activePoint.salience.toFixed(2)}</span>
        </div>
      )}

      {/* Main High-Precision SVG Plot */}
      <div className="px-2 pt-2 pb-1 overflow-x-auto">
        <svg
          ref={svgRef}
          data-testid="neuro-telemetry-chart"
          viewBox={`0 0 ${CHART_WIDTH} ${totalH}`}
          className="w-full h-auto min-w-[680px] cursor-crosshair select-none"
          onMouseMove={(e) => handlePointer(e, false)}
          onMouseLeave={() => setHoverIdx(null)}
          onClick={(e) => handlePointer(e, true)}
          role="img"
          aria-label="FunSim v2.0 multi-channel neuro-dynamical telemetry chart"
        >
          {/* Peak-End Final 15% Shaded Region */}
          <rect
            x={xOf(endWindowStart)}
            y={funY}
            width={Math.max(0, xOf(tMax) - xOf(endWindowStart))}
            height={funH}
            fill="#F1F5F9"
          />
          <text
            x={xOf(endWindowStart) + 4}
            y={funY - 6}
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fill="#64748B"
          >
            END 15% WINDOW
          </text>

          {/* Top Hysteresis Regime Ribbon */}
          {segments.map((seg, i) => {
            const x1 = xOf(seg.window[0]);
            const x2 = xOf(seg.window[1]);
            const w = Math.max(2, x2 - x1);
            const meta = REGIME_META[seg.regime];
            const minWidthForLabel = meta.label.length * 5.6 + 12;
            return (
              <g key={`${seg.regime}-${i}`}>
                <rect
                  x={x1}
                  y={regimeY}
                  width={w}
                  height={regimeH}
                  fill={meta.bg}
                  stroke={meta.color}
                  strokeWidth="0.75"
                >
                  <title>{`${meta.label} (${seg.window[0]}s - ${seg.window[1]}s, avg F=${seg.avg_fun})`}</title>
                </rect>
                {w >= minWidthForLabel && (
                  <text
                    x={x1 + w / 2}
                    y={regimeY + 12}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fill={meta.text}
                    fontWeight="500"
                  >
                    {meta.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* Vertical Time Gridlines */}
          {ticks.map((tk, i) => {
            const x = xOf(tk);
            return (
              <g key={i}>
                <line x1={x} y1={funY} x2={x} y2={funY + funH} stroke="#E2E8F0" strokeWidth="0.75" />
                <line x1={x} y1={lcY} x2={x} y2={lcY + lcH} stroke="#E2E8F0" strokeWidth="0.75" />
                <line x1={x} y1={bgY} x2={x} y2={bgY + bgH} stroke="#E2E8F0" strokeWidth="0.75" />
                <text
                  x={x}
                  y={totalH - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#64748B"
                >
                  {tk.toFixed(0)}s
                </text>
              </g>
            );
          })}

          {/* BAND 1: Instantaneous Fun F(t) [0..100] */}
          <text
            x={PAD_L}
            y={funY - 6}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fill="#1D4ED8"
          >
            F(t) INSTANTANEOUS FUN [0–100]
          </text>
          <rect x={PAD_L} y={funY} width={PLOT_W} height={funH} fill="none" stroke="#CBD5E1" strokeWidth="1" />
          {[0, 25, 50, 75, 100].map((v) => {
            const y = funY + funH * (1 - v / 100);
            return (
              <g key={v}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={PAD_L + PLOT_W}
                  y2={y}
                  stroke={v === 50 ? '#CBD5E1' : '#F1F5F9'}
                  strokeDasharray={v === 50 ? '3 3' : undefined}
                  strokeWidth="1"
                />
                <text
                  x={PAD_L - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#64748B"
                >
                  {v}
                </text>
              </g>
            );
          })}

          {channels.fun && (
            <>
              <path d={makeArea(timeline, (p) => p.F, funY, funH, 0, 100)} fill="#2563EB" fillOpacity="0.08" />
              {comparisonTimeline && comparisonTimeline.length > 0 && (
                <path
                  d={makePath(comparisonTimeline, (p) => p.F, funY, funH, 0, 100)}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                  strokeDasharray="5 3"
                />
              )}
              <path
                d={makePath(timeline, (p) => p.F, funY, funH, 0, 100)}
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="2.2"
              />
            </>
          )}

          {/* Discrete Gameplay Event Ticks along bottom of Band 1 */}
          {channels.events &&
            events.map((ev, i) => {
              const x = xOf(ev.t);
              const color = ev.outcome < 0 ? '#DC2626' : ev.type === 'close_call' ? '#D97706' : '#059669';
              return (
                <line
                  key={`ev-${i}`}
                  x1={x}
                  y1={funY + funH - 9}
                  x2={x}
                  y2={funY + funH}
                  stroke={color}
                  strokeWidth="1.75"
                  opacity="0.85"
                />
              );
            })}

          {/* Hippocampal Salience Memorable Moment Markers */}
          {memorableMoments.map((m, idx) => {
            const x = xOf(m.t);
            const y = funY + funH * (1 - m.fun_at_moment / 100);
            const color =
              m.valence === 'POSITIVE_PEAK'
                ? '#059669'
                : m.valence === 'NEGATIVE_SCAR'
                  ? '#DC2626'
                  : '#7C3AED';
            const labelY = y < funY + 24 ? y + 18 : y - 9;
            return (
              <g key={`mm-${idx}`}>
                <circle cx={x} cy={y} r="5" fill="#FFFFFF" stroke={color} strokeWidth="2.2" />
                <text
                  x={x}
                  y={labelY}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                  fill={color}
                  stroke="#FFFFFF"
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  M{idx + 1}
                </text>
              </g>
            );
          })}

          {/* BAND 2: Locus Coeruleus Arousal (A, A_tonic, I_adapt) + Cognitive Fatigue E(t) */}
          <text
            x={PAD_L}
            y={lcY - 6}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fill="#334155"
          >
            LC-NE AROUSAL (A / A_tonic) · FATIGUE E(t) · WEBER-FECHNER I_adapt
          </text>
          <rect x={PAD_L} y={lcY} width={PLOT_W} height={lcH} fill="none" stroke="#CBD5E1" strokeWidth="1" />
          {[0, 0.5, 1].map((v) => {
            const y = lcY + lcH * (1 - v);
            return (
              <g key={v}>
                <line x1={PAD_L} y1={y} x2={PAD_L + PLOT_W} y2={y} stroke="#F1F5F9" strokeWidth="1" />
                <text
                  x={PAD_L - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#64748B"
                >
                  {v.toFixed(1)}
                </text>
              </g>
            );
          })}
          {/* Fatigue Threshold Reference Line */}
          <line
            x1={PAD_L}
            y1={lcY + lcH * (1 - persona.fatigue_thresh)}
            x2={PAD_L + PLOT_W}
            y2={lcY + lcH * (1 - persona.fatigue_thresh)}
            stroke="#E11D48"
            strokeDasharray="4 4"
            strokeWidth="0.9"
            opacity="0.6"
          />

          {channels.arousal && (
            <>
              <path
                d={makePath(timeline, (p) => p.I_adapt, lcY, lcH)}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="1.2"
                strokeDasharray="2 3"
              />
              <path
                d={makePath(timeline, (p) => p.A_tonic, lcY, lcH)}
                fill="none"
                stroke="#B45309"
                strokeWidth="1.5"
                strokeDasharray="5 3"
              />
              <path
                d={makePath(timeline, (p) => p.A, lcY, lcH)}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="1.9"
              />
              <path
                d={makeArea(timeline, (p) => p.E, lcY, lcH)}
                fill="#E11D48"
                fillOpacity="0.12"
              />
              <path
                d={makePath(timeline, (p) => p.E, lcY, lcH)}
                fill="none"
                stroke="#BE123C"
                strokeWidth="1.8"
              />
            </>
          )}

          {/* BAND 3: Basal Ganglia Go (D1) / No-Go (D2) / Clutch + FlyBloom Novelty N(t) */}
          <text
            x={PAD_L}
            y={bgY - 6}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fill="#334155"
          >
            BASAL GANGLIA Go G(D1) · No-Go V(D2) · CLUTCH min(G,V) · FLYBLOOM NOVELTY N(t)
          </text>
          <rect x={PAD_L} y={bgY} width={PLOT_W} height={bgH} fill="none" stroke="#CBD5E1" strokeWidth="1" />
          {[0, 0.5, 1].map((v) => {
            const y = bgY + bgH * (1 - v);
            return (
              <g key={v}>
                <line x1={PAD_L} y1={y} x2={PAD_L + PLOT_W} y2={y} stroke="#F1F5F9" strokeWidth="1" />
                <text
                  x={PAD_L - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#64748B"
                >
                  {v.toFixed(1)}
                </text>
              </g>
            );
          })}

          {channels.basal && (
            <>
              <path
                d={makeArea(timeline, (p) => p.clutch, bgY, bgH)}
                fill="#7C3AED"
                fillOpacity="0.14"
              />
              <path
                d={makePath(timeline, (p) => p.G, bgY, bgH)}
                fill="none"
                stroke="#059669"
                strokeWidth="1.8"
              />
              <path
                d={makePath(timeline, (p) => p.V, bgY, bgH)}
                fill="none"
                stroke="#DC2626"
                strokeWidth="1.8"
              />
              <path
                d={makePath(timeline, (p) => p.clutch, bgY, bgH)}
                fill="none"
                stroke="#7C3AED"
                strokeWidth="1.9"
              />
            </>
          )}
          {channels.noveltyFatigue && (
            <path
              d={makePath(timeline, (p) => p.N, bgY, bgH)}
              fill="none"
              stroke="#0891B2"
              strokeWidth="1.9"
              strokeDasharray="4 2"
            />
          )}

          {/* Synchronized Vertical Crosshair */}
          {activePoint && (
            <g>
              <line
                x1={xOf(activePoint.t)}
                y1={regimeY}
                x2={xOf(activePoint.t)}
                y2={bgY + bgH}
                stroke="#0F172A"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <circle
                cx={xOf(activePoint.t)}
                cy={funY + funH * (1 - activePoint.F / 100)}
                r="4"
                fill="#1D4ED8"
                stroke="#FFFFFF"
                strokeWidth="1.5"
              />
            </g>
          )}
        </svg>
      </div>

      {/* Compact Legend Footer */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 border-t border-slate-100 bg-slate-50/50 text-[11px] font-mono text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-blue-700 inline-block" /> F(t) Fun
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-amber-500 inline-block" /> A Instant
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t border-dashed border-amber-700 inline-block" /> A_tonic
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-rose-700 inline-block" /> E Fatigue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-emerald-600 inline-block" /> G (D1 Go)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-red-600 inline-block" /> V (D2 No-Go)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 bg-violet-600 inline-block" /> Clutch min(G,V)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-0.5 border-t border-dashed border-cyan-600 inline-block" /> N (FlyBloom)
        </span>
      </div>
    </div>
  );
};
