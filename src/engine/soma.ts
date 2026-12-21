/**
 * FunSim v4.0 SomaEngine — Computational Affective, Interoceptive & Multisensory
 * Neuroscience Core (Circuits #6, #7 & #8) in TypeScript.
 *
 * Mirrors funsim_mcp/soma.py deterministically:
 *  - Circuit #6: Active Inference Free-Energy error dynamics (-dFE/dt),
 *    3D PAD Core Affect (Pleasure, Arousal, Dominance), Autonomic Interoception
 *    (HR bpm, HRV ms, Breath Rate, Muscle Tension, Gut-Drop, Cognitive Tunneling),
 *    15 Orthogonal Felt Game Emotions, and Cognitive-Affective Modulators.
 *  - Circuit #7: Damasio Somatic Marker Memory Bank (persistent zone/mechanic
 *    emotional tags firing pre-stimulus anticipatory flinch or eager pull).
 *  - Circuit #8: Multisensory Craft & Kinesthetic Juice Core (Stein-Stanford A/V
 *    superadditivity & Temporal Binding Window, Pelli-Rosenholtz visual crowding,
 *    Claypool input latency & frame fluency, Reber aesthetic fluency,
 *    Pichlmair-Johansen hitstop/camera juice, Juslin-Vastfjall music resonance).
 */
import { FunSimulator, PERSONAS } from './funsim.ts';
import type {
  EngineWeights,
  EventRecord,
  PersonaKey,
  SampleRecord,
  TelemetryRecord,
} from './types.ts';

export type EmotionKey =
  | 'flow_locked_in'
  | 'clutch_electric'
  | 'triumph_catharsis'
  | 'awe_wonder'
  | 'curiosity_pull'
  | 'dread_suspense'
  | 'warm_relief'
  | 'unfair_betrayal'
  | 'panic_overwhelm'
  | 'burnout_exhaustion'
  | 'hollow_deja_vu'
  | 'dead_boredom'
  | 'visceral_crunch'
  | 'aesthetic_immersion'
  | 'sensory_friction';

export type SensoryVerdict =
  | 'AAA_JUICE'
  | 'CLEAN_CRAFT'
  | 'FLAT_DRY'
  | 'SENSORY_FRICTION'
  | 'NOT_INSTRUMENTED';

const SAMPLE_SENSORY_KEYS: ReadonlyArray<keyof SampleRecord> = [
  'fps',
  'frame_jitter_ms',
  'input_latency_ms',
  'anim_smoothness',
  'visual_clarity',
  'vfx_clutter',
  'art_cohesion',
  'music_energy',
  'audio_clarity',
];

const EVENT_SENSORY_KEYS: ReadonlyArray<keyof EventRecord> = [
  'hitstop_ms',
  'camera_impulse',
  'vfx_intensity',
  'audio_punch',
  'av_sync_ms',
  'haptic_kick',
];

export const EMOTION_KEYS: EmotionKey[] = [
  'flow_locked_in',
  'clutch_electric',
  'triumph_catharsis',
  'awe_wonder',
  'curiosity_pull',
  'dread_suspense',
  'warm_relief',
  'unfair_betrayal',
  'panic_overwhelm',
  'burnout_exhaustion',
  'hollow_deja_vu',
  'dead_boredom',
  'visceral_crunch',
  'aesthetic_immersion',
  'sensory_friction',
];

export const POSITIVE_DRAMATIC_EMOTIONS = new Set<EmotionKey>([
  'flow_locked_in',
  'clutch_electric',
  'triumph_catharsis',
  'awe_wonder',
  'curiosity_pull',
  'dread_suspense',
  'warm_relief',
  'visceral_crunch',
  'aesthetic_immersion',
]);

export const EMOTION_META: Record<
  EmotionKey,
  { label: string; labelAr: string; valence: 'positive' | 'dramatic' | 'negative'; color: string }
> = {
  flow_locked_in: { label: 'Flow (Locked-In)', labelAr: 'التدفق والاندماج', valence: 'positive', color: '#2563EB' },
  clutch_electric: { label: 'Clutch (Electric Edge)', labelAr: 'توتر الحافة الحاسم', valence: 'dramatic', color: '#7C3AED' },
  triumph_catharsis: { label: 'Triumph & Catharsis', labelAr: 'نشوة الانفراج والنصر', valence: 'positive', color: '#059669' },
  awe_wonder: { label: 'Awe & Wonder', labelAr: 'الدهشة والانبهار', valence: 'positive', color: '#0891B2' },
  curiosity_pull: { label: 'Curiosity Pull', labelAr: 'جاذبية الفضول', valence: 'positive', color: '#0284C7' },
  dread_suspense: { label: 'Suspenseful Dread', labelAr: 'ترقّب ورهبة مشوقة', valence: 'dramatic', color: '#D97706' },
  warm_relief: { label: 'Warm Relief', labelAr: 'ارتياح والتقاط أنفاس', valence: 'positive', color: '#10B981' },
  unfair_betrayal: { label: 'Unfair Betrayal (Tilt)', labelAr: 'غضب الظلم والخيانة', valence: 'negative', color: '#DC2626' },
  panic_overwhelm: { label: 'Chaotic Panic', labelAr: 'ذعر الفوضى والارتباك', valence: 'negative', color: '#E11D48' },
  burnout_exhaustion: { label: 'Sensory Burnout', labelAr: 'الاستنزاف والإرهاق', valence: 'negative', color: '#EA580C' },
  hollow_deja_vu: { label: 'Hollow Deja Vu', labelAr: 'تخدّر التكرار المزيّف', valence: 'negative', color: '#64748B' },
  dead_boredom: { label: 'Dead Boredom', labelAr: 'الملل والفتور', valence: 'negative', color: '#94A3B8' },
  visceral_crunch: { label: 'Visceral Impact (Juice)', labelAr: 'ثقل الضربة والـ Juice', valence: 'positive', color: '#4F46E5' },
  aesthetic_immersion: { label: 'Aesthetic Immersion', labelAr: 'الانغماس البصري والسمعي', valence: 'positive', color: '#0D9488' },
  sensory_friction: { label: 'Sensory Friction (Lag/Soup)', labelAr: 'احتكاك حسي (تقطيع وفوضى)', valence: 'negative', color: '#B91C1C' },
};

export interface SensoryTickState {
  sensory_active: boolean;
  kinesthetic_fluency: number;
  impact_juice: number;
  audiovisual_cohesion: number;
  visual_crowding: number;
  av_sync_binding: number;
  music_resonance: number;
  sensory_pleasure_multiplier: number;
  fps: number;
  input_latency_ms: number;
  vfx_clutter: number;
  visual_clarity: number;
}

export interface SensorySummary {
  sensory_telemetry_present: boolean;
  sensory_verdict: SensoryVerdict;
  sensory_adjusted_fun: number;
  mean_kinesthetic_fluency: number;
  peak_impact_juice: number;
  mean_visual_clarity: number;
  peak_vfx_clutter: number;
  peak_visual_crowding: number;
  mean_music_resonance: number;
  max_av_sync_ms: number;
  mean_sensory_multiplier: number;
  sensory_recommendations: string[];
}

export interface AffectPoint {
  t: number;
  zone: string;
  F: number;
  pad: { pleasure: number; arousal: number; dominance: number };
  active_inference: { free_energy: number; error_reduction_velocity: number };
  somatic: {
    hr_bpm: number;
    hrv_ms: number;
    breath_rate_rpm: number;
    muscle_tension: number;
    gut_drop: number;
    cognitive_tunneling: number;
    somatic_anticipation: number;
    somatic_flash: string | null;
  };
  sensory: SensoryTickState;
  emotions: Record<EmotionKey, number>;
  dominant_emotion: EmotionKey;
  dominant_intensity: number;
  secondary_emotion: EmotionKey;
  secondary_intensity: number;
  cognitive_modulators: {
    attention_aperture: number;
    impatience_quit_urge: number;
    risk_appetite: number;
    exploration_drive: number;
    reaction_jitter_ms: number;
  };
  active_mechanic: string | null;
  active_event_type: string | null;
}

