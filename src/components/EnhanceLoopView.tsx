import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  Play,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { PERSONA_ORDER } from '../engine/funsim';
import { generateStandaloneHtmlDebugger } from '../engine/htmlExporter';
import type { LoopIterationEntry } from '../engine/demoLoop';
import type { PersonaKey, TelemetryRecord } from '../engine/types';
import type { Lang } from '../i18n/labels';

export interface DiskSessionSummary {
  id: string;
  filename: string;
  updatedAt: string;
  recordCount: number;
  eventCount: number;
  durationSec: number;
  rememberedFun: Record<PersonaKey, number>;
  rhythmVerdict: string;
  integrityStatus: string;
  topPainMechanic: string | null;
}

interface EnhanceLoopViewProps {
  activeRecords: TelemetryRecord[];
  onEmbodyDiskSession: (sessionId: string) => Promise<void>;
  onInspectDiskSession: (sessionId: string) => Promise<void>;
  onCompareInWhatIf: (sessionId: string) => Promise<void>;
  lang: Lang;
}

const PERSONA_COLORS: Record<PersonaKey, string> = {
  balanced: '#2563EB',
  novice: '#059669',
  hardcore: '#7C3AED',
  explorer: '#D97706',
};

const AGENT_SNIPPETS: Record<
  string,
  { label: string; path: string; code: string }
