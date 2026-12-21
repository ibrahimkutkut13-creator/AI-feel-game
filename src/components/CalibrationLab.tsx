import React, { useMemo, useState } from 'react';
import { RotateCcw, Sliders } from 'lucide-react';
import {
  CALIBRATABLE_WEIGHT_KEYS,
  calibrateBradleyTerry,
  evaluatePairs,
  type CalibrationResult,
  type PairwiseComparisonItem,
} from '../engine/calibrate';
import { DEFAULT_WEIGHTS, FunSimulator, PERSONAS } from '../engine/funsim';
import {
  makeAutopilotGrind,
  makeClutchVsApathy,
  makeConstantBurnout,
  makeIncompressibleChaos,
  makePeakEndTrap,
  makeReskinnedClones,
  makeSawtoothIdeal,
  makeStruggleSession,
  makeToxicInjection,
} from '../engine/scenarios';
import type { EngineWeights, PersonaKey } from '../engine/types';
import type { Lang } from '../i18n/labels';

interface CalibrationLabProps {
  activeWeights: EngineWeights;
  onApplyWeights: (weights: EngineWeights) => void;
  primaryPersona: PersonaKey;
  lang: Lang;
}

function buildInitialPairs(): PairwiseComparisonItem[] {
  const [clutch, apathy] = makeClutchVsApathy();
  return [
    {
      id: 'p1',
      labelA: 'Sawtooth Ideal (3 Cycles)',
      labelB: 'Constant Burnout Gauntlet',
      recordsA: makeSawtoothIdeal(),
      recordsB: makeConstantBurnout(),
      preferred: 1,
    },
    {
      id: 'p2',
      labelA: 'Sawtooth Ideal (3 Cycles)',
      labelB: 'Autopilot Grind',
      recordsA: makeSawtoothIdeal(),
      recordsB: makeAutopilotGrind(),
      preferred: 1,
    },
    {
      id: 'p3',
      labelA: 'Fair Boss Struggle -> Relief',
      labelB: 'Unfair Boss Struggle (η=0.15)',
      recordsA: makeStruggleSession(0.9),
      recordsB: makeStruggleSession(0.15),
      preferred: 1,
    },
    {
      id: 'p4',
      labelA: 'Basal Ganglia Clutch Duel',
      labelB: 'Empty Apathy Corridor',
      recordsA: clutch,
      recordsB: apathy,
      preferred: 1,
    },
    {
      id: 'p5',
      labelA: 'Sawtooth Ideal (3 Cycles)',
      labelB: 'Peak-End Trap (Bad Ending)',
      recordsA: makeSawtoothIdeal(),
      recordsB: makePeakEndTrap(),
      preferred: 1,
    },
    {
      id: 'p6',
      labelA: 'Sawtooth Ideal (3 Cycles)',
      labelB: 'Toxic Spike Injection',
      recordsA: makeSawtoothIdeal(),
      recordsB: makeToxicInjection(),
      preferred: 1,
    },
    {
      id: 'p7',
      labelA: 'Basal Ganglia Clutch Duel',
      labelB: 'Incompressible Chaos',
      recordsA: clutch,
      recordsB: makeIncompressibleChaos(),
      preferred: 1,
    },
    {
      id: 'p8',
      labelA: 'Sawtooth Ideal (Varied Feel)',
      labelB: '20 Reskinned Clones (FlyBloom)',
      recordsA: makeSawtoothIdeal(),
      recordsB: makeReskinnedClones(),
      preferred: 1,
    },
  ];
}