export interface FeltBeat {
  t: number;
  zone: string;
  dominant_emotion: EmotionKey;
  dominant_label: string;
  dominant_intensity: number;
  pad: { pleasure: number; arousal: number; dominance: number };
  hr_bpm: number;
  hrv_ms: number;
  gut_drop: number;
  quit_urge: number;
  somatic_flash: string | null;
  felt_monologue: string;
}

export interface SomaticMarkerItem {
  target: string;
  marker: number;
}

export interface EmbodiedExperienceResult {
  persona: PersonaKey;
  remembered_fun_peak_end: number;
  emotional_summary: {
    dominant_emotion_overall: EmotionKey;
    dominant_emotion_label: string;
    emotional_palette_count: number;
    emotional_palette: EmotionKey[];
    emotion_peaks: Record<EmotionKey, number>;
    emotion_means: Record<EmotionKey, number>;
    peak_hr_bpm: number;
    min_hrv_ms: number;
    peak_quit_urge: number;
    would_rage_quit: boolean;
    quit_risk_timestamp: number | null;
  };
  sensory_summary: SensorySummary;
  somatic_memory: {
    scars: SomaticMarkerItem[];
    anchors: SomaticMarkerItem[];
    zone_markers: Record<string, number>;
    mechanic_markers: Record<string, number>;
  };
  first_person_review: string;
  felt_beats: FeltBeat[];
  affect_timeline: AffectPoint[];
}