> = {
  mcp: {
    label: 'MCP (mcp.json)',
    path: 'mcp.json · Zero-Dependency JSON-RPC 2.0 stdio (FunSim v4.0)',
    code: `{
  "mcpServers": {
    "funsim-analyzer": {
      "command": "python3",
      "args": ["funsim_mcp/mcp_server.py", "serve"],
      "env": { "FUNSIM_SESSIONS_DIR": "./sessions" }
    }
  }
}

# Exposed MCP Tools (10 tools + 2 prompts, Python 3.9+ stdlib only):
# 1.  embody_session_start(persona, session_id?)       -> Spawn live interoceptive & sensory body
# 2.  embody_step(session_id, record)                  -> Feel HR/HRV, 15 emotions, juice & friction
# 3.  embody_replay_experience(jsonl_path, persona)    -> Relive recorded build + sensory_summary
# 4.  probe_sensory_asset(mode, wav_path|pcm|rgba)     -> Real DSP audio_punch & Sobel visual_clarity
# 5.  analyze_fun_session(jsonl_path, primary_persona) -> Causal fun ΔF & pacing audit
# 6.  compare_game_builds(baseline_jsonl, candidate)   -> 4-persona Pareto Gate
# 7.  inspect_moment(jsonl_path, t_start, t_end)       -> Zoom neuro-dynamical channels
# 8.  simulate_what_if(jsonl_path, modifications)      -> Counterfactual edit test
# 9.  run_invariant_suite()                            -> Verify 20/20 neuro-affective & sensory invariants
# 10. record_loop_iteration(...)                       -> Persist enhance-loop audit history`,
  },
  cli: {
    label: 'Agent CLI (Py / Node)',
    path: 'funsim_mcp/mcp_server.py · scripts/funsim-cli.ts',
    code: `# 1. Verify all 20 neuro-affective & Circuit #8 sensory craft invariants
python3 funsim_mcp/mcp_server.py invariants
npm run funsim:cli -- invariants

# 2. Probe a real .wav SFX for Circuit #8 audio_punch & audio_clarity
python3 funsim_mcp/mcp_server.py probe-wav assets/sfx/heavy_hit.wav

# 3. Relive a game build from the inside (SomaEngine v4.0 felt beats + sensory_summary)
python3 funsim_mcp/mcp_server.py embody-replay sessions/demo_build_v1.jsonl --persona balanced
npm run funsim:cli -- embody-replay demo_build_v1 --persona balanced

# 4. Validate a design hypothesis cheaply via What-If BEFORE editing game code
python3 funsim_mcp/mcp_server.py whatif sessions/demo_build_v1.jsonl \\
  --mods '[{"op":"tune_mechanic","mechanic":"toxic_spike","agency_set":0.92,"outcome_mult":0.4}]'

# 5. Enforce multi-persona Pareto Gate (exits code 2 on regression/tradeoff)
python3 funsim_mcp/mcp_server.py compare demo_build_v1 demo_build_v3 --require-pareto
npm run funsim:cli -- compare demo_build_v1 demo_build_v3 --require-pareto`,
  },
  http: {
    label: 'HTTP API',
    path: 'server.ts · http://localhost:3000/api/* & /api/embody/*',
    code: `# Relive a recorded build chronologically through SomaEngine v4.0 (Circuits #6, #7 & #8):
curl -X POST http://localhost:3000/api/embody/replay \\
  -H "Content-Type: application/json" \\
  -d '{"sessionId":"demo_build_v1","persona":"balanced","maxBeats":10}'

# Probe real PCM audio or RGBA frame pixels for Circuit #8 metrics:
curl -X POST http://localhost:3000/api/embody/probe-sensory \\
  -H "Content-Type: application/json" \\
  -d '{"mode":"audio","sampleRate":44100,"samples":[0.0,0.85,0.6,-0.7,0.4,-0.3,0.1,0.05,0.02,0.01,0,0,0,0,0,0]}'

# Live tick-by-tick AI playtest embodiment with Circuit #8 impact juice:
curl -X POST http://localhost:3000/api/embody/step \\
  -H "Content-Type: application/json" \\
  -d '{"sessionId":"<id>","record":{"kind":"event","t":4.0,"zone":"arena","type":"challenge_win","mechanic":"heavy_parry","intensity":0.9,"outcome":0.9,"difficulty":0.8,"agency_coherence":0.95,"hitstop_ms":65,"audio_punch":0.92,"vfx_intensity":0.82,"av_sync_ms":12}}'`,
  },
  protocol: {
    label: 'AGENTS.md Loop',
    path: 'AGENTS.md · Embodied Closed-Loop Protocol & Anti-Goodhart Rules',
    code: `EMBODIED CLOSED-LOOP ENHANCE PROTOCOL (FunSim v4.0):
1. INSTRUMENT -> Drop Godot / Three.js / Unity / Pygame hook (auto FPS/jitter + Circuit #8).
2. PROBE      -> Run probe_sensory_asset() on real .wav SFX & rendered frames.
3. PLAY & FEEL-> Stream live ticks to embody_step() OR record sessions/build_vN.jsonl
                 and call embody_replay_experience() to feel 15 emotions, juice & scars.
4. DIAGNOSE   -> Call analyze_fun_session(); check telemetry_integrity == VALID,
                 4 persona scores, counterfactual_root_causes (ΔF), and sensory_summary.
5. WHAT-IF    -> Call simulate_what_if() to verify fix BEFORE editing game source.
6. EDIT GAME  -> Apply mechanical + sensory craft fixes (telegraph >= 300ms, 50-85ms hitstop,
                 AV sync <= 45ms, clean visual silhouette vs clutter, smooth 60fps pacing).
7. PARETO GATE-> Call compare_game_builds(vN, vN+1); accept ONLY PARETO_IMPROVEMENT
                 with somatic scars & sensory_friction eliminated, then record_loop_iteration().`,
  },
  threejs: {
    label: 'Three.js Hook',
    path: 'funsim_mcp/hooks/threejs_telemetry.js',
    code: `import { FunSimRecorder } from './funsim_mcp/hooks/threejs_telemetry.js';

const recorder = new FunSimRecorder(0.5, { measureFrameStats: true });
recorder.start();

// Inside your requestAnimationFrame loop (auto-tracks FPS & frame_jitter_ms):
recorder.tick(dt, {
  zone: currentSector,
  tempo: playerSpeed / maxSpeed,
  threat: Math.max(0, 1 - nearestHazardDist / 12),
  progressRate: forwardVelocity / maxSpeed,
  visualClarity: 0.88, vfxClutter: 0.16, artCohesion: 0.90, musicEnergy: 0.72,
});

// On discrete outcomes with Circuit #8 kinesthetic impact juice:
recorder.logEvent({
  type: 'challenge_win', mechanic: 'heavy_parry',
  intensity: 0.86, outcome: 0.90, difficulty: 0.76, agencyCoherence: 0.95,
  hitstopMs: 65, cameraImpulse: 0.78, vfxIntensity: 0.84, audioPunch: 0.92, avSyncMs: 12,
});

// Send straight to FunSim Agent API:
await fetch('http://localhost:3000/api/sessions/ingest', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ id: 'web_build_v1', jsonl: recorder.toJSONL() }),
});`,
  },
  godot: {
    label: 'Godot 4 Hook',
    path: 'funsim_mcp/hooks/godot_telemetry.gd',
    code: `# Add funsim_mcp/hooks/godot_telemetry.gd as Autoload "FunSimTelemetry"
FunSimTelemetry.start_session("res://sessions/godot_build_v1.jsonl")

# In _physics_process(delta):
FunSimTelemetry.tick_sample(delta, speed / max_speed, threat_01, progress_rate)

# On obstacle/combat events:
FunSimTelemetry.log_event("challenge_fail", "laser_trap", 0.85, -0.80, 0.88, 0.92)`,
  },
  unity: {
    label: 'Unity C# Hook',
    path: 'funsim_mcp/hooks/unity_telemetry.cs',
    code: `// Attach funsim_mcp/hooks/unity_telemetry.cs to a persistent GameObject
FunSimTelemetry.Instance.StartSession("sessions/unity_build_v1.jsonl");

// Inside Update():
if (Input.anyKeyDown) FunSimTelemetry.Instance.RegisterPlayerInput();
FunSimTelemetry.Instance.TickSample(Time.deltaTime, tempo01, threat01, progressRate);

// On discrete gameplay events:
FunSimTelemetry.Instance.LogEvent("challenge_win", "parry_counter", 0.84f, 0.90f, 0.78f, 0.95f);`,
  },
  pygame: {
    label: 'Python / Pygame Hook',
    path: 'funsim_mcp/hooks/pygame_telemetry.py',
    code: `from funsim_mcp.hooks.pygame_telemetry import FunSimPyRecorder

rec = FunSimPyRecorder(sample_interval=0.5, zone="sector_1")
# Inside your game or headless bot loop:
rec.register_input()
rec.tick(dt, tempo=0.72, threat=0.54, progress_rate=0.65)
rec.log_event("challenge_win", "rail_boost", 0.76, 0.88, 0.68, agency_coherence=0.95)
rec.save_jsonl("sessions/py_build_v1.jsonl")`,
  },
};

