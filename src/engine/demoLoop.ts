import { FunSimulator } from './funsim.ts';
import type {
  BuildComparison,
  PersonaKey,
  SessionAnalysis,
  TelemetryRecord,
} from './types.ts';

export interface NeonRunnerLevelConfig {
  build_id: string;
  has_unfair_spike: boolean;
  spike_telegraph_ms: number;
  breather_valleys: boolean;
  reskin_clone_obstacles: boolean;
  clutch_climax_enabled: boolean;
}

export interface LoopIterationEntry {
  iteration: number;
  timestamp: string;
  build_id: string;
  parent_build_id: string | null;
  hypothesis: string;
  root_cause_targeted: string | null;
  changes_made: string[];
  what_if_verified: boolean;
  verdict: string;
  telemetry_status: string;
  scores_by_persona: Record<PersonaKey, number>;
  pareto_deltas: Partial<Record<PersonaKey, number>>;
}

export interface DemoLoopRunResult {
  builds: Array<{
    build_id: string;
    records: TelemetryRecord[];
    analysis: SessionAnalysis;
  }>;
  iterations: LoopIterationEntry[];
  comparisons: {
    v1_to_v2: BuildComparison;
    v2_to_v3: BuildComparison;
  };
}

function round(v: number, digits = 3): number {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function playtestNeonRunner(
  cfg: NeonRunnerLevelConfig,
  durationS = 56.0
): TelemetryRecord[] {
  const records: TelemetryRecord[] = [];
  const dt = 0.5;

  for (let t = 0; t <= durationS + 1e-9; t += dt) {
    const phase = t / durationS;
    const zoneIdx = Math.min(3, Math.floor(phase * 4));
    const zone = `sector_${zoneIdx + 1}`;

    let tempo: number;
    let threat: number;
    let inputRate: number;

    if (cfg.breather_valleys) {
      const wave = 0.5 + 0.5 * Math.sin(2.0 * Math.PI * (t / 14.0) - Math.PI / 2.0);
      tempo = 0.34 + 0.44 * wave;
      threat = 0.22 + 0.46 * wave;
      inputRate = 0.42 + 0.36 * wave;
    } else {
      tempo = 0.84 + 0.04 * Math.sin(t * 0.5);
      threat = 0.78 + 0.05 * Math.cos(t * 0.4);
      inputRate = 0.72;
    }

    if (cfg.clutch_climax_enabled && t >= 40.0 && t <= 50.0) {
      if (t >= 44.5 && t <= 46.5) {
        tempo = 0.42;
        threat = 0.24;
        inputRate = 0.5;
      } else {
        tempo = 0.66;
        threat = 0.56;
        inputRate = 0.78;
      }
    } else if (cfg.clutch_climax_enabled && t > 50.0) {
      tempo = 0.44;
      threat = 0.16;
      inputRate = 0.5;
    }

    records.push({
      kind: 'sample',
      t: round(t, 2),
      zone,
      tempo: round(clamp(tempo, 0.05, 0.98)),
      threat: round(clamp(threat, 0.05, 0.98)),
      input_rate: round(clamp(inputRate, 0.1, 0.98)),
      progress_rate: round(
        !cfg.has_unfair_spike || !(t >= 16.0 && t <= 22.0) ? 0.65 : -0.35
      ),
    });
  }

  if (cfg.reskin_clone_obstacles) {
    const cloneNames = ['ice_gap', 'snow_gap', 'frost_gap'];
    for (let i = 1; i <= 12; i++) {
      const evT = round(i * 4.0, 2);
      if (cfg.has_unfair_spike && evT >= 16.0 && evT <= 22.0) continue;
      records.push({
        kind: 'event',
        t: evT,
        zone: `sector_${Math.min(4, Math.floor(evT / 14) + 1)}`,
        type: 'challenge_win',
        mechanic: cloneNames[i % cloneNames.length],
        intensity: 0.62,
        outcome: 0.42,
        difficulty: 0.58,
        agency_coherence: 0.82,
      });
    }
  } else {
    const distinctVerbs: Array<
      [number, string, string, string, number, number, number, number]
    > = [
      [4.5, 'sector_1', 'challenge_win', 'wall_run', 0.54, 0.78, 0.48, 0.95],
      [9.5, 'sector_1', 'discovery', 'shortcut_vent', 0.62, 0.84, 0.52, 0.96],
      [15.5, 'sector_2', 'challenge_win', 'grapple_swing', 0.7, 0.85, 0.62, 0.94],
      [21.5, 'sector_2', 'close_call', 'laser_gate', 0.68, 0.62, 0.66, 0.94],
      [24.5, 'sector_2', 'challenge_win', 'laser_gate', 0.74, 0.88, 0.66, 0.96],
      [31.0, 'sector_3', 'challenge_win', 'rail_boost', 0.76, 0.88, 0.68, 0.95],
      [36.0, 'sector_3', 'discovery', 'aerial_draft', 0.68, 0.86, 0.58, 0.96],
    ];
    for (const [evT, zone, type, mechanic, intensity, outcome, difficulty, agency] of distinctVerbs) {
      records.push({
        kind: 'event',
        t: evT,
        zone,
        type,
        mechanic,
        intensity,
        outcome,
        difficulty,
        agency_coherence: agency,
      });
    }
  }

  if (cfg.has_unfair_spike) {
    const agency = cfg.spike_telegraph_ms < 150 ? 0.14 : 0.88;
    for (const evT of [16.5, 18.5, 20.5]) {
      records.push({
        kind: 'event',
        t: evT,
        zone: 'sector_2',
        type: 'challenge_fail',
        mechanic: 'toxic_spike',
        intensity: 0.92,
        outcome: -0.92,
        difficulty: 0.95,
        agency_coherence: agency,
      });
    }
  } else if (!cfg.clutch_climax_enabled) {
    records.push({
      kind: 'event',
      t: 17.0,
      zone: 'sector_2',
      type: 'challenge_fail',
      mechanic: 'telegraphed_spike',
      intensity: 0.72,
      outcome: -0.4,
      difficulty: 0.7,
      agency_coherence: 0.92,
    });
    records.push({
      kind: 'event',
      t: 20.0,
      zone: 'sector_2',
      type: 'challenge_win',
      mechanic: 'telegraphed_spike',
      intensity: 0.78,
      outcome: 0.84,
      difficulty: 0.72,
      agency_coherence: 0.95,
    });
  }

  if (cfg.clutch_climax_enabled) {
    const climaxEvents: Array<
      [number, string, string, string, number, number, number, number]
    > = [
      [41.5, 'sector_4', 'challenge_fail', 'warden_parry', 0.74, -0.26, 0.72, 0.94],
      [43.5, 'sector_4', 'close_call', 'warden_parry', 0.78, 0.72, 0.74, 0.95],
      [48.5, 'sector_4', 'milestone', 'warden_breakthrough', 0.86, 0.98, 0.78, 0.98],
      [52.5, 'sector_4', 'milestone', 'sector_escape', 0.64, 0.94, 0.56, 0.98],
    ];
    for (const [evT, zone, type, mechanic, intensity, outcome, difficulty, agency] of climaxEvents) {
      records.push({
        kind: 'event',
        t: evT,
        zone,
        type,
        mechanic,
        intensity,
        outcome,
        difficulty,
        agency_coherence: agency,
      });
    }
  }

  records.sort((a, b) => a.t - b.t || (a.kind === 'sample' ? -1 : 1));
  return records;
}

export function runAutonomousDemoLoop(): DemoLoopRunResult {
  const sim = new FunSimulator();

  const cfgV1: NeonRunnerLevelConfig = {
    build_id: 'demo_build_v1',
    has_unfair_spike: true,
    spike_telegraph_ms: 60,
    breather_valleys: false,
    reskin_clone_obstacles: true,
    clutch_climax_enabled: false,
  };
  const recV1 = playtestNeonRunner(cfgV1);
  const anV1 = sim.analyzeSession(recV1, 'balanced');
  const painCause = anV1.where_and_why_not_fun
    .flatMap((w) => w.counterfactual_root_causes)
    .find((c) => c.causal_delta_fun < 0);
  const topCauseV1 = painCause?.mechanic ?? 'toxic_spike';
  const whatIfV1 = sim.simulateWhatIf(recV1, [
    { op: 'tune_mechanic', mechanic: topCauseV1, agency_set: 0.92, outcome_mult: 0.4 },
    { op: 'insert_recovery_valley', t_start: 24.0, t_end: 30.0 },
  ]);

  const cfgV2: NeonRunnerLevelConfig = {
    build_id: 'demo_build_v2',
    has_unfair_spike: false,
    spike_telegraph_ms: 420,
    breather_valleys: true,
    reskin_clone_obstacles: true,
    clutch_climax_enabled: false,
  };
  const recV2 = playtestNeonRunner(cfgV2);
  const anV2 = sim.analyzeSession(recV2, 'balanced');
  const cmp12 = sim.compareBuilds(recV1, recV2);
  const whatIfV2 = sim.simulateWhatIf(recV2, [
    { op: 'tune_mechanic', mechanic: 'ice_gap', outcome_mult: 2.0, agency_set: 0.96 },
    { op: 'tune_mechanic', mechanic: 'snow_gap', outcome_mult: 2.0, agency_set: 0.96 },
    { op: 'tune_mechanic', mechanic: 'frost_gap', outcome_mult: 2.0, agency_set: 0.96 },
  ]);

  const cfgV3: NeonRunnerLevelConfig = {
    build_id: 'demo_build_v3',
    has_unfair_spike: false,
    spike_telegraph_ms: 420,
    breather_valleys: true,
    reskin_clone_obstacles: false,
    clutch_climax_enabled: true,
  };
  const recV3 = playtestNeonRunner(cfgV3);
  const anV3 = sim.analyzeSession(recV3, 'balanced');
  const cmp23 = sim.compareBuilds(recV2, recV3);

  const now = new Date().toISOString();

  const iterations: LoopIterationEntry[] = [
    {
      iteration: 1,
      timestamp: now,
      build_id: cfgV1.build_id,
      parent_build_id: null,
      hypothesis: 'Baseline playtest capture of initial Neon Runner prototype.',
      root_cause_targeted: topCauseV1,
      changes_made: [
        'Recorded initial prototype telemetry (unfair 60ms spike trap, flat high tempo, reskinned clones).',
      ],
      what_if_verified: false,
      verdict: 'BASELINE',
      telemetry_status: anV1.telemetry_integrity.status,
      scores_by_persona: anV1.pareto_summary.remembered_fun_by_persona,
      pareto_deltas: {},
    },
    {
      iteration: 2,
      timestamp: now,
      build_id: cfgV2.build_id,
      parent_build_id: cfgV1.build_id,
      hypothesis: `Eliminate unfair ${topCauseV1} spikes (420ms telegraph) and add sawtooth breather valleys (What-If verdict: ${whatIfV1.verdict}).`,
      root_cause_targeted: topCauseV1,
      changes_made: [
        'Increased hazard telegraph window from 60ms to 420ms (agency_coherence 0.14 -> 0.92)',
        'Replaced flat 0.84 tempo grind with 14s sawtooth tension-release breather valleys',
      ],
      what_if_verified: whatIfV1.verdict === 'PARETO_IMPROVEMENT',
      verdict: cmp12.verdict,
      telemetry_status: anV2.telemetry_integrity.status,
      scores_by_persona: anV2.pareto_summary.remembered_fun_by_persona,
      pareto_deltas: cmp12.remembered_fun_delta_by_persona,
    },
    {
      iteration: 3,
      timestamp: now,
      build_id: cfgV3.build_id,
      parent_build_id: cfgV2.build_id,
      hypothesis: `Replace reskinned ice/snow/frost clones caught by FlyBloom with distinct mechanical verbs and add a fair clutch climax (What-If verdict: ${whatIfV2.verdict}).`,
      root_cause_targeted: 'reskin_habituation',
      changes_made: [
        'Replaced 3 cosmetically reskinned gap clones with distinct wall_run, grapple_swing, laser_gate, rail_boost verbs',
        'Added fair 2-step Warden clutch climax + breakthrough catharsis ending (Peak-End lift)',
      ],
      what_if_verified: whatIfV2.verdict === 'PARETO_IMPROVEMENT',
      verdict: cmp23.verdict,
      telemetry_status: anV3.telemetry_integrity.status,
      scores_by_persona: anV3.pareto_summary.remembered_fun_by_persona,
      pareto_deltas: cmp23.remembered_fun_delta_by_persona,
    },
  ];

  return {
    builds: [
      { build_id: cfgV1.build_id, records: recV1, analysis: anV1 },
      { build_id: cfgV2.build_id, records: recV2, analysis: anV2 },
      { build_id: cfgV3.build_id, records: recV3, analysis: anV3 },
    ],
    iterations,
    comparisons: {
      v1_to_v2: cmp12,
      v2_to_v3: cmp23,
    },
  };
}
