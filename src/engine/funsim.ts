import type {
  BuildComparison,
  CausalAttribution,
  DiagnosticWindow,
  EngineWeights,
  EventRecord,
  MemorableMoment,
  PacingAudit,
  ParetoVerdict,
  PersonaConfig,
  PersonaKey,
  RegimeSegment,
  RegimeType,
  RhythmVerdict,
  SampleRecord,
  SessionAnalysis,
  SimState,
  SimulationResult,
  TelemetryIntegrity,
  TelemetryRecord,
  TimelinePoint,
  WhatIfModification,
} from './types';

export const PERSONAS: Record<PersonaKey, PersonaConfig> = {
  novice: {
    name: 'novice',
    c1: 0.2,
    k1: 8.5,
    c2: 0.72,
    k2: 14.0,
    rho: 1.45,
    frust_mult: 1.35,
    hab_mult: 0.65,
    fatigue_thresh: 0.68,
    rest_thresh: 0.44,
  },
  balanced: {
    name: 'balanced',
    c1: 0.28,
    k1: 8.5,
    c2: 0.88,
    k2: 14.0,
    rho: 1.45,
    frust_mult: 1.0,
    hab_mult: 1.0,
    fatigue_thresh: 0.78,
    rest_thresh: 0.42,
  },
  hardcore: {
    name: 'hardcore',
    c1: 0.42,
    k1: 8.5,
    c2: 0.98,
    k2: 14.0,
    rho: 1.45,
    frust_mult: 0.65,
    hab_mult: 1.55,
    fatigue_thresh: 0.86,
    rest_thresh: 0.4,
  },
  explorer: {
    name: 'explorer',
    c1: 0.25,
    k1: 8.5,
    c2: 0.84,
    k2: 14.0,
    rho: 1.45,
    frust_mult: 0.9,
    hab_mult: 1.7,
    fatigue_thresh: 0.76,
    rest_thresh: 0.42,
  },
};

export const PERSONA_ORDER: PersonaKey[] = ['novice', 'balanced', 'hardcore', 'explorer'];

export const DEFAULT_WEIGHTS: EngineWeights = {
  w_flow: 0.58,
  w_nov: 0.28,
  w_phasic: 0.16,
  w_clutch: 0.3,
  w_relief: 0.24,
  w_frust: 0.72,
  w_overload: 1.05,
  w_dead: 0.65,
  fun_bias: 47.0,
  fun_scale: 62.0,
};

function roundTo(n: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round((n + Number.EPSILON) * factor) / factor;
}

export function sigmoid(x: number): number {
  const clamped = Math.max(-30.0, Math.min(30.0, x));
  return 1.0 / (1.0 + Math.exp(-clamped));
}

export function wundtCurve(x: number, p: PersonaConfig): number {
  const approach = sigmoid(p.k1 * (x - p.c1));
  const aversion = sigmoid(p.k2 * (x - p.c2));
  return approach - p.rho * aversion;
}

/** Deterministic Mulberry32 PRNG for 100% reproducible FlyBloom sparse projections. */
class SeededRNG {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  sampleIndices(n: number, k: number): number[] {
    const pool = Array.from({ length: n }, (_, i) => i);
    const out: number[] = [];
    for (let i = 0; i < k; i++) {
      const idx = Math.floor(this.next() * pool.length);
      out.push(pool[idx]);
      pool.splice(idx, 1);
    }
    return out;
  }
  choice<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  uniform(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
}

export class FlyBloomNovelty {
  readonly n_kc: number;
  readonly k_active: number;
  readonly depress_factor: number;
  readonly recovery_rate: number;
  weights: number[];
  private connections: Array<{ pairs: Array<[number, number]>; bias: number }>;

  constructor(
    n_features = 6,
    n_kc = 128,
    fan_in = 3,
    k_active = 8,
    depress_factor = 0.6,
    recovery_rate = 0.012,
    seed = 42
  ) {
    this.n_kc = n_kc;
    this.k_active = k_active;
    this.depress_factor = depress_factor;
    this.recovery_rate = recovery_rate;
    this.weights = new Array<number>(n_kc).fill(1.0);

    const rng = new SeededRNG(seed);
    this.connections = [];
    for (let i = 0; i < n_kc; i++) {
      const idxs = rng.sampleIndices(n_features + 1, fan_in);
      const pairs: Array<[number, number]> = idxs.map((idx) => [idx, rng.choice([-1.0, 1.0])]);
      const bias = rng.uniform(-0.06, 0.06);
      this.connections.push({ pairs, bias });
    }
  }

  recover(dt: number): void {
    const step = this.recovery_rate * dt;
    for (let i = 0; i < this.n_kc; i++) {
      if (this.weights[i] < 1.0) {
        this.weights[i] = Math.min(1.0, this.weights[i] + step * (1.0 - this.weights[i]));
      }
    }
  }

  observe(features: number[]): number {
    const centered = features.map((f) => f - 0.5);
    const mean = features.reduce((acc, v) => acc + v, 0) / features.length;
    centered.push(mean - 0.5);

    const activations: Array<[number, number]> = [];
    for (let kcIdx = 0; kcIdx < this.connections.length; kcIdx++) {
      const { pairs, bias } = this.connections[kcIdx];
      let val = bias;
      for (const [fIdx, sign] of pairs) {
        val += sign * centered[fIdx];
      }
      activations.push([val, kcIdx]);
    }

    activations.sort((a, b) => b[0] - a[0]);
    const activeKcs = activations.slice(0, this.k_active).map((x) => x[1]);

    let sumW = 0;
    for (const i of activeKcs) {
      sumW += this.weights[i];
    }
    const novelty = sumW / this.k_active;

    for (const i of activeKcs) {
      this.weights[i] *= this.depress_factor;
    }
    return Math.max(0.0, Math.min(1.0, novelty));
  }
}

export class OnlineMarkovNovelty {
  private counts = new Map<string, Map<string, number>>();
  private vocab = new Set<string>();
  private history: string[] = [];
  private forget_rate: number;
  private alpha: number;

