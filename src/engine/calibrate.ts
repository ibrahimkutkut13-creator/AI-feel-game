import { DEFAULT_WEIGHTS, FunSimulator, PERSONAS, sigmoid } from './funsim';
import type { EngineWeights, PersonaKey, TelemetryRecord } from './types';

export const CALIBRATABLE_WEIGHT_KEYS: Array<keyof EngineWeights> = [
  'w_flow',
  'w_nov',
  'w_phasic',
  'w_clutch',
  'w_relief',
  'w_frust',
  'w_overload',
  'w_dead',
];

export interface PairwiseComparisonItem {
  id: string;
  labelA: string;
  labelB: string;
  recordsA: TelemetryRecord[];
  recordsB: TelemetryRecord[];
  /** 1 if human preferred A > B, 0 if B > A */
  preferred: 0 | 1;
}

export interface CalibrationEval {
  accuracy: number;
  logLoss: number;
  correct: number;
  total: number;
}

export interface CalibrationHistoryPoint {
  epoch: number;
  accuracy: number;
  logLoss: number;
}

export interface CalibrationResult {
  initial: CalibrationEval;
  final: CalibrationEval;
  weights: EngineWeights;
  history: CalibrationHistoryPoint[];
}

export function evaluatePairs(
  pairs: PairwiseComparisonItem[],
  weights: EngineWeights,
  personaKey: PersonaKey = 'balanced',
  temperature = 4.0
): CalibrationEval {
  const sim = new FunSimulator(0.2, weights);
  const persona = PERSONAS[personaKey];
  let correct = 0;
  let totalLoss = 0;

  for (const pair of pairs) {
    const fa = sim.simulate(pair.recordsA, persona).scores.remembered_fun_peak_end;
    const fb = sim.simulate(pair.recordsB, persona).scores.remembered_fun_peak_end;
    const pA = sigmoid((fa - fb) / temperature);
    const pred: 0 | 1 = fa >= fb ? 1 : 0;
    if (pred === pair.preferred) correct += 1;
    const pTrue = pair.preferred === 1 ? pA : 1.0 - pA;
    totalLoss -= Math.log(Math.max(pTrue, 1e-6));
  }

  const n = Math.max(1, pairs.length);
  return {
    accuracy: Math.round((correct / n) * 10000) / 10000,
    logLoss: Math.round((totalLoss / n) * 10000) / 10000,
    correct,
    total: pairs.length,
  };
}

export function calibrateBradleyTerry(
  pairs: PairwiseComparisonItem[],
  options?: {
    personaKey?: PersonaKey;
    epochs?: number;
    lr?: number;
    l2Reg?: number;
    temperature?: number;
    startWeights?: EngineWeights;
  }
): CalibrationResult {
  const personaKey = options?.personaKey ?? 'balanced';
  const epochs = options?.epochs ?? 12;
  const lr = options?.lr ?? 0.08;
  const l2Reg = options?.l2Reg ?? 0.05;
  const temperature = options?.temperature ?? 4.0;
  const prior = { ...DEFAULT_WEIGHTS };
  const cur: EngineWeights = { ...(options?.startWeights ?? DEFAULT_WEIGHTS) };
  const eps = 0.02;

  const lossFn = (w: EngineWeights): number => {
    const ev = evaluatePairs(pairs, w, personaKey, temperature);
    let reg = 0;
    for (const k of CALIBRATABLE_WEIGHT_KEYS) {
      reg += (w[k] - prior[k]) ** 2;
    }
    return ev.logLoss + l2Reg * reg;
  };

  const initial = evaluatePairs(pairs, cur, personaKey, temperature);
  const history: CalibrationHistoryPoint[] = [];

  for (let epoch = 1; epoch <= epochs; epoch++) {
    const grads: Partial<Record<keyof EngineWeights, number>> = {};
    for (const k of CALIBRATABLE_WEIGHT_KEYS) {
      const up = { ...cur, [k]: Math.min(2.0, cur[k] + eps) };
      const dn = { ...cur, [k]: Math.max(0.05, cur[k] - eps) };
      grads[k] = (lossFn(up) - lossFn(dn)) / Math.max(1e-5, up[k] - dn[k]);
    }
    for (const k of CALIBRATABLE_WEIGHT_KEYS) {
      const next = Math.max(0.05, Math.min(2.0, cur[k] - lr * (grads[k] ?? 0)));
      cur[k] = Math.round(next * 10000) / 10000;
    }
    const ev = evaluatePairs(pairs, cur, personaKey, temperature);
    history.push({ epoch, accuracy: ev.accuracy, logLoss: ev.logLoss });
  }

  const final = evaluatePairs(pairs, cur, personaKey, temperature);
  return { initial, final, weights: cur, history };
}