export const CalibrationLab: React.FC<CalibrationLabProps> = ({
  activeWeights,
  onApplyWeights,
  primaryPersona,
  lang,
}) => {
  const [pairs, setPairs] = useState<PairwiseComparisonItem[]>(() => buildInitialPairs());
  const [epochs, setEpochs] = useState<number>(10);
  const [calResult, setCalResult] = useState<CalibrationResult | null>(null);

  const currentEval = useMemo(
    () => evaluatePairs(pairs, activeWeights, primaryPersona),
    [pairs, activeWeights, primaryPersona]
  );

  const pairScores = useMemo(() => {
    const sim = new FunSimulator(0.2, activeWeights);
    const p = PERSONAS[primaryPersona];
    return pairs.map((item) => ({
      id: item.id,
      fa: sim.simulate(item.recordsA, p).scores.remembered_fun_peak_end,
      fb: sim.simulate(item.recordsB, p).scores.remembered_fun_peak_end,
    }));
  }, [pairs, activeWeights, primaryPersona]);

  const togglePreference = (id: string, pref: 0 | 1) => {
    setPairs((prev) => prev.map((p) => (p.id === id ? { ...p, preferred: pref } : p)));
    setCalResult(null);
  };

  const handleOptimize = () => {
    const res = calibrateBradleyTerry(pairs, {
      personaKey: primaryPersona,
      epochs,
      startWeights: activeWeights,
    });
    setCalResult(res);
    onApplyWeights(res.weights);
  };

  const handleReset = () => {
    setCalResult(null);
    onApplyWeights({ ...DEFAULT_WEIGHTS });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {lang === 'ar'
              ? 'مختبر المعايرة البشرية الثنائية (2-AFC Bradley-Terry)'
              : 'Few-Shot 2-AFC Human Calibration Lab (Bradley-Terry)'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ar'
              ? 'اضبط أوزان المحرك بناءً على تفضيلات اللاعبين البشر ("المقطع A أم B أمتع؟") مع تنظيم L2 للحفاظ على الاستقرار.'
              : 'Optimize EngineWeights against ordinal pairwise human judgments ("Clip A vs Clip B: which felt more fun?") with L2 prior anchoring.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-right font-mono tabular-nums pr-2">
            <div className="text-[11px] font-sans text-slate-500">
              {lang === 'ar' ? 'دقة الترتيب الثنائي' : '2-AFC Accuracy'}
            </div>
            <div
              data-testid="calibration-accuracy"
              className={`text-lg font-bold ${
                currentEval.accuracy >= 0.82 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {(currentEval.accuracy * 100).toFixed(1)}% ({currentEval.correct}/{currentEval.total})
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'إعادة الافتراضي' : 'Reset Prior'}</span>
          </button>

          <button
            type="button"
            onClick={handleOptimize}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تشغيل محسن Bradley-Terry' : 'Run Bradley-Terry Optimizer'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 2-AFC Pairwise Judgments */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'ar' ? 'مقارنات اللاعبين الثنائية (اختر المقطع الأمتع)' : 'Human 2-AFC Pairwise Preferences'}
            </h3>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              log-loss = {currentEval.logLoss.toFixed(4)}
            </span>
          </div>

          <div className="divide-y divide-slate-100 mt-2">
            {pairs.map((pair, idx) => {
              const sc = pairScores[idx];
              const modelPred: 0 | 1 = sc.fa >= sc.fb ? 1 : 0;
              const matches = modelPred === pair.preferred;
              return (
                <div key={pair.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="text-xs font-mono text-slate-400">#{idx + 1}</span>
                    <div className="grid grid-cols-2 gap-2 flex-1">
                      <button
                        type="button"
                        onClick={() => togglePreference(pair.id, 1)}
                        aria-pressed={pair.preferred === 1}
                        className={`text-left px-3 py-2 rounded border text-xs transition-colors ${
                          pair.preferred === 1
                            ? 'bg-blue-50 border-blue-600 text-blue-950 font-semibold'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'
                        }`}
                      >
                        <div className="truncate">A: {pair.labelA}</div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                          F_rem = {sc.fa.toFixed(1)}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => togglePreference(pair.id, 0)}
                        aria-pressed={pair.preferred === 0}
                        className={`text-left px-3 py-2 rounded border text-xs transition-colors ${
                          pair.preferred === 0
                            ? 'bg-blue-50 border-blue-600 text-blue-950 font-semibold'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'
                        }`}
                      >
                        <div className="truncate">B: {pair.labelB}</div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                          F_rem = {sc.fb.toFixed(1)}
                        </div>
                      </button>
                    </div>
                  </div>
                  <div className="text-xs font-mono font-semibold shrink-0 sm:w-20 text-right">
                    {matches ? (
                      <span className="text-emerald-700">● ALIGN</span>
                    ) : (
                      <span className="text-rose-700">✖ MISS</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Calibrated Weight Inspector & Convergence */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'ar' ? 'أوزان المحرك الحية (EngineWeights)' : 'Active EngineWeights (Prior vs Calibrated)'}
              </h3>
              <label className="flex items-center gap-2 text-xs font-mono text-slate-600">
                <span>epochs</span>
                <input
                  type="number"
                  min={2}
                  max={25}
                  value={epochs}
                  onChange={(e) => setEpochs(Math.max(2, Math.min(25, Number(e.target.value))))}
                  className="w-14 px-2 py-1 border border-slate-300 rounded text-xs font-mono"
                />
              </label>
            </div>

            <div className="mt-3 space-y-2.5">
              {CALIBRATABLE_WEIGHT_KEYS.map((k) => {
                const prior = DEFAULT_WEIGHTS[k];
                const cur = activeWeights[k];
                const diff = cur - prior;
                return (
                  <div key={k} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-slate-800 font-medium">{k}</span>
                      <span>
                        <span className="text-slate-400 mr-2">{prior.toFixed(2)}</span>
                        <span className="text-slate-900 font-semibold">{cur.toFixed(3)}</span>
                        {Math.abs(diff) >= 0.005 && (
                          <span className={`ml-1.5 ${diff > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                            ({diff > 0 ? '+' : ''}
                            {diff.toFixed(3)})
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all"
                        style={{ width: `${Math.min(100, (cur / 1.6) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {calResult && (
            <div className="pt-4 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-900 mb-2">
                {lang === 'ar' ? 'سجل تقارب المحسّن' : 'Optimizer Convergence'}
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-600 space-y-1">
                <div>
                  Initial: acc={(calResult.initial.accuracy * 100).toFixed(1)}% · loss={calResult.initial.logLoss.toFixed(4)}
                </div>
                <div className="text-emerald-700 font-semibold">
                  Final: acc={(calResult.final.accuracy * 100).toFixed(1)}% · loss={calResult.final.logLoss.toFixed(4)}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