  constructor(forget_rate = 0.008, alpha_smooth = 0.25) {
    this.forget_rate = forget_rate;
    this.alpha = alpha_smooth;
  }

  decay(dt: number): void {
    const factor = Math.exp(-this.forget_rate * dt);
    for (const [ctx, tokMap] of this.counts.entries()) {
      for (const [tok, val] of tokMap.entries()) {
        const nextVal = val * factor;
        if (nextVal < 1e-4) {
          tokMap.delete(tok);
        } else {
          tokMap.set(tok, nextVal);
        }
      }
      if (tokMap.size === 0) {
        this.counts.delete(ctx);
      }
    }
  }

  observe(token: string): [number, number] {
    this.vocab.add(token);
    const ctx = this.history.length > 0 ? this.history.join('|') : '__START__';
    const vSize = Math.max(4, this.vocab.size);

    let tokMap = this.counts.get(ctx);
    if (!tokMap) {
      tokMap = new Map<string, number>();
      this.counts.set(ctx, tokMap);
    }

    const surprisal = (): number => {
      let total = 0;
      for (const v of tokMap!.values()) total += v;
      const p = ((tokMap!.get(token) ?? 0) + this.alpha) / (total + vSize * this.alpha);
      return -Math.log2(Math.max(p, 1e-6));
    };

    const iPre = surprisal();
    tokMap.set(token, (tokMap.get(token) ?? 0) + 1.0);
    const iPost = surprisal();

    this.history.push(token);
    if (this.history.length > 2) this.history.shift();

    const iMax = Math.log2(vSize + 4.0);
    const normSurprisal = Math.min(1.0, iPre / Math.max(iMax, 1.0));
    const compGain = Math.min(1.0, Math.max(0.0, iPre - iPost) / 1.5);
    return [normSurprisal, compGain];
  }
}

export function createInitialState(overrides?: Partial<SimState>): SimState {
  return {
    A: 0.25,
    A_tonic: 0.25,
    I_adapt: 0.35,
    G: 0.1,
    V: 0.05,
    N: 0.55,
    E: 0.0,
    S: 0.0,
    C: 0.0,
    R_hat: 0.0,
    ...overrides,
  };
}

export class FunSimulator {
  readonly dt: number;
  readonly w: EngineWeights;

  constructor(dt = 0.2, weights?: Partial<EngineWeights>) {
    this.dt = dt;
    this.w = { ...DEFAULT_WEIGHTS, ...weights };
  }

  auditTelemetryIntegrity(records: TelemetryRecord[]): TelemetryIntegrity {
    const warnings: string[] = [];
    let confidence = 1.0;

    const samples = records
      .filter((r): r is SampleRecord => r.kind === 'sample')
      .sort((a, b) => a.t - b.t);
    const events = records
      .filter((r): r is EventRecord => r.kind === 'event')
      .sort((a, b) => a.t - b.t);

    if (samples.length < 5) {
      warnings.push('SAMPLE_STARVATION: Fewer than 5 continuous samples; arousal estimation is rough.');
      confidence -= 0.35;
    } else {
      let maxGap = 0;
      for (let i = 1; i < samples.length; i++) {
        maxGap = Math.max(maxGap, samples[i].t - samples[i - 1].t);
      }
      if (maxGap > 2.5) {
        warnings.push(`SAMPLE_GAP: Max gap between samples is ${maxGap.toFixed(1)}s (>2.5s).`);
        confidence -= 0.15;
      }
    }

    const closeCalls = events.filter((e) => e.type === 'close_call').map((e) => e.t);
    if (closeCalls.length >= 8) {
      const intervals: number[] = [];
      for (let i = 1; i < closeCalls.length; i++) {
        intervals.push(closeCalls[i] - closeCalls[i - 1]);
      }
      const meanIv = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      if (meanIv > 0) {
        const variance = intervals.reduce((a, x) => a + (x - meanIv) ** 2, 0) / intervals.length;
        const cv = Math.sqrt(variance) / meanIv;
        if (cv < 0.08) {
          warnings.push(
            `SYNTHETIC_PULSE_FARMING: close_call intervals are suspiciously metronomic (CV=${cv.toFixed(3)}).`
          );
          confidence -= 0.3;
        }
      }
    }

    if (samples.length > 0 && events.length > 0) {
      const wins = events.filter((e) => Number(e.outcome ?? 0) > 0.4);
      let zeroInputWins = 0;
      for (const wEv of wins) {
        let nearest = samples[0];
        let bestDist = Math.abs(samples[0].t - wEv.t);
        for (const s of samples) {
          const d = Math.abs(s.t - wEv.t);
          if (d < bestDist) {
            bestDist = d;
            nearest = s;
          }
        }
        if (Number(nearest.input_rate ?? 0.5) < 0.03) {
          zeroInputWins += 1;
        }
      }
      if (wins.length >= 5 && zeroInputWins / wins.length > 0.6) {
        warnings.push('ACTION_OUTCOME_DECOUPLING: Majority of positive outcomes occur with ~0 player input.');
        confidence -= 0.25;
      }
    }

    confidence = Math.max(0.1, roundTo(confidence, 2));
    const status =
      warnings.length === 0 ? 'VALID' : confidence < 0.7 ? 'SUSPECT' : 'VALID_WITH_WARNINGS';
    return { status, confidence, warnings };
  }

