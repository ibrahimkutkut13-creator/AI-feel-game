import React, { useMemo } from 'react';
import { Play, ArrowUpRight } from 'lucide-react';
import { runAllInvariantTests } from '../engine/scenarios';
import type { EngineWeights } from '../engine/types';
import { FIVE_CIRCUITS, type Lang } from '../i18n/labels';

interface InvariantsViewProps {
  weights: EngineWeights;
  onInspectScenario: (scenarioKey: string) => void;
  lang: Lang;
}

export const InvariantsView: React.FC<InvariantsViewProps> = ({
  weights,
  onInspectScenario,
  lang,
}) => {
  const [runCounter, setRunCounter] = React.useState(1);

  const results = useMemo(() => {
    void runCounter;
    return runAllInvariantTests(weights);
  }, [weights, runCounter]);

  const passCount = results.filter((r) => r.passed).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {lang === 'ar'
              ? `مصفوفة اختبارات الصمود العصبية-الحسية (${results.length} اختباراً · FunSim v4.0)`
              : `${results.length} Neuro-Affective & Sensory Craft Invariants (FunSim v4.0)`}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ar'
              ? 'تشغيل حيّ وحتمي لجميع الثوابت الـ 20 بما فيها الدوائر الخمس (#1–#10) و SomaEngine (#11–#15) والدائرة #8 للـ Juice والصوت والوضوح البصري (#16–#20).'
              : 'Live deterministic verification of all 20 invariants: 5 core neuro-circuits (#1–#10), SomaEngine Affective & Damasio Markers (#11–#15), and Circuit #8 Multisensory Craft & Juice (#16–#20).'}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right font-mono tabular-nums">
            <div className="text-[11px] font-sans text-slate-500">
              {lang === 'ar' ? 'النتيجة الحية' : 'Live Suite'}
            </div>
            <div
              data-testid="invariants-pass-count"
              className={`text-lg font-bold ${passCount === results.length ? 'text-emerald-700' : 'text-rose-700'}`}
            >
              {passCount} / {results.length} PASS
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRunCounter((c) => c + 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? `إعادة تشغيل الـ ${results.length}` : `Re-Run All ${results.length} Tests`}</span>
          </button>
        </div>
      </div>

      {/* 10 Invariant Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-mono text-slate-500 uppercase">
                <th className="py-2.5 px-4 w-12">#</th>
                <th className="py-2.5 px-4">{lang === 'ar' ? 'الاختبار' : 'Invariant Test'}</th>
                <th className="py-2.5 px-4">{lang === 'ar' ? 'الدائرة العصبية' : 'Neuro-Circuit'}</th>
                <th className="py-2.5 px-4">{lang === 'ar' ? 'القراءة العددية' : 'Measured Telemetry'}</th>
                <th className="py-2.5 px-4 w-24">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="py-2.5 px-4 w-28 text-right">{lang === 'ar' ? 'فحص' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {results.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3 px-4 font-mono text-slate-400 tabular-nums">
                    {String(r.id).padStart(2, '0')}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-900">{r.name}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{r.circuit}</td>
                  <td className="py-3 px-4 font-mono text-slate-700 tabular-nums">{r.summary}</td>
                  <td className="py-3 px-4 font-mono font-semibold whitespace-nowrap">
                    {r.passed ? (
                      <span className="text-emerald-700">● PASS</span>
                    ) : (
                      <span className="text-rose-700">✖ FAIL</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onInspectScenario(r.scenarioKey)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
                    >
                      <span>{lang === 'ar' ? 'اعرض' : 'Inspect'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5 Bio-Inspired Neuro-Circuits Reference */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
          {lang === 'ar'
            ? 'الدوائر العصبية-البيولوجية الخمس المدمجة في المحرك (Zero Black-Box)'
            : 'Five Bio-Inspired Computational Neuroscience Circuits (Transparent Causal ODEs)'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mt-4">
          {FIVE_CIRCUITS.map((c) => (
            <div key={c.id} className="p-3.5 rounded-md border border-slate-200 bg-slate-50/40">
              <div className="text-xs font-mono text-slate-400">0{c.id}.</div>
              <div className="text-sm font-semibold text-slate-900 mt-1">
                {lang === 'ar' ? c.nameAr : c.name}
              </div>
              <div className="text-[11px] font-mono text-blue-700 mt-1.5">{c.signal}</div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {lang === 'ar' ? c.purposeAr : c.purposeEn}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
