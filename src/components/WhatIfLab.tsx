import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { FunSimulator, PERSONAS, PERSONA_ORDER } from '../engine/funsim';
import { extractUniqueMechanics } from '../engine/adapters';
import { SCENARIOS } from '../engine/scenarios';
import type {
  EngineWeights,
  EventRecord,
  PersonaKey,
  TelemetryRecord,
  WhatIfModification,
} from '../engine/types';
import { PERSONA_LABELS, RHYTHM_LABELS, type Lang } from '../i18n/labels';
import { NeuroChart } from './NeuroChart';

interface WhatIfLabProps {
  baselineRecords: TelemetryRecord[];
  baselineName: string;
  primaryPersona: PersonaKey;
  weights: EngineWeights;
  initialMods: WhatIfModification[];
  onModsChange: (mods: WhatIfModification[]) => void;
  lang: Lang;
}

export const WhatIfLab: React.FC<WhatIfLabProps> = ({
  baselineRecords,
  baselineName,
  primaryPersona,
  weights,
  initialMods,
  onModsChange,
  lang,
}) => {
  const [mode, setMode] = useState<'whatif' | 'ab'>('whatif');
  const [opType, setOpType] = useState<WhatIfModification['op']>('remove_mechanic');
  const mechanics = useMemo(() => extractUniqueMechanics(baselineRecords), [baselineRecords]);
  const [selectedMech, setSelectedMech] = useState<string>(mechanics[0] ?? 'toxic_spike');
  const [agencySet, setAgencySet] = useState<number>(0.9);
  const [outcomeMult, setOutcomeMult] = useState<number>(0.5);
  const [valleyStart, setValleyStart] = useState<number>(28);
  const [valleyEnd, setValleyEnd] = useState<number>(36);

  const [abKeyA, setAbKeyA] = useState<string>('unfair_struggle');
  const [abKeyB, setAbKeyB] = useState<string>('fair_struggle');
  const [selectedTime, setSelectedTime] = useState<number | null>(null);

  const effectiveMech = mechanics.includes(selectedMech) ? selectedMech : mechanics[0] ?? '';

  const sim = useMemo(() => new FunSimulator(0.2, weights), [weights]);

  const { comparison, candidateRecords } = useMemo(() => {
    if (mode === 'whatif') {
      const cand = sim.applyWhatIf(baselineRecords, initialMods);
      return {
        comparison: sim.compareBuilds(baselineRecords, cand, primaryPersona),
        candidateRecords: cand,
      };
    }
    const scA = SCENARIOS.find((s) => s.key === abKeyA) ?? SCENARIOS[0];
    const scB = SCENARIOS.find((s) => s.key === abKeyB) ?? SCENARIOS[1];
    const recsA = scA.build();
    const recsB = scB.build();
    return {
      comparison: sim.compareBuilds(recsA, recsB, primaryPersona),
      candidateRecords: recsB,
    };
  }, [mode, sim, baselineRecords, initialMods, primaryPersona, abKeyA, abKeyB]);

  const handleAddMod = (e: React.FormEvent) => {
    e.preventDefault();
    if (opType === 'remove_mechanic') {
      if (!effectiveMech) return;
      onModsChange([...initialMods, { op: 'remove_mechanic', mechanic: effectiveMech }]);
    } else if (opType === 'tune_mechanic') {
      if (!effectiveMech) return;
      onModsChange([
        ...initialMods,
        {
          op: 'tune_mechanic',
          mechanic: effectiveMech,
          agency_set: agencySet,
          outcome_mult: outcomeMult,
        },
      ]);
    } else {
      const tStart = Math.min(valleyStart, valleyEnd);
      const tEnd = Math.max(valleyStart, valleyEnd);
      onModsChange([...initialMods, { op: 'insert_recovery_valley', t_start: tStart, t_end: tEnd }]);
    }
  };

  const handleRemoveMod = (idx: number) => {
    onModsChange(initialMods.filter((_, i) => i !== idx));
  };

  const verdictStyle =
    comparison.verdict === 'PARETO_IMPROVEMENT'
      ? { color: 'text-emerald-700', glyph: '▲', bg: 'bg-emerald-50 border-emerald-200' }
      : comparison.verdict === 'REGRESSION'
        ? { color: 'text-rose-700', glyph: '✖', bg: 'bg-rose-50 border-rose-200' }
        : comparison.verdict === 'TRADEOFF_SHIFT'
          ? { color: 'text-amber-700', glyph: '◆', bg: 'bg-amber-50 border-amber-200' }
          : { color: 'text-slate-600', glyph: '●', bg: 'bg-slate-50 border-slate-200' };

  const candEvents = useMemo(
    () => candidateRecords.filter((r): r is EventRecord => r.kind === 'event'),
    [candidateRecords]
  );

  return (
    <div className="space-y-6">
      {/* Mode Switch Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg px-5 py-3.5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {lang === 'ar'
              ? 'مختبر التجارب الافتراضية (What-If) ومقارنة الإصدارات A/B'
              : 'What-If Counterfactual Lab & Pareto A/B Build Comparator'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ar'
              ? 'اختبر التعديلات التصميمية قبل لمس محرك اللعبة وتحقق من تحسن باريتو عبر الشخصيات الأربع.'
              : 'Simulate level/mechanic edits before touching game assets; verify Pareto improvement across all 4 personas.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'whatif'}
            onClick={() => setMode('whatif')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              mode === 'whatif' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'ar' ? 'تعديلات What-If' : 'What-If Pipeline'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'ab'}
            onClick={() => setMode('ab')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              mode === 'ab' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'ar' ? 'مقارنة سيناريوهين A/B' : 'A/B Scenario Compare'}
          </button>
        </div>
      </div>

      {/* Controls + Pareto Verdict Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Mutation Builder or A/B Selector */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
          {mode === 'whatif' ? (
            <>
              <div>
                <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {lang === 'ar' ? 'إضافة تعديل افتراضي' : 'Add What-If Modification'}
                  </h3>
                  <span className="text-xs font-mono text-slate-500 truncate max-w-[180px]">{baselineName}</span>
                </div>

                <form onSubmit={handleAddMod} className="mt-4 space-y-3">
                  <div>
                    <label htmlFor="whatif-op" className="block text-xs font-medium text-slate-600 mb-1">
                      {lang === 'ar' ? 'نوع العملية' : 'Operation'}
                    </label>
                    <select
                      id="whatif-op"
                      value={opType}
                      onChange={(e) => setOpType(e.target.value as WhatIfModification['op'])}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md bg-white"
                    >
                      <option value="remove_mechanic">remove_mechanic</option>
                      <option value="tune_mechanic">tune_mechanic (agency / penalty)</option>
                      <option value="insert_recovery_valley">insert_recovery_valley</option>
                    </select>
                  </div>

                  {opType !== 'insert_recovery_valley' ? (
                    <>
                      <div>
                        <label htmlFor="whatif-mech" className="block text-xs font-medium text-slate-600 mb-1">
                          {lang === 'ar' ? 'الميكانيكية المستهدفة' : 'Target Mechanic'}
                        </label>
                        <select
                          id="whatif-mech"
                          value={effectiveMech}
                          onChange={(e) => setSelectedMech(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md bg-white"
                        >
                          {mechanics.length === 0 ? (
                            <option value="">(no events in session)</option>
                          ) : (
                            mechanics.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))
                          )}
                        </select>
                      </div>

                      {opType === 'tune_mechanic' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="whatif-agency" className="block text-xs font-medium text-slate-600 mb-1">
                              agency_set ({agencySet.toFixed(2)})
                            </label>
                            <input
                              id="whatif-agency"
                              type="range"
                              min="0.1"
                              max="1.0"
                              step="0.05"
                              value={agencySet}
                              onChange={(e) => setAgencySet(Number(e.target.value))}
                              className="w-full accent-blue-600"
                            />
                          </div>
                          <div>
                            <label htmlFor="whatif-outcome" className="block text-xs font-medium text-slate-600 mb-1">
                              outcome_mult ({outcomeMult.toFixed(2)}x)
                            </label>
                            <input
                              id="whatif-outcome"
                              type="range"
                              min="0.1"
                              max="1.5"
                              step="0.1"
                              value={outcomeMult}
                              onChange={(e) => setOutcomeMult(Number(e.target.value))}
                              className="w-full accent-blue-600"
                            />
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="valley-start" className="block text-xs font-medium text-slate-600 mb-1">
                          t_start (s)
                        </label>
                        <input
                          id="valley-start"
                          type="number"
                          min="0"
                          step="1"
                          value={valleyStart}
                          onChange={(e) => setValleyStart(Number(e.target.value))}
                          className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                        />
                      </div>
                      <div>
                        <label htmlFor="valley-end" className="block text-xs font-medium text-slate-600 mb-1">
                          t_end (s)
                        </label>
                        <input
                          id="valley-end"
                          type="number"
                          min="1"
                          step="1"
                          value={valleyEnd}
                          onChange={(e) => setValleyEnd(Number(e.target.value))}
                          className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'أضف التعديل إلى السلسلة' : 'Add Modification to Pipeline'}</span>
                  </button>
                </form>
              </div>

              {/* Active Modifications Queue */}
              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                  <span>{lang === 'ar' ? 'التعديلات المطبّقة' : 'Active Pipeline'} ({initialMods.length})</span>
                  {initialMods.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onModsChange([])}
                      className="text-rose-600 hover:text-rose-800 font-medium"
                    >
                      {lang === 'ar' ? 'مسح الكل' : 'Clear All'}
                    </button>
                  )}
                </div>
                {initialMods.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {lang === 'ar'
                      ? 'لا توجد تعديلات مفعلة بعد. أضف عملية لمقارنة المرشح بالأساس.'
                      : 'No modifications queued. Add a rule above to compare candidate vs baseline.'}
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {initialMods.map((m, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs font-mono"
                      >
                        <span className="truncate text-slate-800">
                          {m.op === 'remove_mechanic'
                            ? `remove(${m.mechanic})`
                            : m.op === 'tune_mechanic'
                              ? `tune(${m.mechanic}, η=${m.agency_set}, r×${m.outcome_mult})`
                              : `recovery_valley(${m.t_start}s..${m.t_end}s)`}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveMod(idx)}
                          aria-label={`Remove modification ${idx + 1}`}
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
                {lang === 'ar' ? 'اختر الإصدار الأساسي والمرشح' : 'Select Baseline (A) vs Candidate (B)'}
              </h3>
              <div>
                <label htmlFor="ab-select-a" className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'الإصدار الأساسي (Build A · خط متقطع)' : 'Baseline Build A (Dashed Line)'}
                </label>
                <select
                  id="ab-select-a"
                  value={abKeyA}
                  onChange={(e) => setAbKeyA(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  {SCENARIOS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {lang === 'ar' ? s.labelAr : s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ab-select-b" className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'الإصدار المرشح (Build B · خط متصل)' : 'Candidate Build B (Solid Line)'}
                </label>
                <select
                  id="ab-select-b"
                  value={abKeyB}
                  onChange={(e) => setAbKeyB(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  {SCENARIOS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {lang === 'ar' ? s.labelAr : s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Right: Pareto Verdict & 4-Persona Delta Matrix */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <div className="text-xs text-slate-500">
                {lang === 'ar' ? 'حكم المقارنة متعدد الشخصيات (باريتو)' : 'Multi-Persona Pareto Verdict'}
              </div>
              <div
                data-testid="pareto-verdict"
                className={`text-lg font-mono font-bold mt-0.5 ${verdictStyle.color}`}
              >
                {verdictStyle.glyph} {comparison.verdict}
              </div>
            </div>
            <div className="text-right text-xs font-mono tabular-nums text-slate-600">
              <div>
                {lang === 'ar' ? 'نوافذ الألم:' : 'Pain zones:'}{' '}
                <span className="font-semibold text-slate-900">
                  {comparison.pain_zone_count_delta > 0 ? '+' : ''}
                  {comparison.pain_zone_count_delta}
                </span>
              </div>
              <div className="text-slate-500 mt-0.5">
                {RHYTHM_LABELS[comparison.baseline_pacing][lang]} →{' '}
                <span className="text-slate-900 font-medium">
                  {RHYTHM_LABELS[comparison.candidate_pacing][lang]}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {PERSONA_ORDER.map((pk) => {
              const baseVal = comparison.baseline_analysis.pareto_summary.remembered_fun_by_persona[pk];
              const candVal = comparison.candidate_analysis.pareto_summary.remembered_fun_by_persona[pk];
              const delta = comparison.remembered_fun_delta_by_persona[pk];
              const deltaColor =
                delta >= 2.0 ? 'text-emerald-700' : delta <= -2.0 ? 'text-rose-700' : 'text-slate-500';
              return (
                <div key={pk} className="p-3 rounded-md border border-slate-200 bg-slate-50/50">
                  <div className="text-xs font-medium text-slate-600">{PERSONA_LABELS[pk][lang]}</div>
                  <div className={`text-2xl font-mono font-semibold tabular-nums mt-1 ${deltaColor}`}>
                    {delta > 0 ? '+' : ''}
                    {delta.toFixed(1)}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
                    {baseVal.toFixed(1)} → {candVal.toFixed(1)}
                  </div>
                </div>
              );
            })}
          </div>

          <div className={`text-xs px-3.5 py-2.5 rounded border ${verdictStyle.bg} ${verdictStyle.color}`}>
            {comparison.verdict === 'PARETO_IMPROVEMENT'
              ? lang === 'ar'
                ? 'تحسّن باريتو حقيقي: ارتفعت المتعة المتذكَّرة دون التسبب بتراجع أي شخصية أخرى.'
                : 'Verified Pareto Improvement: Remembered Fun increased by >= +2.0 pts for at least one persona with zero regressions across all profiles.'
              : comparison.verdict === 'REGRESSION'
                ? lang === 'ar'
                  ? 'تراجع: التعديل أضرّ بتجربة اللاعبين دون مكسب صافي.'
                  : 'Regression detected: Candidate lowered Remembered Fun without improving any persona.'
                : comparison.verdict === 'TRADEOFF_SHIFT'
                  ? lang === 'ar'
                    ? 'مقايضة بين الشخصيات: تحسّنت شريحة وتراجعت أخرى.'
                    : 'Tradeoff Shift: At least one persona improved while another regressed by >= 2.0 pts.'
                  : lang === 'ar'
                    ? 'تغيير محايد ضمن هامش الضجيج (±2.0 نقطة).'
                    : 'Neutral / Noise: All persona deltas remained within the ±2.0 pt significance threshold.'}
          </div>
        </div>
      </div>

      {/* Overlaid Candidate (solid) vs Baseline (dashed) Chart */}
      <NeuroChart
        timeline={comparison.candidate_analysis.primary_simulation.timeline}
        comparisonTimeline={comparison.baseline_analysis.primary_simulation.timeline}
        segments={comparison.candidate_analysis.primary_simulation.segments}
        memorableMoments={comparison.candidate_analysis.top_memorable_moments}
        events={candEvents}
        persona={PERSONAS[primaryPersona]}
        selectedTime={selectedTime}
        onSelectTime={setSelectedTime}
        lang={lang}
      />
    </div>
  );
};