  simulate(
    records: TelemetryRecord[],
    persona: PersonaConfig,
    options?: {
      excludePair?: [string, string] | null;
      initialState?: SimState | null;
      tStart?: number | null;
      tEnd?: number | null;
    }
  ): SimulationResult {
    if (!records || records.length === 0) {
      throw new Error('Telemetry records cannot be empty.');
    }

    const sorted = [...records].sort((a, b) => a.t - b.t);
    const startTime = options?.tStart ?? sorted[0].t;
    const endTime = options?.tEnd ?? sorted[sorted.length - 1].t;
    const excludePair = options?.excludePair ?? null;

    const st: SimState = options?.initialState
      ? { ...options.initialState }
      : createInitialState();
    const markov = new OnlineMarkovNovelty();
    const flyBloom = new FlyBloomNovelty();

    const nSteps = Math.max(1, Math.ceil((endTime - startTime) / this.dt) + 1);
    let idx = 0;
    while (idx < sorted.length && sorted[idx].t < startTime) {
      idx += 1;
    }

    let lastSample: SampleRecord = {
      kind: 'sample',
      t: startTime,
      zone: 'unknown',
      tempo: 0.2,
      threat: 0.1,
      input_rate: 0.2,
    };

    const aWindowMax = Math.max(1, Math.floor(15.0 / this.dt));
    const aPeakMax = Math.max(1, Math.floor(10.0 / this.dt));
    const aWindow: number[] = [];
    const aPeakWindow: number[] = [];
    const timeline: TimelinePoint[] = [];
    let unfairStreak = 0.0;
    let catharsisPulse = 0.0;
    const recentAgencies: number[] = [];

    for (let step = 0; step < nSteps; step++) {
      const t = startTime + step * this.dt;
      const stepEvents: EventRecord[] = [];

      while (idx < sorted.length && sorted[idx].t <= t + 1e-9) {
        const rec = sorted[idx];
        idx += 1;
        if (rec.kind === 'sample') {
          lastSample = rec;
        } else if (rec.kind === 'event') {
          if (excludePair && rec.type === excludePair[0] && rec.mechanic === excludePair[1]) {
            continue;
          }
          stepEvents.push(rec);
        }
      }

      const tempo = Number(lastSample.tempo ?? 0.2);
      const threat = Number(lastSample.threat ?? 0.1);
      const inRate = Number(lastSample.input_rate ?? 0.2);

      // 1) Weber-Fechner Sensory Contrast Adaptation + LC-NE Arousal ODE
      const rawDrive = 0.6 * tempo + 0.8 * threat + 0.22 * inRate;
      const contrastBoost = Math.max(0.0, rawDrive - st.I_adapt);
      const effDrive = 0.8 * rawDrive + 0.48 * contrastBoost;
      st.I_adapt += ((rawDrive - st.I_adapt) / 18.0) * this.dt;

      let iDrive = Math.pow(Math.max(0.0, effDrive), 1.32);
      for (const ev of stepEvents) {
        iDrive += 0.82 * Number(ev.intensity ?? 0.5);
      }

      const prevA = st.A;
      const dA = (1.85 * iDrive * (1.0 - st.A) - 0.64 * st.A) * this.dt;
      st.A = Math.max(0.0, Math.min(1.0, st.A + dA));
      const aRate = (st.A - prevA) / this.dt;

      // Locus Coeruleus Tonic vs. Phasic decomposition
      st.A_tonic += ((st.A - st.A_tonic) / 10.0) * this.dt;
      const aPhasic = Math.max(0.0, st.A - st.A_tonic);

      aWindow.push(st.A);
      if (aWindow.length > aWindowMax) aWindow.shift();
      aPeakWindow.push(st.A);
      if (aPeakWindow.length > aPeakMax) aPeakWindow.shift();

      // 2) Basal Ganglia Go (D1) / No-Go (D2) + Hybrid FlyBloom & Markov Novelty
      markov.decay(this.dt);
      flyBloom.recover(this.dt);
      let chaosPulse = 0.0;
      let lowSurprisalHits = 0;
      let rSignal = 0.0;
      let stepRpeMag = 0.0;
      const prevN = st.N;

      for (const ev of stepEvents) {
        const r = Number(ev.outcome ?? 0.0);
        const inten = Number(ev.intensity ?? 0.5);
        const diff = Number(ev.difficulty ?? st.A);
        const agency = Number(ev.agency_coherence ?? 0.85);
        if (r < 0) {
          recentAgencies.push(agency);
          if (recentAgencies.length > 4) recentAgencies.shift();
        }
        rSignal += r;

        if (r > 0) {
          const stakes = 0.25 + 0.75 * Math.max(st.A, diff);
          const breakthrough = 1.0 + 1.25 * st.S;
          const posRpe = Math.max(0.0, r * stakes * breakthrough - 0.35 * Math.max(0.0, st.R_hat));
          st.G = Math.min(1.0, st.G + 0.62 * posRpe * (1.0 - st.G));
          stepRpeMag += posRpe;
          if (r >= 0.45 && st.S > 0.15) {
            catharsisPulse = Math.min(1.0, catharsisPulse + 0.85 * st.S);
            st.E *= 0.55;
            st.S = 0.0;
            st.V *= 0.42;
          } else {
            st.V *= 0.88;
          }
          unfairStreak = Math.max(0.0, unfairStreak - 0.6);
        } else if (r < 0) {
          const unfairMult = 0.78 + 1.45 * (1.0 - agency);
          const negRpe = Math.abs(r) * unfairMult + 0.25 * Math.max(0.0, st.R_hat);
          st.V = Math.min(1.0, st.V + 0.62 * negRpe * (1.0 - st.V));
          stepRpeMag += negRpe;
          if (agency >= 0.65) {
            st.S = Math.min(1.0, st.S + 0.34 * Math.abs(r));
            st.G *= 0.9;
          } else {
            st.G *= 0.5;
            unfairStreak = Math.min(3.0, unfairStreak + 1.15 * (1.0 - agency));
          }
        }

        const feelVec = [
          Math.max(0.0, Math.min(1.0, tempo)),
          Math.max(0.0, Math.min(1.0, threat)),
          Math.max(0.0, Math.min(1.0, inten)),
          Math.max(0.0, Math.min(1.0, diff)),
          Math.max(0.0, Math.min(1.0, 0.5 * (r + 1.0))),
          Math.max(0.0, Math.min(1.0, inRate)),
        ];
        const flyNov = flyBloom.observe(feelVec);

        const ibin = Math.min(2, Math.floor(inten * 3));
        const token = `${ev.type}:${ev.mechanic}:${ibin}`;
        const [seqSurp, compGain] = markov.observe(token);

        const effectiveSurp = flyNov * (0.45 + 0.55 * seqSurp);
        const curM = st.G - st.V;
        const learnGate = sigmoid(6.0 * (curM + 0.28));

        if (effectiveSurp < 0.26) {
          lowSurprisalHits += 1;
        } else {
          const noveltyPush = learnGate * (0.62 * effectiveSurp + 0.38 * compGain);
          st.N = Math.min(1.0, st.N + 0.58 * noveltyPush * (1.0 - st.N));
          chaosPulse += effectiveSurp * (1.0 - learnGate);
        }
      }

      // Biological asymmetric decay: Go (D1) decays ~2.5x faster than No-Go (D2)
      st.G = Math.max(0.0, st.G - 0.15 * st.G * this.dt);
      st.V = Math.max(0.0, st.V - 0.06 * st.V * this.dt);
      st.S = Math.max(0.0, st.S - 0.025 * st.S * this.dt);
      catharsisPulse = Math.max(0.0, catharsisPulse - 0.14 * catharsisPulse * this.dt);
      st.C = Math.max(0.0, Math.min(1.0, st.C + 0.62 * chaosPulse * (1.0 - st.C) - 0.2 * st.C * this.dt));
      st.R_hat += ((rSignal - st.R_hat) / 14.0) * this.dt;

      const M_net = st.G - st.V;
      const clutchTension = Math.min(st.G, st.V);

      let stdA = 0.0;
      if (aWindow.length > 5) {
        const meanA = aWindow.reduce((a, b) => a + b, 0) / aWindow.length;
        const varA = aWindow.reduce((a, x) => a + (x - meanA) ** 2, 0) / aWindow.length;
        stdA = Math.sqrt(varA);
      }

      const habRate = (0.048 + 0.11 * lowSurprisalHits) * persona.hab_mult;
      st.N = Math.max(0.0, Math.min(1.0, st.N + (0.24 * stdA - habRate * st.N) * this.dt));
      const nJump = Math.max(0.0, st.N - prevN);

      // 3) Cognitive Fatigue ODE
      const tonicStress = Math.max(0.0, st.A_tonic - persona.fatigue_thresh);
      const dEUp =
        0.34 * Math.pow(Math.max(0.0, st.A - persona.fatigue_thresh), 1.1) +
        0.28 * tonicStress +
        0.32 * chaosPulse;
      const dEDown = 0.68 * Math.max(0.0, persona.rest_thresh - st.A);
      st.E = Math.max(0.0, Math.min(1.0, st.E + (dEUp - dEDown) * this.dt));

      // 4) Dual-Sigmoid Wundt + LC Phasic + Clutch Tension -> Instantaneous Fun F(t)
      const aEff = st.A + 0.42 * st.E;
      const wVal = wundtCurve(aEff, persona);
      const aPeakRecent = aPeakWindow.length > 0 ? Math.max(...aPeakWindow) : st.A;
      const agencyMem =
        recentAgencies.length > 0
          ? recentAgencies.reduce((a, b) => a + b, 0) / recentAgencies.length
          : 1.0;

      const hFlow = this.w.w_flow * Math.max(0.0, wVal) * (0.35 + 0.65 * Math.max(0.0, M_net));
      const hNov = this.w.w_nov * st.N * (0.35 + 0.65 * st.A);
      const hPhasic =
        0.24 <= st.A_tonic && st.A_tonic <= persona.fatigue_thresh && M_net > -0.15
          ? this.w.w_phasic * Math.min(1.0, aPhasic * 3.0)
          : 0.0;
      const hClutch = this.w.w_clutch * clutchTension * Math.max(0.0, wVal);
      const hRelief =
        (aPeakRecent > 0.62 && M_net > 0.05 ? this.w.w_relief * Math.max(0.0, -aRate) : 0.0) +
        this.w.w_relief * 1.35 * catharsisPulse;

      const fairBuffer = agencyMem >= 0.7 && st.S > 0.08 ? 0.62 : 1.0;
      const pFrust =
        this.w.w_frust *
          persona.frust_mult *
          fairBuffer *
          Math.pow(Math.max(0.0, -M_net), 1.5) *
          (1.0 + 0.42 * unfairStreak) +
        this.w.w_overload * Math.max(0.0, -wVal) +
        0.45 * st.C;
      const pDead =
        this.w.w_dead * (Math.max(0.0, persona.c1 - st.A) / Math.max(0.2, persona.c1)) * (1.0 - st.N);

      const funScore = Math.max(
        0.0,
        Math.min(
          100.0,
          this.w.fun_bias + this.w.fun_scale * (hFlow + hNov + hPhasic + hClutch + hRelief - pFrust - pDead)
        )
      );

      // 5) Hippocampal Memory Salience Tagging
      const salience =
        0.15 +
        0.45 * Math.min(1.0, aPhasic * 2.5) +
        0.5 * Math.min(1.0, stepRpeMag) +
        0.35 * Math.min(1.0, nJump * 3.0) +
        0.3 * catharsisPulse;

      const point: TimelinePoint = {
        t: roundTo(t, 2),
        zone: lastSample.zone ?? 'unknown',
        A: roundTo(st.A, 3),
        A_tonic: roundTo(st.A_tonic, 3),
        A_phasic: roundTo(aPhasic, 3),
        I_adapt: roundTo(st.I_adapt, 3),
        G: roundTo(st.G, 3),
        V: roundTo(st.V, 3),
        M: roundTo(M_net, 3),
        clutch: roundTo(clutchTension, 3),
        N: roundTo(st.N, 3),
        E: roundTo(st.E, 3),
        S: roundTo(st.S, 3),
        C: roundTo(st.C, 3),
        R_hat: roundTo(st.R_hat, 3),
        salience: roundTo(salience, 3),
        F: roundTo(funScore, 2),
        agency_mem: roundTo(agencyMem, 2),
        a_rate: roundTo(aRate, 3),
        regime: 'TRANSITION_ENGAGED',
      };
      point.regime = this.classifyStep(point, persona);
      timeline.push(point);
    }

    return this.summarizeSession(timeline, persona, [...flyBloom.weights]);
  }