export const EnhanceLoopView: React.FC<EnhanceLoopViewProps> = ({
  activeRecords,
  onEmbodyDiskSession,
  onInspectDiskSession,
  onCompareInWhatIf,
  lang,
}) => {
  const [sessions, setSessions] = useState<DiskSessionSummary[]>([]);
  const [iterations, setIterations] = useState<LoopIterationEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningDemo, setRunningDemo] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedSnippet, setSelectedSnippet] = useState<string>('mcp');
  const [copied, setCopied] = useState(false);

  const fetchWorkspaceState = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [sessRes, histRes] = await Promise.all([
        fetch('/api/sessions'),
        fetch('/api/loop/history'),
      ]);
      if (!sessRes.ok || !histRes.ok) {
        throw new Error('Agent API unavailable.');
      }
      const sessData = (await sessRes.json()) as { sessions: DiskSessionSummary[] };
      const histData = (await histRes.json()) as { iterations: LoopIterationEntry[] };
      setSessions(sessData.sessions ?? []);
      setIterations(histData.iterations ?? []);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to reach /api/sessions.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchWorkspaceState();
  }, [fetchWorkspaceState]);

  const handleRunDemoLoop = async () => {
    setRunningDemo(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/loop/run-demo', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? 'Demo loop execution failed.');
      }
      await fetchWorkspaceState();
      setStatusMessage(
        lang === 'ar'
          ? `اكتملت حلقة التحسين التلقائية (3 إصدارات): v1→v2 (${data.comparisons.v1_to_v2.verdict}) · v2→v3 (${data.comparisons.v2_to_v3.verdict})`
          : `Autonomous 3-build loop completed: v1→v2 (${data.comparisons.v1_to_v2.verdict}) · v2→v3 (${data.comparisons.v2_to_v3.verdict})`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Demo loop failed.');
    } finally {
      setRunningDemo(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      const res = await fetch(`/api/sessions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed.');
      await fetchWorkspaceState();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete session.');
    }
  };

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(AGENT_SNIPPETS[selectedSnippet].code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadHtml = () => {
    const html = generateStandaloneHtmlDebugger(activeRecords);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'funsim_visual_debugger.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Multi-persona trajectory SVG dimensions
  const svgW = 680;
  const svgH = 210;
  const padL = 44;
  const padR = 44;
  const padT = 22;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const xForIdx = (idx: number, total: number) =>
    total <= 1 ? padL + plotW / 2 : padL + (idx / (total - 1)) * plotW;
  const yForScore = (score: number) => padT + plotH * (1 - Math.max(0, Math.min(100, score)) / 100);

  const snippet = AGENT_SNIPPETS[selectedSnippet];

  return (
    <div className="space-y-6">
      {/* Top Harness Control Banner */}
      <section className="bg-white border border-slate-200 rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-base font-semibold text-slate-900">
            {lang === 'ar'
              ? 'حزمة الاختبار والتحسين المغلق لنماذج الذكاء الاصطناعي'
              : 'AI-Agent Game-Testing & Closed-Loop Enhance Harness'}
          </h1>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            {lang === 'ar'
              ? 'اربط أي نموذج ذكاء اصطناعي عبر MCP (mcp.json) أو CLI أو HTTP API ليختبر ألعابه ويشخّص أسباب الملل ويتحقق من التحسين عبر بوابة باريتو في sessions/.'
              : 'Hand this repo to any AI coding model via zero-dep MCP (mcp.json), CLI, or HTTP API to playtest its game builds, isolate counterfactual fun bugs, validate What-If fixes, and gate iterations via 4-persona Pareto improvement.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRunDemoLoop}
            disabled={runningDemo}
            data-testid="run-demo-loop-btn"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>
              {runningDemo
                ? lang === 'ar'
                  ? 'جارٍ تشغيل الحلقة...'
                  : 'Running 3-Build Loop...'
                : lang === 'ar'
                  ? 'تشغيل حلقة التحسين التلقائية (3 إصدارات)'
                  : 'Run Autonomous 3-Build Demo'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void fetchWorkspaceState()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تصدير HTML' : 'Export HTML'}</span>
          </button>
        </div>
      </section>

      {statusMessage && (
        <div
          role="status"
          className="text-xs font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-4 py-2.5"
        >
          ● {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="text-xs font-mono text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-4 py-2.5"
        >
          ✖ {errorMessage}
        </div>
      )}

      {/* Closed-Loop Pareto Trajectory + Iteration Audit Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Multi-Persona Progression Chart */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {lang === 'ar' ? 'مسار باريتو عبر الإصدارات' : 'Pareto Trajectory Across Iterations'}
              </h2>
              <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                sessions/enhance_loop.json · Remembered Fun (0–100)
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {iterations.length} {lang === 'ar' ? 'دورات' : 'runs'}
            </span>
          </div>

          {iterations.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {lang === 'ar'
                ? 'لا توجد دورات مسجلة بعد. اضغط على "تشغيل حلقة التحسين التلقائية" أو أرسل بيانات عبر MCP / API.'
                : 'No enhance-loop iterations recorded yet. Click "Run Autonomous 3-Build Demo" or call record_loop_iteration via MCP/API.'}
            </div>
          ) : (
            <>
              <div className="mt-3 overflow-x-auto">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-auto"
                  role="img"
                  aria-label="Multi-persona Remembered Fun progression across build iterations"
                >
                  {/* Horizontal gridlines */}
                  {[0, 25, 50, 75, 100].map((val) => {
                    const y = yForScore(val);
                    return (
                      <g key={val}>
                        <line
                          x1={padL}
                          x2={svgW - padR}
                          y1={y}
                          y2={y}
                          stroke={val === 50 ? '#CBD5E1' : '#E2E8F0'}
                          strokeDasharray={val === 50 ? '4 4' : undefined}
                          strokeWidth={1}
                        />
                        <text
                          x={padL - 8}
                          y={y + 3.5}
                          textAnchor="end"
                          fontSize={10}
                          fontFamily="IBM Plex Mono, monospace"
                          fill="#64748B"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}

                  {/* Persona lines & points */}
                  {PERSONA_ORDER.map((pk) => {
                    const pts = iterations.map((it, idx) => ({
                      x: xForIdx(idx, iterations.length),
                      y: yForScore(it.scores_by_persona[pk] ?? 0),
                      val: it.scores_by_persona[pk] ?? 0,
                    }));
                    const pathD = pts
                      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                      .join(' ');
                    return (
                      <g key={pk}>
                        <path
                          d={pathD}
                          fill="none"
                          stroke={PERSONA_COLORS[pk]}
                          strokeWidth={pk === 'balanced' ? 2.5 : 1.75}
                        />
                        {pts.map((p, i) => (
                          <circle
                            key={`${pk}-${i}`}
                            cx={p.x}
                            cy={p.y}
                            r={pk === 'balanced' ? 4 : 3}
                            fill="#FFFFFF"
                            stroke={PERSONA_COLORS[pk]}
                            strokeWidth={2}
                          />
                        ))}
                      </g>
                    );
                  })}

                  {/* X-axis build labels */}
                  {iterations.map((it, idx) => {
                    const x = xForIdx(idx, iterations.length);
                    const anchor =
                      iterations.length > 1 && idx === 0
                        ? 'start'
                        : iterations.length > 1 && idx === iterations.length - 1
                          ? 'end'
                          : 'middle';
                    return (
                      <text
                        key={it.iteration}
                        x={x}
                        y={svgH - 10}
                        textAnchor={anchor}
                        fontSize={10}
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#334155"
                      >
                        #{it.iteration} {it.build_id.replace(/^demo_/, '')}
                      </text>
                    );
                  })}
                </svg>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-4 mt-2 pt-3 border-t border-slate-100 text-[11px] font-mono text-slate-600">
                {PERSONA_ORDER.map((pk) => {
                  const latest = iterations[iterations.length - 1]?.scores_by_persona[pk];
                  return (
                    <span key={pk} className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block w-2.5 h-0.5"
                        style={{ backgroundColor: PERSONA_COLORS[pk] }}
                      />
                      <span>{pk}</span>
                      <strong className="text-slate-900 tabular-nums">
                        {typeof latest === 'number' ? latest.toFixed(1) : '—'}
                      </strong>
                    </span>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Right: Structured Iteration Audit Trail */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">
              {lang === 'ar' ? 'سجل قرارات حلقة التحسين' : 'Closed-Loop Iteration Audit Log'}
            </h2>
            <span className="text-[11px] font-mono text-slate-500">
              Play → Analyze → What-If → Edit → Pareto Gate
            </span>
          </div>

          {iterations.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {lang === 'ar'
                ? 'سيظهر هنا سجل كل إصدار وفرضيته ونتيجة بوابة باريتو.'
                : 'Each build iteration, hypothesis, causal fix, and Pareto Gate verdict will appear here.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 mt-1">
              {iterations.map((it) => {
                const isPareto = it.verdict === 'PARETO_IMPROVEMENT';
                const isRegression = it.verdict === 'REGRESSION';
                return (
                  <div key={`${it.iteration}-${it.build_id}`} className="py-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-xs font-mono text-slate-400">
                          ITER 0{it.iteration}
                        </span>
                        <span className="text-sm font-mono font-semibold text-slate-900">
                          {it.build_id}
                        </span>
                        {it.parent_build_id && (
                          <span className="text-[11px] font-mono text-slate-400">
                            ← {it.parent_build_id}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs font-mono">
                        {it.what_if_verified && (
                          <span className="text-blue-700 font-medium">◆ What-If Verified</span>
                        )}
                        <span
                          className={`font-semibold ${
                            isPareto
                              ? 'text-emerald-700'
                              : isRegression
                                ? 'text-rose-700'
                                : it.verdict === 'BASELINE'
                                  ? 'text-slate-600'
                                  : 'text-amber-700'
                          }`}
                        >
                          {isPareto ? '● ' : isRegression ? '✖ ' : '▲ '}
                          {it.verdict}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed">{it.hypothesis}</p>

                    {it.changes_made.length > 0 && (
                      <ul className="space-y-0.5 pl-4 list-disc text-xs text-slate-600">
                        {it.changes_made.map((ch, idx) => (
                          <li key={idx}>{ch}</li>
                        ))}
                      </ul>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-slate-600">
                        {PERSONA_ORDER.map((pk) => {
                          const score = it.scores_by_persona[pk];
                          const delta = it.pareto_deltas?.[pk];
                          return (
                            <span key={pk}>
                              {pk}:{' '}
                              <strong className="text-slate-900">
                                {typeof score === 'number' ? score.toFixed(1) : '—'}
                              </strong>
                              {typeof delta === 'number' && (
                                <span
                                  className={
                                    delta >= 2
                                      ? ' text-emerald-700'
                                      : delta <= -2
                                        ? ' text-rose-700'
                                        : ' text-slate-400'
                                  }
                                >
                                  {' '}
                                  ({delta >= 0 ? '+' : ''}
                                  {delta.toFixed(1)})
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void onEmbodyDiskSession(it.build_id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:text-emerald-900 border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 rounded transition-colors"
                        >
                          <span>{lang === 'ar' ? 'عيش الشعور' : 'Relive Feel'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onInspectDiskSession(it.build_id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 hover:text-blue-900 border border-blue-200 bg-blue-50/50 hover:bg-blue-50 rounded transition-colors"
                        >
                          <Eye className="w-3 h-3" />
                          <span>{lang === 'ar' ? 'فحص' : 'Inspect'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Disk Session Store (/sessions/*.jsonl) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {lang === 'ar'
                ? 'مستودع الجلسات المسجَّلة على القرص (sessions/*.jsonl)'
                : 'Recorded Build Sessions on Disk (sessions/*.jsonl)'}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {lang === 'ar'
                ? 'أي جلسة يرسلها الوكيل عبر MCP أو CLI أو POST /api/sessions/ingest تظهر هنا فوراً.'
                : 'Any gameplay telemetry saved by an external AI agent via MCP, CLI, or POST /api/sessions/ingest appears here immediately.'}
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {sessions.length} {lang === 'ar' ? 'ملف' : 'builds'}
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {lang === 'ar'
              ? 'المجلد sessions/ فارغ حالياً. شغّل الحلقة التلقائية أو ارفع ملف JSONL.'
              : 'No .jsonl sessions stored in sessions/ yet. Run the 3-build demo or ingest telemetry via Load JSONL / API.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-mono uppercase text-slate-500">
                  <th className="py-2.5 px-4 font-semibold">Build ID</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Duration</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Balanced</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Novice</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Hardcore</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Explorer</th>
                  <th className="py-2.5 px-3 font-semibold">Integrity</th>
                  <th className="py-2.5 px-3 font-semibold">Top Pain Cause</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                      {s.id}
                      <div className="text-[10px] font-normal text-slate-400">
                        {s.recordCount} recs · {s.eventCount} events
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-600">
                      {s.durationSec.toFixed(1)}s
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold tabular-nums text-right text-slate-900">
                      {s.rememberedFun.balanced.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-700">
                      {s.rememberedFun.novice.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-700">
                      {s.rememberedFun.hardcore.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-700">
                      {s.rememberedFun.explorer.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      <span
                        className={
                          s.integrityStatus === 'VALID'
                            ? 'text-emerald-700 font-semibold'
                            : s.integrityStatus === 'SUSPECT'
                              ? 'text-rose-700 font-semibold'
                              : 'text-amber-700 font-semibold'
                        }
                      >
                        {s.integrityStatus === 'VALID' ? '● ' : '✖ '}
                        {s.integrityStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {s.topPainMechanic ?? '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void onEmbodyDiskSession(s.id)}
                          className="px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 border border-emerald-200 rounded"
                        >
                          {lang === 'ar' ? 'الشعور' : 'Feel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onInspectDiskSession(s.id)}
                          className="px-2.5 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50 border border-blue-200 rounded"
                        >
                          {lang === 'ar' ? 'المُصحِّح' : 'Debugger'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onCompareInWhatIf(s.id)}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded"
                        >
                          What-If
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSession(s.id)}
                          aria-label={`Delete session ${s.id}`}
                          className="p-1 text-slate-400 hover:text-rose-700 rounded hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* AI-Agent Integration & Multi-Engine Telemetry Hooks */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
          <div className="flex flex-wrap items-center gap-1" role="tablist">
            {Object.entries(AGENT_SNIPPETS).map(([key, item]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selectedSnippet === key}
                onClick={() => setSelectedSnippet(key)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  selectedSnippet === key
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopySnippet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copied
                ? lang === 'ar'
                  ? 'تم النسخ'
                  : 'Copied'
                : lang === 'ar'
                  ? 'نسخ'
                  : 'Copy'}
            </span>
          </button>
        </div>

        <div className="px-4 py-2 border-b border-slate-100 text-[11px] font-mono text-slate-500">
          {snippet.path}
        </div>
        <pre className="p-4 text-xs font-mono text-slate-800 bg-slate-50/30 overflow-x-auto leading-relaxed">
          <code>{snippet.code}</code>
        </pre>
      </section>
    </div>
  );
};
