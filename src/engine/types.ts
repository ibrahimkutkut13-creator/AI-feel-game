export type PersonaKey = 'novice' | 'balanced' | 'hardcore' | 'explorer';

export interface PersonaConfig {
  name: PersonaKey;
  c1: number;
  k1: number;
  c2: number;
  k2: number;
  rho: number;
  frust_mult: number;
  hab_mult: number;
  fatigue_thresh: number;
  rest_thresh: number;
}

export interface EngineWeights {
  w_flow: number;
  w_nov: number;
  w_phasic: number;
  w_clutch: number;
  w_relief: number;
  w_frust: number;
  w_overload: number;
  w_dead: number;
  fun_bias: number;
  fun_scale: number;
}

export interface SampleRecord {
  kind: 'sample';
  t: number;
  zone: string;
  tempo: number;
  threat: number;
  input_rate: number;
  progress_rate?: number;
  // Optional Circuit #8: Kinesthetic Fluency & Audiovisual Craft telemetry
  fps?: number;
  frame_jitter_ms?: number;
  input_latency_ms?: number;
  anim_smoothness?: number;
  visual_clarity?: number;
  vfx_clutter?: number;
  art_cohesion?: number;
  music_energy?: number;
  audio_clarity?: number;
}

export interface EventRecord {
  kind: 'event';
  t: number;
  zone: string;
  type: string;
  mechanic: string;
  intensity: number;
  outcome: number;
  difficulty: number;
  agency_coherence: number;
  // Optional Circuit #8: Multisensory Impact Juice telemetry
  hitstop_ms?: number;
  camera_impulse?: number;
  vfx_intensity?: number;
  audio_punch?: number;
  av_sync_ms?: number;
  haptic_kick?: number;
}

export type TelemetryRecord = SampleRecord | EventRecord;

export interface SimState {
  A: number;
  A_tonic: number;
  I_adapt: number;
  G: number;
  V: number;
  N: number;
  E: number;
  S: number;
  C: number;
  R_hat: number;
}

export type RegimeType =
  | 'CHAOTIC_OVERLOAD'
  | 'SENSORY_BURNOUT'
  | 'UNFAIR_FRUSTRATION'
  | 'GOOD_STRUGGLE'
  | 'CLUTCH_TENSION'
  | 'DEAD_BOREDOM'
  | 'AUTOPILOT_GRIND'
  | 'BREAKTHROUGH_RELIEF'
  | 'FLOW_PEAK'
  | 'TRANSITION_ENGAGED';

export interface TimelinePoint {
  t: number;
  zone: string;
  A: number;
  A_tonic: number;
  A_phasic: number;
  I_adapt: number;
  G: number;
  V: number;
  M: number;
  clutch: number;
  N: number;
  E: number;
  S: number;
  C: number;
  R_hat: number;
  salience: number;
  F: number;
  agency_mem: number;
  a_rate: number;
  regime: RegimeType;
}

export interface SessionScores {
  remembered_fun_peak_end: number;
  mean_fun: number;
  salience_weighted_fun: number;
  peak_p95: number;
  trough_p05: number;
  end_window_fun: number;
  dynamic_gradient: number;
  peak_clutch_tension: number;
}

export type RhythmVerdict =
  | 'HEALTHY_SAWTOOTH'
  | 'RECOVERY_DROUGHT_BURNOUT_RISK'
  | 'FLAT_UNDERSTIMULATED'
  | 'MISSING_TENSION_RELEASE_CYCLES';

export interface PacingAudit {
  rhythm_verdict: RhythmVerdict;
  completed_tension_release_cycles: number;
  max_recovery_drought_sec: number;
  breathing_rest_ratio: number;
  high_action_ratio: number;
}

export interface MemorableMoment {
  t: number;
  zone: string;
  fun_at_moment: number;
  salience: number;
  valence: 'POSITIVE_PEAK' | 'NEGATIVE_SCAR' | 'TENSE_HOOK';
}

export interface RegimeSegment {
  regime: RegimeType;
  window: [number, number];
  duration_sec: number;
  avg_fun: number;
  zones: string[];
  state_avg: {
    A: number;
    M: number;
    N: number;
    E: number;
    clutch: number;
  };
}

export interface SimulationResult {
  persona: PersonaKey;
  scores: SessionScores;
  pacing_audit: PacingAudit;
  memorable_moments: MemorableMoment[];
  segments: RegimeSegment[];
  timeline: TimelinePoint[];
  kc_weights: number[];
}

export interface TelemetryIntegrity {
  status: 'VALID' | 'VALID_WITH_WARNINGS' | 'SUSPECT';
  confidence: number;
  warnings: string[];
}

export interface CausalAttribution {
  event_type: string;
  mechanic: string;
  causal_delta_fun: number;
}

export interface DiagnosticWindow {
  rank: number;
  window_sec: [number, number];
  zones: string[];
  regime: RegimeType;
  avg_fun: number;
  state_avg: {
    A: number;
    M: number;
    N: number;
    E: number;
    clutch: number;
  };
  counterfactual_root_causes: CausalAttribution[];
  lever_hypotheses?: string[];
}

export interface SessionAnalysis {
  telemetry_integrity: TelemetryIntegrity;
  pareto_summary: {
    remembered_fun_by_persona: Record<PersonaKey, number>;
    mean_fun_by_persona: Record<PersonaKey, number>;
    primary_scores: SessionScores;
    pacing_audit: PacingAudit;
  };
  top_memorable_moments: MemorableMoment[];
  where_and_why_not_fun: DiagnosticWindow[];
  where_and_why_fun: DiagnosticWindow[];
  curve_sparkline_2s: number[];
  primary_simulation: SimulationResult;
  all_simulations: Record<PersonaKey, SimulationResult>;
}

export type ParetoVerdict =
  | 'PARETO_IMPROVEMENT'
  | 'REGRESSION'
  | 'TRADEOFF_SHIFT'
  | 'NEUTRAL_NOISE';

export interface BuildComparison {
  verdict: ParetoVerdict;
  remembered_fun_delta_by_persona: Record<PersonaKey, number>;
  baseline_pacing: RhythmVerdict;
  candidate_pacing: RhythmVerdict;
  pain_zone_count_delta: number;
  candidate_remaining_top_pain: DiagnosticWindow[];
  baseline_analysis: SessionAnalysis;
  candidate_analysis: SessionAnalysis;
}

export type WhatIfModification =
  | { op: 'remove_mechanic'; mechanic: string }
  | { op: 'tune_mechanic'; mechanic: string; outcome_mult?: number; agency_set?: number }
  | { op: 'insert_recovery_valley'; t_start: number; t_end: number };

export interface InvariantTestResult {
  id: number;
  name: string;
  circuit: string;
  passed: boolean;
  summary: string;
  scenarioKey: string;
  metrics: Record<string, string | number>;
}