  private classifyStep(pt: TimelinePoint, p: PersonaConfig): RegimeType {
    const { A, M, N, E, C } = pt;
    if (C > 0.32 && M < -0.2) return 'CHAOTIC_OVERLOAD';
    if (E > 0.46 && A > p.fatigue_thresh) return 'SENSORY_BURNOUT';
    if (M < -0.3) return pt.agency_mem < 0.62 ? 'UNFAIR_FRUSTRATION' : 'GOOD_STRUGGLE';
    if (pt.clutch >= 0.32 && A >= 0.55 && E < 0.5) return 'CLUTCH_TENSION';
    if (A < Math.min(0.24, p.c1) && N < 0.35) return 'DEAD_BOREDOM';
    if (N < 0.24 && A < 0.55 && M > 0.02) return 'AUTOPILOT_GRIND';
    if (pt.a_rate < -0.18 && M > 0.22 && pt.F > 70) return 'BREAKTHROUGH_RELIEF';
    if (0.48 <= A && A <= p.c2 && M >= 0.18 && N >= 0.26) return 'FLOW_PEAK';
    return 'TRANSITION_ENGAGED';
  }

  private extractMemorableMoments(timeline: TimelinePoint[], topK = 3): MemorableMoment[] {
    const ranked = [...timeline].sort((a, b) => b.salience - a.salience);
    const chosen: MemorableMoment[] = [];
    for (const pt of ranked) {
      if (chosen.every((c) => Math.abs(pt.t - c.t) >= 8.0)) {
        chosen.push({
          t: pt.t,
          zone: pt.zone,
          fun_at_moment: pt.F,
          salience: pt.salience,
          valence: pt.F >= 60 ? 'POSITIVE_PEAK' : pt.F <= 40 ? 'NEGATIVE_SCAR' : 'TENSE_HOOK',
        });
        if (chosen.length >= topK) break;
      }
    }
    return chosen.sort((a, b) => a.t - b.t);
  }