interface SomaState {
  fe: number;
  hr_bpm: number;
  hrv_ms: number;
  resolution_surge: number;
  betrayal_shock: number;
  fair_setback_pulse: number;
  discovery_pulse: number;
  quit_urge: number;
  impact_juice_pulse: number;
  desync_jolt: number;
  shake_nausea: number;
  sensory_seen: boolean;
  sample_sensory_seen: boolean;
  event_sensory_seen: boolean;
  last_av_sync_ms: number;
  max_av_sync_ms: number;
  peak_shake_nausea: number;
  zone_markers: Record<string, number>;
  zone_marker_time: Record<string, number>;
  mech_markers: Record<string, number>;
  mech_marker_time: Record<string, number>;
  seen_mechanics: Record<string, number>;
  last_zone: string;
  last_threat: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function roundTo(v: number, digits = 3): number {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

function createInitialSomaState(): SomaState {
  return {
    fe: 0.2,
    hr_bpm: 72.0,
    hrv_ms: 68.0,
    resolution_surge: 0.0,
    betrayal_shock: 0.0,
    fair_setback_pulse: 0.0,
    discovery_pulse: 0.0,
    quit_urge: 0.0,
    impact_juice_pulse: 0.0,
    desync_jolt: 0.0,
    shake_nausea: 0.0,
    sensory_seen: false,
    sample_sensory_seen: false,
    event_sensory_seen: false,
    last_av_sync_ms: 18.0,
    max_av_sync_ms: 0.0,
    peak_shake_nausea: 0.0,
    zone_markers: {},
    zone_marker_time: {},
    mech_markers: {},
    mech_marker_time: {},
    seen_mechanics: {},
    last_zone: '',
    last_threat: 0.1,
  };
}

export class SomaEngine {
  readonly dt: number;
  readonly sim: FunSimulator;

  constructor(dt = 0.2, sim?: FunSimulator, weights?: EngineWeights) {
    this.dt = dt;
    this.sim = sim ?? new FunSimulator(dt, weights);
  }

  private stepSoma(
    soma: SomaState,
    pt: {
      t: number;
      zone: string;
      A: number;
      A_tonic: number;
      A_phasic: number;
      G: number;
      V: number;
      M: number;
      clutch: number;
      N: number;
      E: number;
      C: number;
      salience: number;
      F: number;
      agency_mem: number;
      a_rate: number;
    },
    stepEvents: EventRecord[],
    sample: SampleRecord | undefined
  ): AffectPoint {
    const dt = this.dt;
    const threat = sample?.threat ?? 0.1;
    const { t, zone, A, A_tonic, A_phasic, G, V, M, clutch, N, E, C, salience, F, agency_mem, a_rate } = pt;

    soma.resolution_surge *= Math.exp(-dt / 2.2);
    soma.betrayal_shock *= Math.exp(-dt / 3.4);
    soma.fair_setback_pulse *= Math.exp(-dt / 2.6);
    soma.discovery_pulse *= Math.exp(-dt / 3.2);
    soma.impact_juice_pulse *= Math.exp(-dt / 1.8);
    soma.desync_jolt *= Math.exp(-dt / 2.6);
    soma.shake_nausea *= Math.exp(-dt / 2.2);

    // Circuit #8A: Continuous Sensory Craft, Kinesthetic Fluency & Visual Crowding
    const sampleHasSensory =
      sample !== undefined && SAMPLE_SENSORY_KEYS.some((k) => sample[k] !== undefined && sample[k] !== null);
    if (sampleHasSensory) {
      soma.sensory_seen = true;
      soma.sample_sensory_seen = true;
    }

    const fps = sample?.fps ?? 60.0;
    const jitter = sample?.frame_jitter_ms ?? 1.5;
    const latency = sample?.input_latency_ms ?? 28.0;
    const anim = clamp(sample?.anim_smoothness ?? 0.8, 0.0, 1.0);
    const visClarity = clamp(sample?.visual_clarity ?? 0.78, 0.0, 1.0);
    const vfxClutter = clamp(sample?.vfx_clutter ?? 0.15, 0.0, 1.0);
    const artCohesion = clamp(sample?.art_cohesion ?? 0.75, 0.0, 1.0);
    const audioClarity = clamp(sample?.audio_clarity ?? 0.8, 0.0, 1.0);
    const hasMusic = sample?.music_energy !== undefined && sample?.music_energy !== null;
    const musicEnergy = hasMusic ? clamp(sample!.music_energy!, 0.0, 1.0) : 0.0;

    const fpsScore = clamp((fps - 18.0) / 42.0, 0.0, 1.0);
    const jitterScore = clamp(1.0 - Math.max(0.0, jitter - 1.5) / 16.0, 0.0, 1.0);
    const latencyScore = clamp(1.0 - Math.max(0.0, latency - 32.0) / 110.0, 0.0, 1.0);
    const kinestheticFluency = clamp(
      0.28 * fpsScore + 0.24 * jitterScore + 0.28 * latencyScore + 0.2 * anim,
      0.0,
      1.0
    );
    const motorMud = clamp(1.0 - kinestheticFluency, 0.0, 1.0);
    const visualCrowding = clamp(
      clamp((vfxClutter - 0.42) / 0.46, 0.0, 1.0) * (1.0 - 0.55 * visClarity) +
        clamp((0.45 - visClarity) / 0.35, 0.0, 1.0) * 0.55,
      0.0,
      1.0
    );
    const musicSync = hasMusic
      ? clamp(1.0 - Math.abs(musicEnergy - A) / 0.75, 0.0, 1.0) *
        (musicEnergy <= 0.05 && A >= 0.45 ? 0.45 : 1.0)
      : 0.65;
    const audiovisualCohesion = clamp(
      (0.34 * artCohesion + 0.3 * visClarity + 0.2 * musicSync + 0.16 * audioClarity) *
        (1.0 - 0.78 * visualCrowding),
      0.0,
      1.0
    );

    // Pre-stimulus Damasio Somatic Marker anticipation
    let somaticAnticipation = 0.0;
    let somaticFlash: string | null = null;
    if (zone in soma.zone_markers) {
      const age = t - (soma.zone_marker_time[zone] ?? t);
      if (age >= 1.2) {
        const zm = soma.zone_markers[zone];
        somaticAnticipation = zm;
        if (zm <= -0.3 && soma.last_zone !== zone) {
          somaticFlash = `Somatic flinch upon re-entering '${zone}' (amygdala scar ${zm >= 0 ? '+' : ''}${zm.toFixed(2)} from earlier unfair pain)`;
        } else if (zm >= 0.35 && soma.last_zone !== zone) {
          somaticFlash = `Warm anticipatory pull entering '${zone}' (positive somatic anchor +${zm.toFixed(2)})`;
        }
      }
    }

    let activeMech: string | null = null;
    let activeEventType: string | null = null;

    for (const ev of stepEvents) {
      const mech = ev.mechanic || 'action';
      const evType = ev.type || 'event';
      const outcome = ev.outcome;
      const agency = ev.agency_coherence ?? 0.85;
      activeMech = mech;
      activeEventType = evType;
      soma.seen_mechanics[mech] = (soma.seen_mechanics[mech] ?? 0) + 1;

      if (mech in soma.mech_markers && t - (soma.mech_marker_time[mech] ?? t) >= 1.2) {
        const mm = soma.mech_markers[mech];
        if (Math.abs(mm) > Math.abs(somaticAnticipation)) {
          somaticAnticipation = mm;
        }
        if (mm <= -0.35 && !somaticFlash) {
          somaticFlash = `Pre-impact dread on '${mech}' (learned scar ${mm.toFixed(2)})`;
        }
      }

      if (outcome < -0.2) {
        if (agency < 0.58) {
          soma.betrayal_shock = clamp(
            soma.betrayal_shock + 1.1 * Math.abs(outcome) * (1.0 - agency),
            0.0,
            1.4
          );
        } else {
          soma.fair_setback_pulse = clamp(
            soma.fair_setback_pulse + 0.78 * Math.abs(outcome) * agency,
            0.0,
            1.2
          );
        }
      } else if (outcome > 0.35) {
        const struggleContext = clamp(
          V + 0.65 * soma.fe + (evType === 'milestone' ? 0.3 : 0.0),
          0.0,
          1.3
        );
        if (
          (evType === 'milestone' || evType === 'challenge_win') &&
          (V > 0.14 || soma.fe > 0.24 || outcome >= 0.85)
        ) {
          soma.resolution_surge = clamp(
            soma.resolution_surge + 0.78 * outcome * Math.max(0.45, struggleContext),
            0.0,
            1.4
          );
        }
        if (evType === 'discovery' || (N >= 0.52 && soma.seen_mechanics[mech] === 1)) {
          soma.discovery_pulse = clamp(
            soma.discovery_pulse + 0.88 * Math.max(0.45, N) * Math.max(0.4, outcome),
            0.0,
            1.3
          );
        }
      }

      // Circuit #8B: Stein-Stanford Multisensory Impact Juice & Temporal Binding Window
      const evHasSensory = EVENT_SENSORY_KEYS.some((k) => ev[k] !== undefined && ev[k] !== null);
      if (evHasSensory) {
        soma.sensory_seen = true;
        soma.event_sensory_seen = true;
        const hitstopMs = Math.max(0.0, ev.hitstop_ms ?? 0.0);
        const cam = clamp(ev.camera_impulse ?? 0.0, 0.0, 1.0);
        const vfx = clamp(ev.vfx_intensity ?? 0.0, 0.0, 1.0);
        const sfx = clamp(ev.audio_punch ?? 0.0, 0.0, 1.0);
        const avSyncMs = Math.max(0.0, ev.av_sync_ms ?? 18.0);
        const haptic = clamp(ev.haptic_kick ?? 0.0, 0.0, 1.0);

        soma.last_av_sync_ms = avSyncMs;
        if (avSyncMs > soma.max_av_sync_ms) {
          soma.max_av_sync_ms = avSyncMs;
        }

        let hitstopQ = 0.0;
        if (hitstopMs <= 0.0) {
          hitstopQ = 0.0;
        } else if (hitstopMs <= 65.0) {
          hitstopQ = clamp(hitstopMs / 50.0, 0.0, 1.0);
        } else {
          hitstopQ = clamp(Math.exp(-(((hitstopMs - 65.0) / 68.0) ** 2)), 0.0, 1.0);
        }
        const hitstopFreezePen = clamp((hitstopMs - 150.0) / 140.0, 0.0, 1.0);
        const camQ = clamp(cam / 0.45, 0.0, 1.0) * (1.0 - 0.65 * clamp((cam - 0.8) / 0.2, 0.0, 1.0));
        const shakePen = clamp((cam - 0.84) / 0.16, 0.0, 1.0);
        const tbwBinding = Math.exp(-((avSyncMs / 88.0) ** 2));

        const unimodal = 0.3 * vfx + 0.34 * sfx + 0.22 * hitstopQ + 0.14 * camQ + 0.08 * haptic;
        const superadditive = 0.48 * Math.sqrt(vfx * sfx) * (0.45 + 0.55 * Math.max(hitstopQ, camQ));
        const rawJuice = clamp(
          (unimodal + superadditive) *
            tbwBinding *
            (1.0 - 0.65 * visualCrowding) *
            (0.45 + 0.55 * kinestheticFluency),
          0.0,
          1.2
        );
        soma.impact_juice_pulse = clamp(soma.impact_juice_pulse + 0.92 * rawJuice, 0.0, 1.25);

        if (avSyncMs > 95.0 && (vfx > 0.25 || sfx > 0.25)) {
          soma.desync_jolt = clamp(
            soma.desync_jolt + 0.95 * clamp((avSyncMs - 85.0) / 110.0, 0.0, 1.0),
            0.0,
            1.2
          );
        }
        if (shakePen > 0.0 || hitstopFreezePen > 0.0) {
          soma.shake_nausea = clamp(
            soma.shake_nausea + 0.75 * Math.max(shakePen, hitstopFreezePen),
            0.0,
            1.2
          );
          if (soma.shake_nausea > soma.peak_shake_nausea) {
            soma.peak_shake_nausea = soma.shake_nausea;
          }
        }
      }

      const evVal =
        outcome < 0
          ? clamp(outcome * (1.5 - 0.95 * agency), -1.0, 0.0)
          : clamp(outcome * (0.4 + 0.6 * N), 0.0, 1.0);
      const lr = clamp(0.32 + 0.32 * salience, 0.28, 0.74);
      const prevM = soma.mech_markers[mech] ?? 0.0;
      soma.mech_markers[mech] = clamp(prevM + lr * (evVal - prevM), -1.0, 1.0);
      soma.mech_marker_time[mech] = t;

      const prevZ = soma.zone_markers[zone] ?? 0.0;
      soma.zone_markers[zone] = clamp(prevZ + 0.72 * lr * (evVal - prevZ), -1.0, 1.0);
      soma.zone_marker_time[zone] = t;
    }

    soma.last_zone = zone;
    soma.last_threat = threat;

    // Active Inference Free Energy & Error Velocity
    const feInst = clamp(
      0.34 * C +
        0.36 * V +
        0.26 * (1.0 - agency_mem) * clamp(V + 0.2, 0.0, 1.0) +
        0.18 * E +
        0.14 * Math.max(0.0, threat - G) +
        0.24 * soma.betrayal_shock -
        0.22 * soma.resolution_surge,
      0.0,
      1.2
    );
    const fePrev = soma.fe;
    soma.fe = soma.fe + (feInst - soma.fe) * (dt / 1.2);
    const feVelocity = clamp(-(soma.fe - fePrev) / dt + 0.55 * soma.resolution_surge, -1.5, 1.5);

    // Circuit #8C: 3 Sensory-Affective Emotions (strictly 0 when sensory telemetry absent)
    let visceral_crunch = 0.0;
    let aesthetic_immersion = 0.0;
    let sensory_friction = 0.0;
    if (soma.sensory_seen) {
      visceral_crunch = clamp(
        soma.impact_juice_pulse *
          (0.55 + 0.45 * kinestheticFluency) *
          (1.0 - 0.72 * visualCrowding) *
          (1.0 - 0.7 * soma.desync_jolt),
        0.0,
        1.0
      );
      aesthetic_immersion = soma.sample_sensory_seen
        ? clamp(
            audiovisualCohesion *
              (0.45 + 0.55 * kinestheticFluency) *
              (0.55 + 0.45 * clamp(1.0 - E, 0.0, 1.0)) *
              (1.0 - 0.68 * soma.betrayal_shock) *
              (1.0 - 0.75 * visualCrowding) *
              1.12,
            0.0,
            1.0
          )
        : 0.0;
      sensory_friction = clamp(
        0.88 * visualCrowding +
          0.82 * clamp((motorMud - 0.22) / 0.58, 0.0, 1.0) +
          0.78 * soma.desync_jolt +
          0.65 * soma.shake_nausea,
        0.0,
        1.0
      );
    }

    // 3D PAD Core Affect
    let pleasure = clamp(
      (F - 50.0) / 40.0 +
        0.35 * Math.tanh(feVelocity) +
        0.34 * soma.resolution_surge -
        0.55 * soma.betrayal_shock +
        0.18 * somaticAnticipation,
      -1.0,
      1.0
    );
    const arousal = clamp(
      0.68 * A +
        0.26 * A_phasic +
        0.14 * Math.max(0.0, -somaticAnticipation) +
        0.12 * soma.betrayal_shock,
      0.0,
      1.0
    );
    const gRatio = (G + 0.08) / (G + V + 0.16);
    let dominance = clamp(
      (agency_mem - 0.5) * 1.45 +
        (gRatio - 0.5) * 0.95 -
        0.78 * C -
        0.44 * E -
        0.48 * soma.betrayal_shock,
      -1.0,
      1.0
    );

    if (soma.sensory_seen) {
      pleasure = clamp(
        pleasure + 0.26 * visceral_crunch + 0.2 * aesthetic_immersion - 0.42 * sensory_friction,
        -1.0,
        1.0
      );
      dominance = clamp(dominance + 0.14 * visceral_crunch - 0.44 * sensory_friction, -1.0, 1.0);
    }

    // 15 Orthogonal Felt Game Emotions
    const wundtSweet = Math.exp(-(((A - 0.6) / 0.24) ** 2));
    let flow_locked_in = clamp(
      wundtSweet *
        clamp((M + 0.16) / 0.62, 0.0, 1.0) *
        clamp((agency_mem - 0.45) / 0.42, 0.0, 1.0) *
        clamp(N / 0.38, 0.2, 1.0) *
        (1.0 - 0.68 * E) *
        (1.0 - 0.82 * C) *
        (1.0 - 0.75 * soma.betrayal_shock) *
        1.18,
      0.0,
      1.0
    );
    if (soma.sensory_seen) {
      flow_locked_in = clamp(
        flow_locked_in * (1.0 - 0.55 * sensory_friction) * (1.0 + 0.14 * visceral_crunch),
        0.0,
        1.0
      );
    }

    const clutch_electric = clamp(
      clamp(clutch / 0.34, 0.0, 1.0) *
        clamp((A - 0.3) / 0.38, 0.0, 1.0) *
        clamp((agency_mem - 0.5) / 0.35, 0.0, 1.0) *
        (1.0 - 0.75 * C) *
        (1.0 - 0.7 * soma.betrayal_shock) *
        1.18,
      0.0,
      1.0
    );
    const triumph_catharsis = clamp(
      (0.88 * soma.resolution_surge +
        0.52 * clamp(-a_rate / 0.32, 0.0, 1.0) * clamp(M / 0.38, 0.0, 1.0) +
        0.32 * clamp(feVelocity, 0.0, 1.0)) *
        clamp((agency_mem - 0.38) / 0.42, 0.0, 1.0) *
        (1.0 - 0.7 * soma.betrayal_shock),
      0.0,
      1.0
    );
    const awe_wonder = clamp(
      (0.72 * soma.discovery_pulse +
        0.48 * clamp((N - 0.46) / 0.42, 0.0, 1.0) * clamp((pleasure + 0.25) / 1.0, 0.0, 1.0)) *
        (1.0 - 0.75 * C) *
        (1.0 - 0.65 * soma.betrayal_shock),
      0.0,
      1.0
    );
    const curiosity_pull = clamp(
      clamp((N - 0.34) / 0.52, 0.0, 1.0) *
        clamp(agency_mem, 0.0, 1.0) *
        (1.0 - 0.8 * C) *
        (1.0 - 0.6 * E) *
        (0.62 + 0.38 * soma.discovery_pulse),
      0.0,
      1.0
    );
    const dread_suspense = clamp(
      (0.52 * threat +
        0.45 * clamp(V / 0.52, 0.0, 1.0) +
        0.38 * soma.fair_setback_pulse +
        0.28 * Math.max(0.0, -somaticAnticipation)) *
        clamp((agency_mem - 0.54) / 0.3, 0.0, 1.0) *
        (1.0 - 0.85 * C) *
        (1.0 - 0.85 * soma.betrayal_shock),
      0.0,
      1.0
    );
    const warm_relief = clamp(
      clamp((0.48 - A) / 0.28, 0.0, 1.0) *
        clamp((A_tonic - A + 0.14) / 0.3, 0.0, 1.0) *
        (0.55 + 0.45 * clamp(M + 0.25, 0.0, 1.0)) *
        (1.0 - 0.8 * soma.betrayal_shock) +
        0.42 * soma.resolution_surge * clamp((0.58 - A) / 0.35, 0.0, 1.0),
      0.0,
      1.0
    );
    const unfair_betrayal = clamp(
      0.88 * soma.betrayal_shock +
        0.78 * clamp((0.62 - agency_mem) / 0.4, 0.0, 1.0) * clamp(V / 0.42, 0.0, 1.0) +
        0.36 * Math.max(0.0, -somaticAnticipation) * clamp((0.68 - agency_mem) / 0.38, 0.0, 1.0),
      0.0,
      1.0
    );
    const panic_overwhelm = clamp(
      0.92 * clamp((C - 0.18) / 0.44, 0.0, 1.0) +
        0.42 * clamp(-dominance, 0.0, 1.0) * clamp((A - 0.54) / 0.35, 0.0, 1.0),
      0.0,
      1.0
    );
    const burnout_exhaustion = clamp(
      0.86 * clamp((E - 0.2) / 0.54, 0.0, 1.0) +
        0.4 * clamp((A_tonic - 0.6) / 0.3, 0.0, 1.0) * clamp(E / 0.38, 0.0, 1.0),
      0.0,
      1.0
    );
    const hollow_deja_vu = clamp(
      clamp((0.36 - N) / 0.25, 0.0, 1.0) *
        clamp((A - 0.16) / 0.3, 0.25, 1.0) *
        (1.0 - 0.6 * soma.betrayal_shock) *
        (1.0 - 0.6 * C),
      0.0,
      1.0
    );
    const dead_boredom = clamp(
      clamp((0.3 - A) / 0.24, 0.0, 1.0) *
        clamp((0.46 - N) / 0.35, 0.3, 1.0) *
        (1.0 - 0.75 * warm_relief) *
        (1.0 - 0.6 * soma.resolution_surge),
      0.0,
      1.0
    );

    const emotions: Record<EmotionKey, number> = {
      flow_locked_in: roundTo(flow_locked_in),
      clutch_electric: roundTo(clutch_electric),
      triumph_catharsis: roundTo(triumph_catharsis),
      awe_wonder: roundTo(awe_wonder),
      curiosity_pull: roundTo(curiosity_pull),
      dread_suspense: roundTo(dread_suspense),
      warm_relief: roundTo(warm_relief),
      unfair_betrayal: roundTo(unfair_betrayal),
      panic_overwhelm: roundTo(panic_overwhelm),
      burnout_exhaustion: roundTo(burnout_exhaustion),
      hollow_deja_vu: roundTo(hollow_deja_vu),
      dead_boredom: roundTo(dead_boredom),
      visceral_crunch: roundTo(visceral_crunch),
      aesthetic_immersion: roundTo(aesthetic_immersion),
      sensory_friction: roundTo(sensory_friction),
    };

    const sortedEm = (Object.entries(emotions) as Array<[EmotionKey, number]>).sort(
      (a, b) => b[1] - a[1]
    );
    const [dominant_emotion, dominant_intensity] = sortedEm[0];
    const [secondary_emotion, secondary_intensity] = sortedEm[1];

    // Autonomic Interoception
    const targetHr = clamp(
      64.0 +
        76.0 * arousal +
        18.0 * clutch +
        16.0 * unfair_betrayal +
        12.0 * Math.max(0.0, -somaticAnticipation) -
        10.0 * warm_relief,
      60.0,
      174.0
    );
    soma.hr_bpm = soma.hr_bpm + (targetHr - soma.hr_bpm) * (dt / 1.5);

    const targetHrv = clamp(
      76.0 -
        42.0 * A_tonic -
        26.0 * E -
        24.0 * unfair_betrayal -
        20.0 * C +
        26.0 * warm_relief +
        18.0 * triumph_catharsis,
      14.0,
      96.0
    );
    soma.hrv_ms = soma.hrv_ms + (targetHrv - soma.hrv_ms) * (dt / 1.8);

    const breathRate = roundTo(
      clamp(12.0 + 16.0 * arousal + 6.0 * C + 4.0 * E - 3.0 * warm_relief, 10.0, 36.0),
      1
    );
    const muscleTension = clamp(
      0.42 * A +
        0.34 * V +
        0.28 * clutch +
        0.42 * unfair_betrayal +
        0.24 * E +
        0.24 * Math.max(0.0, -somaticAnticipation) -
        0.28 * warm_relief,
      0.0,
      1.0
    );
    const gutDrop = clamp(
      0.6 * Math.tanh(feVelocity) +
        0.52 * triumph_catharsis -
        0.85 * unfair_betrayal -
        0.32 * soma.fair_setback_pulse +
        0.32 * somaticAnticipation,
      -1.0,
      1.0
    );
    const cognitiveTunneling = clamp(
      0.52 * clamp((A_tonic - 0.44) / 0.52, 0.0, 1.0) +
        0.44 * C +
        0.38 * unfair_betrayal +
        0.28 * E,
      0.0,
      1.0
    );

    // Cognitive-Affective Behavioral Modulators
    let quitDrive =
      0.82 * unfair_betrayal +
      0.56 * panic_overwhelm +
      0.46 * burnout_exhaustion +
      0.26 * dead_boredom +
      0.22 * hollow_deja_vu;
    let quitRelief =
      0.45 * flow_locked_in +
      0.72 * triumph_catharsis +
      0.38 * clutch_electric +
      0.35 * awe_wonder +
      0.24 * warm_relief;
    if (soma.sensory_seen) {
      quitDrive += 0.48 * sensory_friction;
      quitRelief += 0.26 * visceral_crunch + 0.18 * aesthetic_immersion;
    }

    soma.quit_urge = clamp(
      soma.quit_urge +
        (quitDrive * (1.0 - soma.quit_urge) * 0.48 -
          quitRelief * soma.quit_urge * 0.72 -
          0.03 * soma.quit_urge) *
          dt,
      0.0,
      1.0
    );

    let attentionAperture = clamp(
      0.84 -
        0.54 * cognitiveTunneling -
        0.24 * panic_overwhelm +
        0.16 * awe_wonder +
        0.12 * warm_relief,
      0.15,
      1.0
    );
    if (soma.sensory_seen) {
      attentionAperture = clamp(attentionAperture - 0.34 * sensory_friction, 0.15, 1.0);
    }

    const riskAppetite = clamp(
      0.46 +
        0.32 * flow_locked_in +
        0.24 * clutch_electric +
        0.2 * triumph_catharsis -
        0.3 * dread_suspense -
        0.36 * panic_overwhelm +
        0.18 * unfair_betrayal,
      0.05,
      1.0
    );
    const explorationDrive = clamp(
      0.24 +
        0.54 * curiosity_pull +
        0.46 * awe_wonder +
        0.18 * warm_relief -
        0.44 * hollow_deja_vu -
        0.38 * burnout_exhaustion -
        0.34 * panic_overwhelm,
      0.02,
      1.0
    );
    const baseJitter =
      12.0 +
      38.0 * burnout_exhaustion +
      36.0 * panic_overwhelm +
      24.0 * unfair_betrayal -
      6.0 * flow_locked_in;
    const reactionJitterMs = soma.sensory_seen
      ? roundTo(clamp(baseJitter + 42.0 * motorMud + 24.0 * visualCrowding, 6.0, 140.0), 1)
      : roundTo(clamp(baseJitter, 6.0, 98.0), 1);

    const avSyncBinding = soma.event_sensory_seen
      ? Math.exp(-((soma.last_av_sync_ms / 88.0) ** 2))
      : 1.0;
    const sensoryPleasureMultiplier = soma.sensory_seen
      ? clamp(
          1.0 + 0.18 * visceral_crunch + 0.14 * aesthetic_immersion - 0.34 * sensory_friction,
          0.55,
          1.35
        )
      : 1.0;

    return {
      t: roundTo(t, 2),
      zone,
      F,
      pad: {
        pleasure: roundTo(pleasure),
        arousal: roundTo(arousal),
        dominance: roundTo(dominance),
      },
      active_inference: {
        free_energy: roundTo(soma.fe),
        error_reduction_velocity: roundTo(feVelocity),
      },
      somatic: {
        hr_bpm: roundTo(soma.hr_bpm, 1),
        hrv_ms: roundTo(soma.hrv_ms, 1),
        breath_rate_rpm: breathRate,
        muscle_tension: roundTo(muscleTension),
        gut_drop: roundTo(gutDrop),
        cognitive_tunneling: roundTo(cognitiveTunneling),
        somatic_anticipation: roundTo(somaticAnticipation),
        somatic_flash: somaticFlash,
      },
      sensory: {
        sensory_active: soma.sensory_seen,
        kinesthetic_fluency: roundTo(soma.sensory_seen ? kinestheticFluency : 1.0),
        impact_juice: roundTo(soma.sensory_seen ? clamp(soma.impact_juice_pulse, 0.0, 1.0) : 0.0),
        audiovisual_cohesion: roundTo(soma.sample_sensory_seen ? audiovisualCohesion : 0.0),
        visual_crowding: roundTo(soma.sensory_seen ? visualCrowding : 0.0),
        av_sync_binding: roundTo(avSyncBinding),
        music_resonance: roundTo(soma.sample_sensory_seen ? musicSync : 0.0),
        sensory_pleasure_multiplier: roundTo(sensoryPleasureMultiplier),
        fps: roundTo(fps, 1),
        input_latency_ms: roundTo(latency, 1),
        vfx_clutter: roundTo(vfxClutter),
        visual_clarity: roundTo(visClarity),
      },
      emotions,
      dominant_emotion,
      dominant_intensity: roundTo(dominant_intensity),
      secondary_emotion,
      secondary_intensity: roundTo(secondary_intensity),
      cognitive_modulators: {
        attention_aperture: roundTo(attentionAperture),
        impatience_quit_urge: roundTo(soma.quit_urge),
        risk_appetite: roundTo(riskAppetite),
        exploration_drive: roundTo(explorationDrive),
        reaction_jitter_ms: reactionJitterMs,
      },
      active_mechanic: activeMech,
      active_event_type: activeEventType,
    };
  }

  synthesizeFirstPersonBeat(pt: AffectPoint): string {
    const dom = pt.dominant_emotion;
    const sec = pt.secondary_emotion;
    const som = pt.somatic;
    const sen = pt.sensory;
    const cog = pt.cognitive_modulators;
    const hr = Math.round(som.hr_bpm);
    const hrv = Math.round(som.hrv_ms);
    const quitPct = Math.round(cog.impatience_quit_urge * 100);
    const mechCtx = pt.active_mechanic ? ` on '${pt.active_mechanic}'` : '';
    const flashCtx = som.somatic_flash ? ` ${som.somatic_flash}.` : '';

    let body: string;
    if (dom === 'unfair_betrayal') {
      body = `My chest tightens (HR ${hr} bpm, HRV ${hrv} ms) and my stomach drops (${som.gut_drop >= 0 ? '+' : ''}${som.gut_drop.toFixed(2)}). I feel blindsided${mechCtx} in ${pt.zone} — zero fair agency to prevent it. Tilt is taking over (quit urge ${quitPct}%).`;
    } else if (dom === 'panic_overwhelm') {
      body = `Pulse hammering (${hr} bpm), vision tunneling (${Math.round(som.cognitive_tunneling * 100)}%). Too much chaotic noise${mechCtx} in ${pt.zone} — I can't read the pattern or regain control (quit urge ${quitPct}%).`;
    } else if (dom === 'burnout_exhaustion') {
      body = `My hands feel heavy and jittery (${cog.reaction_jitter_ms} ms jitter, HRV drained to ${hrv} ms). Non-stop pressure in ${pt.zone} with no exhale has numbed my senses — I need a breather valley.`;
    } else if (dom === 'hollow_deja_vu') {
      body = `My brain just went on autopilot${mechCtx} in ${pt.zone}. Even if the label changed, my body recognizes the exact same rhythm (exploration drive down to ${Math.round(cog.exploration_drive * 100)}%).`;
    } else if (dom === 'dead_boredom') {
      body = `Pulse flat at ${hr} bpm in ${pt.zone}. Nothing is asking anything of me — attention is drifting away from the screen.`;
    } else if (dom === 'visceral_crunch') {
      body = `Every strike lands with unmistakable physical weight${mechCtx} in ${pt.zone}! Hitstop, transient punch, and camera kick fuse into crisp visceral crunch (impact juice ${Math.round(sen.impact_juice * 100)}%, fluency ${Math.round(sen.kinesthetic_fluency * 100)}%).`;
    } else if (dom === 'aesthetic_immersion') {
      body = `The world feels effortless to read and alive in ${pt.zone} — art cohesion, animation flow, and music energy lock right into my pulse (${hr} bpm, visual clarity ${Math.round(sen.visual_clarity * 100)}%).`;
    } else if (dom === 'sensory_friction') {
      body = `Sensory drag is breaking immersion${mechCtx} in ${pt.zone} (${Math.round(sen.fps)} fps, ${Math.round(sen.input_latency_ms)} ms latency, crowding ${Math.round(sen.visual_crowding * 100)}%). Controls or visual soup are fighting my eyes and hands (quit urge ${quitPct}%).`;
    } else if (dom === 'clutch_electric') {
      body = `Heart pounding in my throat (${hr} bpm) yet hands are steady — pure electric edge${mechCtx} in ${pt.zone}! Hope and danger are razor-balanced; every millisecond matters.`;
    } else if (dom === 'triumph_catharsis') {
      const vel = pt.active_inference.error_reduction_velocity;
      body = `Huge rush of relief and triumph${mechCtx} in ${pt.zone}! Tension snaps into exhilaration (error velocity ${vel >= 0 ? '+' : ''}${vel.toFixed(2)}, HRV rebounding to ${hrv} ms).`;
    } else if (dom === 'awe_wonder') {
      body = `Wide-eyed pull${mechCtx} in ${pt.zone} (attention aperture ${Math.round(cog.attention_aperture * 100)}%, exploration ${Math.round(cog.exploration_drive * 100)}%) — genuine discovery that makes me want to see what's next.`;
    } else if (dom === 'dread_suspense') {
      body = `Good, tense dread${mechCtx} in ${pt.zone} (HR ${hr} bpm, muscle tension ${Math.round(som.muscle_tension * 100)}%). It feels dangerous, yet fair — I respect the threat and lean forward cautiously.`;
    } else if (dom === 'warm_relief') {
      body = `Deep exhale in ${pt.zone} (HR settling to ${hr} bpm, HRV recovering to ${hrv} ms). My shoulders drop and I savor the contrast before the next peak.`;
    } else if (dom === 'curiosity_pull') {
      body = `Leaning in${mechCtx} in ${pt.zone} — fresh pattern with clear learnability (exploration drive ${Math.round(cog.exploration_drive * 100)}%).`;
    } else {
      body = `Locked right into the zone${mechCtx} in ${pt.zone} (HR ${hr} bpm, jitter ${cog.reaction_jitter_ms} ms). Challenge and mastery are humming in sync.`;
    }

    return `[t=${pt.t.toFixed(1)}s | ${EMOTION_META[dom].label} (${pt.dominant_intensity.toFixed(2)}) + ${EMOTION_META[sec].label}] ${body}${flashCtx}`;
  }

  analyzeExperience(
    records: TelemetryRecord[],
    primaryPersona: PersonaKey = 'balanced',
    maxBeats = 12
  ): EmbodiedExperienceResult {
    const personaCfg = PERSONAS[primaryPersona] ?? PERSONAS.balanced;
    const simRes = this.sim.simulate(records, personaCfg);
    const timeline = simRes.timeline;

    const samples = records
      .filter((r): r is SampleRecord => r.kind === 'sample')
      .sort((a, b) => a.t - b.t);
    const events = records
      .filter((r): r is EventRecord => r.kind === 'event')
      .sort((a, b) => a.t - b.t);

    let sIdx = 0;
    let evIdx = 0;
    const soma = createInitialSomaState();
    const affectTimeline: AffectPoint[] = [];

    for (const pt of timeline) {
      while (sIdx + 1 < samples.length && samples[sIdx + 1].t <= pt.t) {
        sIdx++;
      }
      const activeSample = samples[sIdx];

      const stepEvents: EventRecord[] = [];
      while (evIdx < events.length && events[evIdx].t <= pt.t + 1e-6) {
        stepEvents.push(events[evIdx]);
        evIdx++;
      }

      affectTimeline.push(this.stepSoma(soma, pt, stepEvents, activeSample));
    }

    const beats = this.extractFeltBeats(affectTimeline, maxBeats);
    const n = Math.max(1, affectTimeline.length);

    const emotionPeaks = {} as Record<EmotionKey, number>;
    const emotionMeans = {} as Record<EmotionKey, number>;
    for (const k of EMOTION_KEYS) {
      let mx = 0;
      let sum = 0;
      for (const p of affectTimeline) {
        const v = p.emotions[k];
        if (v > mx) mx = v;
        sum += v;
      }
      emotionPeaks[k] = roundTo(mx);
      emotionMeans[k] = roundTo(sum / n);
    }

    const richPositive = EMOTION_KEYS.filter(
      (k) => POSITIVE_DRAMATIC_EMOTIONS.has(k) && emotionPeaks[k] >= 0.35
    );

    let peakQuitPt = affectTimeline[0];
    let peakHrPt = affectTimeline[0];
    let minHrvPt = affectTimeline[0];
    for (const p of affectTimeline) {
      if (p.cognitive_modulators.impatience_quit_urge > peakQuitPt.cognitive_modulators.impatience_quit_urge) {
        peakQuitPt = p;
      }
      if (p.somatic.hr_bpm > peakHrPt.somatic.hr_bpm) peakHrPt = p;
      if (p.somatic.hrv_ms < minHrvPt.somatic.hrv_ms) minHrvPt = p;
    }

    const peakQuit = peakQuitPt?.cognitive_modulators.impatience_quit_urge ?? 0;

    // Circuit #8 Session Sensory Craft Summary
    const meanFluency = roundTo(
      affectTimeline.reduce((acc, p) => acc + p.sensory.kinesthetic_fluency, 0) / n
    );
    const peakJuice = roundTo(
      affectTimeline.reduce((mx, p) => Math.max(mx, p.sensory.impact_juice), 0)
    );
    const meanVisClarity = roundTo(
      affectTimeline.reduce((acc, p) => acc + p.sensory.visual_clarity, 0) / n
    );
    const peakVfxClutter = roundTo(
      affectTimeline.reduce((mx, p) => Math.max(mx, p.sensory.vfx_clutter), 0)
    );
    const peakCrowding = roundTo(
      affectTimeline.reduce((mx, p) => Math.max(mx, p.sensory.visual_crowding), 0)
    );
    const meanMusicRes = roundTo(
      affectTimeline.reduce((acc, p) => acc + p.sensory.music_resonance, 0) / n
    );
    const meanSenMult = roundTo(
      affectTimeline.reduce((acc, p) => acc + p.sensory.sensory_pleasure_multiplier, 0) / n
    );
    const remFun = simRes.scores.remembered_fun_peak_end;
    const sensoryAdjustedFun = roundTo(clamp(remFun * meanSenMult, 0.0, 100.0), 1);

    let sensoryVerdict: SensoryVerdict;
    const sensoryRecs: string[] = [];
    if (!soma.sensory_seen) {
      sensoryVerdict = 'NOT_INSTRUMENTED';
      sensoryRecs.push(
        'No sensory craft fields (hitstop_ms, audio_punch, vfx_intensity, fps, visual_clarity, vfx_clutter) were logged. Add optional Circuit #8 fields to feel kinesthetic juice and visual readability.'
      );
    } else {
      if (emotionMeans.sensory_friction >= 0.32 || emotionPeaks.sensory_friction >= 0.62) {
        sensoryVerdict = 'SENSORY_FRICTION';
      } else if (emotionPeaks.visceral_crunch >= 0.48 && meanFluency >= 0.72 && peakCrowding < 0.38) {
        sensoryVerdict = 'AAA_JUICE';
      } else if (emotionMeans.aesthetic_immersion >= 0.45 && meanFluency >= 0.72 && peakCrowding < 0.35) {
        sensoryVerdict = 'CLEAN_CRAFT';
      } else {
        sensoryVerdict = 'FLAT_DRY';
      }

      if (peakCrowding >= 0.38 || peakVfxClutter >= 0.62) {
        sensoryRecs.push(
          'Reduce overlapping VFX/particle clutter and boost figure-ground luminance contrast around the player silhouette (Pelli visual crowding threshold exceeded).'
        );
      }
      if (meanFluency < 0.68) {
        sensoryRecs.push(
          'Tighten frame pacing and input-to-photon latency (<45 ms, stable 60+ fps, low frame jitter) to remove motor sluggishness.'
        );
      }
      if (soma.max_av_sync_ms > 95.0) {
        sensoryRecs.push(
          'Align impact SFX transients within +/-60 ms of visual hit frames to stay inside the Stein-Stanford Temporal Binding Window.'
        );
      }
      if (soma.event_sensory_seen && emotionPeaks.visceral_crunch < 0.3) {
        sensoryRecs.push(
          'Combat/action impacts feel dry — pair crisp transient SFX (audio_punch >= 0.7) with brief hitstop (35-65 ms), micro camera impulse (0.25-0.45), and clean hit-flash VFX.'
        );
      }
      if (soma.sample_sensory_seen && meanMusicRes < 0.52) {
        sensoryRecs.push(
          'Link music stem energy to live gameplay arousal so high-threat peaks swell and safe valleys exhale musically.'
        );
      }
      if (soma.peak_shake_nausea >= 0.3) {
        sensoryRecs.push(
          'Cap camera impulse below 0.75 and hitstop below 120 ms — excessive shake/freeze triggers sensory nausea.'
        );
      }
      if (sensoryRecs.length === 0) {
        sensoryRecs.push(
          'Sensory craft is cohesive: responsive kinesthetic fluency, well-bound A/V impact juice, and clean figure-ground readability.'
        );
      }
    }

    const sensorySummary: SensorySummary = {
      sensory_telemetry_present: soma.sensory_seen,
      sensory_verdict: sensoryVerdict,
      sensory_adjusted_fun: sensoryAdjustedFun,
      mean_kinesthetic_fluency: meanFluency,
      peak_impact_juice: peakJuice,
      mean_visual_clarity: meanVisClarity,
      peak_vfx_clutter: peakVfxClutter,
      peak_visual_crowding: peakCrowding,
      mean_music_resonance: meanMusicRes,
      max_av_sync_ms: roundTo(soma.max_av_sync_ms, 1),
      mean_sensory_multiplier: meanSenMult,
      sensory_recommendations: sensoryRecs,
    };

    const scars: SomaticMarkerItem[] = [
      ...Object.entries(soma.mech_markers)
        .filter(([, v]) => v <= -0.25)
        .map(([k, v]) => ({ target: `mechanic:${k}`, marker: roundTo(v) })),
      ...Object.entries(soma.zone_markers)
        .filter(([, v]) => v <= -0.25)
        .map(([k, v]) => ({ target: `zone:${k}`, marker: roundTo(v) })),
    ].sort((a, b) => a.marker - b.marker);

    const anchors: SomaticMarkerItem[] = [
      ...Object.entries(soma.mech_markers)
        .filter(([, v]) => v >= 0.3)
        .map(([k, v]) => ({ target: `mechanic:${k}`, marker: roundTo(v) })),
      ...Object.entries(soma.zone_markers)
        .filter(([, v]) => v >= 0.3)
        .map(([k, v]) => ({ target: `zone:${k}`, marker: roundTo(v) })),
    ].sort((a, b) => b.marker - a.marker);

    const domOverall = (Object.entries(emotionMeans) as Array<[EmotionKey, number]>).sort(
      (a, b) => b[1] - a[1]
    )[0][0];

    const reviewParts = [
      `Playing as '${personaCfg.name}' (Remembered Fun ${remFun.toFixed(1)}/100, peak pulse ${Math.round(peakHrPt?.somatic.hr_bpm ?? 72)} bpm), the session left me mostly feeling ${EMOTION_META[domOverall].label} across ${richPositive.length} positive/dramatic emotional registers.`,
    ];
    if (peakQuit >= 0.7) {
      reviewParts.push(
        `I genuinely wanted to quit around t=${peakQuitPt.t.toFixed(1)}s (quit urge peaked at ${Math.round(peakQuit * 100)}%).`
      );
    }
    if (scars.length > 0) {
      reviewParts.push(
        `My body still carries negative somatic scars from: ${scars
          .slice(0, 2)
          .map((s) => `${s.target} (${s.marker.toFixed(2)})`)
          .join(', ')}.`
      );
    }
    if (emotionPeaks.hollow_deja_vu >= 0.45) {
      reviewParts.push(
        'Mid-session my brain went numb with deja vu — reskinned patterns stopped feeling new.'
      );
    }
    if (emotionPeaks.burnout_exhaustion >= 0.5) {
      reviewParts.push(
        'Sustained tension without breathing valleys drained my vagal recovery and made my hands jittery.'
      );
    }
    if (emotionPeaks.clutch_electric >= 0.4 || emotionPeaks.triumph_catharsis >= 0.45) {
      reviewParts.push(
        'The highlight was the electric clutch tension breaking into earned triumph — my gut wants more of that arc.'
      );
    }
    if (sensorySummary.sensory_telemetry_present) {
      if (emotionPeaks.sensory_friction >= 0.5) {
        reviewParts.push(
          'Sensory friction (input lag, stutter, A/V desync, or visual VFX soup) actively disrupted my control and readability.'
        );
      } else if (emotionPeaks.visceral_crunch >= 0.48) {
        reviewParts.push(
          'Impacts felt genuinely juicy — synchronized hitstop, punchy transient audio, and clean hit VFX gave actions real physical weight.'
        );
      } else if (sensorySummary.sensory_verdict === 'FLAT_DRY') {
        reviewParts.push(
          'Mechanically functional, yet presentation felt flat and dry — impacts lacked multisensory crunch and juice.'
        );
      }
      if (emotionPeaks.aesthetic_immersion >= 0.5 && emotionPeaks.sensory_friction < 0.45) {
        reviewParts.push(
          'Clean figure-ground clarity, smooth motion, and adaptive music energy pulled me deeper into the world.'
        );
      }
    }
    if (anchors.length > 0) {
      reviewParts.push(
        `Strongest positive emotional anchors: ${anchors
          .slice(0, 2)
          .map((a) => `${a.target} (+${a.marker.toFixed(2)})`)
          .join(', ')}.`
      );
    }

    return {
      persona: personaCfg.name,
      remembered_fun_peak_end: remFun,
      emotional_summary: {
        dominant_emotion_overall: domOverall,
        dominant_emotion_label: EMOTION_META[domOverall].label,
        emotional_palette_count: richPositive.length,
        emotional_palette: richPositive,
        emotion_peaks: emotionPeaks,
        emotion_means: emotionMeans,
        peak_hr_bpm: peakHrPt?.somatic.hr_bpm ?? 72,
        min_hrv_ms: minHrvPt?.somatic.hrv_ms ?? 68,
        peak_quit_urge: peakQuit,
        would_rage_quit: peakQuit >= 0.7,
        quit_risk_timestamp: peakQuit >= 0.35 ? peakQuitPt.t : null,
      },
      sensory_summary: sensorySummary,
      somatic_memory: {
        scars: scars.slice(0, 6),
        anchors: anchors.slice(0, 6),
        zone_markers: Object.fromEntries(
          Object.entries(soma.zone_markers).map(([k, v]) => [k, roundTo(v)])
        ),
        mechanic_markers: Object.fromEntries(
          Object.entries(soma.mech_markers).map(([k, v]) => [k, roundTo(v)])
        ),
      },
      first_person_review: reviewParts.join(' '),
      felt_beats: beats,
      affect_timeline: affectTimeline,
    };
  }

  private extractFeltBeats(timeline: AffectPoint[], maxBeats: number): FeltBeat[] {
    if (timeline.length === 0) return [];
    const candidates: Array<{ score: number; idx: number }> = [];
    let lastDom: EmotionKey | '' = '';

    for (let i = 0; i < timeline.length; i++) {
      const pt = timeline[i];
      let score = 0;
      if (i === 0 || i === timeline.length - 1) score += 1.4;
      if (pt.dominant_emotion !== lastDom) {
        score += 0.75 + pt.dominant_intensity * 0.6;
        lastDom = pt.dominant_emotion;
      }
      if (pt.somatic.somatic_flash) score += 1.5;
      if (pt.active_mechanic) score += 0.45 + Math.abs(pt.somatic.gut_drop) * 0.8;
      if (pt.cognitive_modulators.impatience_quit_urge >= 0.65) score += 0.9;
      if (pt.emotions.triumph_catharsis >= 0.5 || pt.emotions.clutch_electric >= 0.5) score += 0.85;
      if (pt.emotions.unfair_betrayal >= 0.55) score += 1.0;
      if (pt.emotions.visceral_crunch >= 0.5) score += 0.85;
      if (pt.emotions.sensory_friction >= 0.55) score += 1.0;
      if (score > 0.35) candidates.push({ score, idx: i });
    }

    candidates.sort((a, b) => b.score - a.score);
    const picked: number[] = [];
    const span = timeline[timeline.length - 1].t - timeline[0].t;
    const minGap = Math.max(2.5, span / Math.max(4, maxBeats * 1.4));

    for (const c of candidates) {
      const tCand = timeline[c.idx].t;
      if (picked.every((j) => Math.abs(tCand - timeline[j].t) >= minGap)) {
        picked.push(c.idx);
        if (picked.length >= maxBeats) break;
      }
    }

    picked.sort((a, b) => a - b);
    return picked.map((idx) => {
      const pt = timeline[idx];
      return {
        t: pt.t,
        zone: pt.zone,
        dominant_emotion: pt.dominant_emotion,
        dominant_label: EMOTION_META[pt.dominant_emotion].label,
        dominant_intensity: pt.dominant_intensity,
        pad: pt.pad,
        hr_bpm: pt.somatic.hr_bpm,
        hrv_ms: pt.somatic.hrv_ms,
        gut_drop: pt.somatic.gut_drop,
        quit_urge: pt.cognitive_modulators.impatience_quit_urge,
        somatic_flash: pt.somatic.somatic_flash,
        felt_monologue: this.synthesizeFirstPersonBeat(pt),
      };
    });
  }
}

export class EmbodiedPlayerSession {
  readonly sessionId: string;
  readonly persona: PersonaKey;
  readonly records: TelemetryRecord[] = [];
  private readonly somaEngine: SomaEngine;

  constructor(sessionId: string, persona: PersonaKey = 'balanced', dt = 0.2) {
    this.sessionId = sessionId;
    this.persona = persona;
    this.somaEngine = new SomaEngine(dt);
  }

  step(record: TelemetryRecord) {
    this.records.push({ ...record });
    const recs: TelemetryRecord[] = this.records.some((r) => r.kind === 'sample')
      ? this.records
      : [
          {
            kind: 'sample',
            t: record.t,
            zone: record.zone,
            tempo: 0.35,
            threat: 0.2,
            input_rate: 0.4,
          },
          ...this.records,
        ];
    const exp = this.somaEngine.analyzeExperience(recs, this.persona, 6);
    const latest = exp.affect_timeline[exp.affect_timeline.length - 1];
    return {
      session_id: this.sessionId,
      persona: this.persona,
      records_so_far: this.records.length,
      current_felt_state: latest,
      felt_monologue: this.somaEngine.synthesizeFirstPersonBeat(latest),
      sensory_summary: exp.sensory_summary,
      somatic_memory: exp.somatic_memory,
      remembered_fun_so_far: exp.remembered_fun_peak_end,
    };
  }
}