  private summarizeSession(
    timeline: TimelinePoint[],
    persona: PersonaConfig,
    kcWeights: number[]
  ): SimulationResult {
    const fVals = timeline.map((p) => p.F);
    const sVals = timeline.map((p) => p.salience);
    const n = fVals.length;
    const meanF = fVals.reduce((a, b) => a + b, 0) / n;
    const sumSalience = sVals.reduce((a, b) => a + b, 0);
    const salientF =
      fVals.reduce((acc, f, idx) => acc + f * sVals[idx], 0) / Math.max(1e-6, sumSalience);
    const sortedF = [...fVals].sort((a, b) => a - b);
    const fP95 = sortedF[Math.floor(0.95 * (n - 1))];
    const fP05 = sortedF[Math.floor(0.05 * (n - 1))];
    const endSlice = fVals.slice(Math.floor(0.85 * n));
    const fEnd =
      endSlice.length > 0 ? endSlice.reduce((a, b) => a + b, 0) / endSlice.length : meanF;

    let gradSum = 0;
    for (let i = 1; i < n; i++) {
      gradSum += Math.abs(fVals[i] - fVals[i - 1]) / this.dt;
    }
    const dynamicGradient = n > 1 ? gradSum / (n - 1) : 0.0;

    let minVal = fVals[0];
    let minIdx = 0;
    for (let i = 1; i < n; i++) {
      if (fVals[i] < minVal) {
        minVal = fVals[i];
        minIdx = i;
      }
    }
    const postWindow = fVals.slice(minIdx, Math.min(n, minIdx + Math.floor(25.0 / this.dt)));
    const resolvedDiscount = postWindow.length > 0 && Math.max(...postWindow) > 78.0 ? 0.55 : 1.0;
    const troughPenalty = 0.85 * resolvedDiscount * Math.max(0.0, 50.0 - fP05);

    const rememberedFun = Math.max(
      0.0,
      Math.min(100.0, 0.25 * meanF + 0.15 * salientF + 0.3 * (fP95 - troughPenalty) + 0.3 * fEnd)
    );

    // L4D Pacing Cycle Auditor
    let highSteps = 0;
    let restSteps = 0;
    let maxDrought = 0.0;
    let curDrought = 0.0;
    let cyclesCompleted = 0;
    let inPeak = false;
    for (const p of timeline) {
      if (p.A >= 0.6) highSteps += 1;
      if (p.A >= 0.2 && p.A <= 0.46) restSteps += 1;
      if (p.A > 0.64) {
        curDrought += this.dt;
        maxDrought = Math.max(maxDrought, curDrought);
        inPeak = true;
      } else if (p.A < 0.45) {
        if (inPeak) {
          cyclesCompleted += 1;
          inPeak = false;
        }
        curDrought = 0.0;
      }
    }

    let rhythmVerdict: RhythmVerdict = 'HEALTHY_SAWTOOTH';
    if (maxDrought > 35.0) {
      rhythmVerdict = 'RECOVERY_DROUGHT_BURNOUT_RISK';
    } else if (highSteps / n < 0.15) {
      rhythmVerdict = 'FLAT_UNDERSTIMULATED';
    } else if (cyclesCompleted === 0 && n * this.dt > 35.0) {
      rhythmVerdict = 'MISSING_TENSION_RELEASE_CYCLES';
    }

    // Hysteresis Regime Segmentation (preserve acute pain spikes >= 1.4s so unfair traps aren't hidden)
    const rawLabels = timeline.map((p) => p.regime);
    const acutePain = new Set<RegimeType>([
      'UNFAIR_FRUSTRATION',
      'CHAOTIC_OVERLOAD',
      'SENSORY_BURNOUT',
    ]);
    const segments: RegimeSegment[] = [];
    let sI = 0;
    for (let i = 1; i <= n; i++) {
      if (i === n || rawLabels[i] !== rawLabels[sI]) {
        const dur = (i - sI) * this.dt;
        const segPts = timeline.slice(sI, i);
        const minDur = acutePain.has(rawLabels[sI]) ? 1.4 : 2.4;
        if (dur >= minDur || segments.length === 0) {
          const avg = (fn: (pt: TimelinePoint) => number) =>
            segPts.reduce((acc, x) => acc + fn(x), 0) / segPts.length;
          segments.push({
            regime: rawLabels[sI],
            window: [segPts[0].t, segPts[segPts.length - 1].t],
            duration_sec: roundTo(dur, 1),
            avg_fun: roundTo(avg((x) => x.F), 1),
            zones: Array.from(new Set(segPts.map((x) => x.zone))).sort(),
            state_avg: {
              A: roundTo(avg((x) => x.A), 2),
              M: roundTo(avg((x) => x.M), 2),
              N: roundTo(avg((x) => x.N), 2),
              E: roundTo(avg((x) => x.E), 2),
              clutch: roundTo(avg((x) => x.clutch), 2),
            },
          });
        } else {
          const prev = segments[segments.length - 1];
          prev.window[1] = segPts[segPts.length - 1].t;
          prev.duration_sec = roundTo(prev.window[1] - prev.window[0], 1);
        }
        sI = i;
      }
    }

    const pacingAudit: PacingAudit = {
      rhythm_verdict: rhythmVerdict,
      completed_tension_release_cycles: cyclesCompleted,
      max_recovery_drought_sec: roundTo(maxDrought, 1),
      breathing_rest_ratio: roundTo(restSteps / n, 2),
      high_action_ratio: roundTo(highSteps / n, 2),
    };

    return {
      persona: persona.name,
      scores: {
        remembered_fun_peak_end: roundTo(rememberedFun, 1),
        mean_fun: roundTo(meanF, 1),
        salience_weighted_fun: roundTo(salientF, 1),
        peak_p95: roundTo(fP95, 1),
        trough_p05: roundTo(fP05, 1),
        end_window_fun: roundTo(fEnd, 1),
        dynamic_gradient: roundTo(dynamicGradient, 2),
        peak_clutch_tension: roundTo(Math.max(...timeline.map((p) => p.clutch)), 2),
      },
      pacing_audit: pacingAudit,
      memorable_moments: this.extractMemorableMoments(timeline),
      segments,
      timeline,
      kc_weights: kcWeights,
    };
  }

  counterfactualAttribution(
    records: TelemetryRecord[],
    baseResult: SimulationResult,
    window: [number, number],
    persona: PersonaConfig
  ): CausalAttribution[] {
    const [t1, t2] = window;
    const minRecT = Math.min(...records.map((r) => r.t));
    const t0 = Math.max(minRecT, t1 - 6.0);
    const tl = baseResult.timeline;

    let initPt = tl[0];
    let bestDiff = Math.abs(tl[0].t - t0);
    for (const p of tl) {
      const d = Math.abs(p.t - t0);
      if (d < bestDiff) {
        bestDiff = d;
        initPt = p;
      }
    }

    const initState: SimState = {
      A: initPt.A,
      A_tonic: initPt.A_tonic,
      I_adapt: initPt.I_adapt,
      G: initPt.G,
      V: initPt.V,
      N: initPt.N,
      E: initPt.E,
      S: initPt.S,
      C: initPt.C,
      R_hat: initPt.R_hat,
    };

    const localBase = this.simulate(records, persona, {
      excludePair: null,
      initialState: initState,
      tStart: t0,
      tEnd: t2,
    });
    const basePts = localBase.timeline.filter((p) => p.t >= t1 && p.t <= t2);
    if (basePts.length === 0) return [];
    const baseAvg = basePts.reduce((acc, p) => acc + p.F, 0) / basePts.length;

    const pairKeySet = new Set<string>();
    const candidates: Array<[string, string]> = [];
    for (const r of records) {
      if (r.kind === 'event' && r.t >= t0 && r.t <= t2) {
        const key = `${r.type}\u0000${r.mechanic}`;
        if (!pairKeySet.has(key)) {
          pairKeySet.add(key);
          candidates.push([r.type, r.mechanic]);
        }
      }
    }
    candidates.sort((a, b) => `${a[0]}:${a[1]}`.localeCompare(`${b[0]}:${b[1]}`));

    const attributions: CausalAttribution[] = [];
    for (const pair of candidates) {
      const cf = this.simulate(records, persona, {
        excludePair: pair,
        initialState: initState,
        tStart: t0,
        tEnd: t2,
      });
      const cfPts = cf.timeline.filter((p) => p.t >= t1 && p.t <= t2);
      const cfAvg = cfPts.reduce((acc, p) => acc + p.F, 0) / Math.max(1, cfPts.length);
      const impact = roundTo(baseAvg - cfAvg, 2);
      if (Math.abs(impact) >= 1.2) {
        attributions.push({
          event_type: pair[0],
          mechanic: pair[1],
          causal_delta_fun: impact,
        });
      }
    }

    if (initState.E > 0.25) {
      const cfFat = this.simulate(records, persona, {
        initialState: { ...initState, E: 0.0 },
        tStart: t0,
        tEnd: t2,
      });
      const cfPts = cfFat.timeline.filter((p) => p.t >= t1 && p.t <= t2);
      const cfAvg = cfPts.reduce((acc, p) => acc + p.F, 0) / Math.max(1, cfPts.length);
      const fatImpact = roundTo(baseAvg - cfAvg, 2);
      if (fatImpact <= -2.0) {
        attributions.push({
          event_type: 'CARRYOVER_FATIGUE',
          mechanic: 'missing_prior_recovery_valley',
          causal_delta_fun: fatImpact,
        });
      }
    }

    return attributions.sort((a, b) => Math.abs(b.causal_delta_fun) - Math.abs(a.causal_delta_fun));
  }

  private suggestLevers(seg: RegimeSegment, causes: CausalAttribution[]): string[] {
    const levers: string[] = [];
    const topMech = causes[0]?.mechanic ?? 'current_section';
    if (seg.regime === 'UNFAIR_FRUSTRATION') {
      levers.push(`Increase telegraphing/sightline warning (>=300ms) or collision forgiveness on '${topMech}'.`);
      levers.push('Reduce momentum/progress penalty on first failure so player retains Go (D1) agency.');
    } else if (seg.regime === 'SENSORY_BURNOUT') {
      levers.push(
        `Insert a 4-6s low-threat recovery glide valley before t=${seg.window[0]}s to reset LC tonic arousal and fatigue E(t).`
      );
    } else if (seg.regime === 'CHAOTIC_OVERLOAD') {
      levers.push('Introduce mechanics sequentially (1 new pattern per cycle) before combining them under speed.');
    } else if (seg.regime === 'AUTOPILOT_GRIND') {
      levers.push(
        'Break structural repetition (FlyBloom flagged identical feel): vary tempo/difficulty profile or add an optional high-risk route.'
      );
    } else if (seg.regime === 'DEAD_BOREDOM') {
      levers.push('Compress empty transit space or add micro-decisions / skill-based speed boosts.');
    }
    if (causes.some((c) => c.event_type === 'CARRYOVER_FATIGUE')) {
      levers.push('Prior section drained player stamina: add a breathing valley 10-15s earlier.');
    }
    return levers.length > 0 ? levers : ['Review pacing balance and skill feedback in this window.'];
  }

  analyzeSession(records: TelemetryRecord[], primaryPersona: PersonaKey = 'balanced'): SessionAnalysis {
    const integrity = this.auditTelemetryIntegrity(records);
    const allRuns = {} as Record<PersonaKey, SimulationResult>;
    for (const key of PERSONA_ORDER) {
      allRuns[key] = this.simulate(records, PERSONAS[key]);
    }
    const main = allRuns[primaryPersona];
    const pCfg = PERSONAS[primaryPersona];

    const painRegimes = new Set<RegimeType>([
      'UNFAIR_FRUSTRATION',
      'SENSORY_BURNOUT',
      'CHAOTIC_OVERLOAD',
      'AUTOPILOT_GRIND',
      'DEAD_BOREDOM',
    ]);
    const peakRegimes = new Set<RegimeType>(['FLOW_PEAK', 'BREAKTHROUGH_RELIEF', 'CLUTCH_TENSION']);

    const painSegs = main.segments
      .filter((s) => painRegimes.has(s.regime) || s.avg_fun < 48.0)
      .sort((a, b) => a.avg_fun - b.avg_fun)
      .slice(0, 3);
    const peakSegs = main.segments
      .filter((s) => peakRegimes.has(s.regime) || s.avg_fun >= 72.0)
      .sort((a, b) => b.avg_fun - a.avg_fun)
      .slice(0, 3);

    const whereNotFun: DiagnosticWindow[] = painSegs.map((seg, i) => {
      const causes = this.counterfactualAttribution(records, main, seg.window, pCfg);
      return {
        rank: i + 1,
        window_sec: seg.window,
        zones: seg.zones,
        regime: seg.regime,
        avg_fun: seg.avg_fun,
        state_avg: seg.state_avg,
        counterfactual_root_causes: causes.slice(0, 4),
        lever_hypotheses: this.suggestLevers(seg, causes),
      };
    });

    const whereFun: DiagnosticWindow[] = peakSegs.map((seg, i) => {
      const causes = this.counterfactualAttribution(records, main, seg.window, pCfg);
      return {
        rank: i + 1,
        window_sec: seg.window,
        zones: seg.zones,
        regime: seg.regime,
        avg_fun: seg.avg_fun,
        state_avg: seg.state_avg,
        counterfactual_root_causes: causes.filter((c) => c.causal_delta_fun > 0).slice(0, 4),
      };
    });

    const step2s = Math.max(1, Math.round(2.0 / this.dt));
    const sparkline: number[] = [];
    for (let i = 0; i < main.timeline.length; i += step2s) {
      sparkline.push(Math.round(main.timeline[i].F));
    }

    const remByPersona = {} as Record<PersonaKey, number>;
    const meanByPersona = {} as Record<PersonaKey, number>;
    for (const key of PERSONA_ORDER) {
      remByPersona[key] = allRuns[key].scores.remembered_fun_peak_end;
      meanByPersona[key] = allRuns[key].scores.mean_fun;
    }

    return {
      telemetry_integrity: integrity,
      pareto_summary: {
        remembered_fun_by_persona: remByPersona,
        mean_fun_by_persona: meanByPersona,
        primary_scores: main.scores,
        pacing_audit: main.pacing_audit,
      },
      top_memorable_moments: main.memorable_moments,
      where_and_why_not_fun: whereNotFun,
      where_and_why_fun: whereFun,
      curve_sparkline_2s: sparkline,
      primary_simulation: main,
      all_simulations: allRuns,
    };
  }

  compareBuilds(
    baselineRecords: TelemetryRecord[],
    candidateRecords: TelemetryRecord[],
    primaryPersona: PersonaKey = 'balanced'
  ): BuildComparison {
    const base = this.analyzeSession(baselineRecords, primaryPersona);
    const cand = this.analyzeSession(candidateRecords, primaryPersona);
    const bP = base.pareto_summary.remembered_fun_by_persona;
    const cP = cand.pareto_summary.remembered_fun_by_persona;

    const deltas = {} as Record<PersonaKey, number>;
    const improved: PersonaKey[] = [];
    const regressed: PersonaKey[] = [];

    for (const k of PERSONA_ORDER) {
      const d = roundTo(cP[k] - bP[k], 1);
      deltas[k] = d;
      if (d >= 2.0) improved.push(k);
      if (d <= -2.0) regressed.push(k);
    }

    let verdict: ParetoVerdict = 'NEUTRAL_NOISE';
    if (improved.length > 0 && regressed.length === 0) verdict = 'PARETO_IMPROVEMENT';
    else if (regressed.length > 0 && improved.length === 0) verdict = 'REGRESSION';
    else if (improved.length > 0 && regressed.length > 0) verdict = 'TRADEOFF_SHIFT';

    return {
      verdict,
      remembered_fun_delta_by_persona: deltas,
      baseline_pacing: base.pareto_summary.pacing_audit.rhythm_verdict,
      candidate_pacing: cand.pareto_summary.pacing_audit.rhythm_verdict,
      pain_zone_count_delta: cand.where_and_why_not_fun.length - base.where_and_why_not_fun.length,
      candidate_remaining_top_pain: cand.where_and_why_not_fun.slice(0, 1),
      baseline_analysis: base,
      candidate_analysis: cand,
    };
  }

  applyWhatIf(records: TelemetryRecord[], modifications: WhatIfModification[]): TelemetryRecord[] {
    let modified: TelemetryRecord[] = records.map((r) => ({ ...r }));
    for (const mod of modifications) {
      if (mod.op === 'remove_mechanic') {
        modified = modified.filter((r) => !(r.kind === 'event' && r.mechanic === mod.mechanic));
      } else if (mod.op === 'tune_mechanic') {
        modified = modified.map((r) => {
          if (r.kind === 'event' && r.mechanic === mod.mechanic) {
            const next = { ...r };
            if (mod.outcome_mult !== undefined) {
              next.outcome = Math.max(-1.0, Math.min(1.0, next.outcome * mod.outcome_mult));
            }
            if (mod.agency_set !== undefined) {
              next.agency_coherence = mod.agency_set;
            }
            return next;
          }
          return r;
        });
      } else if (mod.op === 'insert_recovery_valley') {
        const { t_start, t_end } = mod;
        modified = modified
          .map((r) => {
            if (r.kind === 'sample' && r.t >= t_start && r.t <= t_end) {
              return {
                ...r,
                tempo: Math.min(r.tempo, 0.22),
                threat: Math.min(r.threat, 0.04),
              };
            }
            return r;
          })
          .filter((r) => !(r.kind === 'event' && r.t >= t_start && r.t <= t_end && r.outcome < 0));
      }
    }
    return modified;
  }

  inspectMoment(
    records: TelemetryRecord[],
    tStart: number,
    tEnd: number,
    persona: PersonaKey = 'balanced'
  ) {
    const res = this.simulate(records, PERSONAS[persona]);
    const step1s = Math.max(1, Math.round(1.0 / this.dt));
    const trace = res.timeline.filter(
      (pt, i) => pt.t >= tStart && pt.t <= tEnd && i % step1s === 0
    );
    const rawEvents = records.filter(
      (r) => r.kind === 'event' && r.t >= tStart && r.t <= tEnd
    );
    return { window: [tStart, tEnd], persona, trace_1s: trace, events: rawEvents };
  }

  simulateWhatIf(
    records: TelemetryRecord[],
    modifications: WhatIfModification[],
    primaryPersona: PersonaKey = 'balanced'
  ): BuildComparison {
    const modified = this.applyWhatIf(records, modifications);
    return this.compareBuilds(records, modified, primaryPersona);
  }
}
