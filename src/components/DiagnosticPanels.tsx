import React from 'react';
import type { SessionAnalysis } from '../engine/types';
import { REGIME_META, RHYTHM_LABELS, type Lang } from '../i18n/labels';

interface DiagnosticPanelsProps {
  analysis: SessionAnalysis;
  onJumpToTime: (t: number) => void;
  onSendMechanicToWhatIf: (mechanic: string) => void;
  lang: Lang;
}

export const DiagnosticPanels: React.FC<DiagnosticPanelsProps> = ({
  analysis,
  onJumpToTime,
  onSendMechanicToWhatIf,
  lang,
}) => {
  const {
    where_and_why_not_fun: painWindows,
    where_and_why_fun: peakWindows,
    top_memorable_moments: moments,
    telemetry_integrity: integrity,
    pareto_summary: pareto,
  } = analysis;

  const rhythmInfo = RHYTHM_LABELS[pareto.pacing_audit.rhythm_verdict];

  return (
    <div className="space-y-6">
      {/* Row 1: Counterfactual Pain & Peak Windows */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Where & Why NOT Fun */}
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'ar'
                ? 'أين ولماذا انخفضت المتعة (العزل السببي الدقيق)'
                : 'Where & Why Not Fun (Exact Counterfactual Ablation)'}
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {painWindows.length} {lang === 'ar' ? 'نوافذ ألم' : 'pain windows'}
            </span>
          </div>

          {painWindows.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              {lang === 'ar'
                ? 'لم يتم رصد نوافذ إحباط أو إرهاق حادة في هذه الجلسة.'
                : 'No acute pain, burnout, or unfair frustration windows detected in this session.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 mt-2">
              {painWindows.map((win) => {
                const meta = REGIME_META[win.regime];
                return (
                  <div key={win.rank} className="py-4 first:pt-2 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onJumpToTime(win.window_sec[0])}
                        className="text-left group"
                      >
                        <span className="text-xs font-mono text-slate-400 mr-2">#{win.rank}</span>
                        <span className="text-sm font-semibold group-hover:underline" style={{ color: meta.color }}>
                          {lang === 'ar' ? meta.labelAr : meta.label}
                        </span>
                        <span className="text-xs font-mono text-slate-500 ml-2 tabular-nums">
                          {win.window_sec[0].toFixed(1)}s – {win.window_sec[1].toFixed(1)}s · {win.zones.join(', ')}
                        </span>
                      </button>
                      <span className="text-sm font-mono font-semibold text-rose-700 tabular-nums">
                        avg F {win.avg_fun.toFixed(1)}
                      </span>
                    </div>

                    <div className="text-xs font-mono text-slate-500 mt-1 tabular-nums">
                      A={win.state_avg.A.toFixed(2)} · M={win.state_avg.M.toFixed(2)} · N={win.state_avg.N.toFixed(2)} · E={win.state_avg.E.toFixed(2)} · Clutch={win.state_avg.clutch.toFixed(2)}
                    </div>

                    {win.counterfactual_root_causes.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        <div className="text-[11px] font-medium text-slate-500">
                          {lang === 'ar' ? 'الأسباب الجذرية بالتجربة المعاكسة (ΔF):' : 'Counterfactual Root Causes (ΔF):'}
                        </div>
                        {win.counterfactual_root_causes.map((c, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-2 text-xs font-mono">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-slate-900 font-medium truncate">{c.mechanic}</span>
                              <span className="text-slate-400 truncate">({c.event_type})</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`tabular-nums font-semibold ${
                                  c.causal_delta_fun < 0 ? 'text-rose-700' : 'text-emerald-700'
                                }`}
                              >
                                {c.causal_delta_fun > 0 ? '+' : ''}
                                {c.causal_delta_fun.toFixed(2)} pts
                              </span>
                              {c.event_type !== 'CARRYOVER_FATIGUE' && c.causal_delta_fun < 0 && (
                                <button
                                  type="button"
                                  onClick={() => onSendMechanicToWhatIf(c.mechanic)}
                                  className="px-2 py-0.5 text-[11px] font-sans font-medium text-blue-700 hover:text-blue-900 border border-slate-200 rounded bg-slate-50 hover:bg-blue-50 transition-colors whitespace-nowrap"
                                >
                                  {lang === 'ar' ? 'اختبر إزالته' : 'Test What-If'}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {win.lever_hypotheses && win.lever_hypotheses.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100">
                        <div className="text-[11px] font-medium text-slate-500 mb-1">
                          {lang === 'ar' ? 'فرضيات التعديل التصميمي:' : 'Design Lever Hypotheses:'}
                        </div>
                        <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                          {win.lever_hypotheses.map((h, idx) => (
                            <li key={idx}>{h}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Where & Why Fun + Hippocampal Memorable Moments */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                {lang === 'ar'
                  ? 'أين ولماذا ارتفعت المتعة (ذروة التدفق والتوتر)'
                  : 'Where & Why Fun (Flow, Relief & Clutch Peaks)'}
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {peakWindows.length} {lang === 'ar' ? 'ذرى' : 'peak windows'}
              </span>
            </div>

            {peakWindows.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500">
                {lang === 'ar'
                  ? 'لم تتجاوز أي نافذة عتبة ذروة التدفق أو الانفراجة.'
                  : 'No Flow Peak, Breakthrough Relief, or Clutch Tension windows achieved.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 mt-2">
                {peakWindows.map((win) => {
                  const meta = REGIME_META[win.regime];
                  return (
                    <div key={win.rank} className="py-3 first:pt-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onJumpToTime(win.window_sec[0])}
                          className="text-left group"
                        >
                          <span className="text-xs font-mono text-slate-400 mr-2">#{win.rank}</span>
                          <span className="text-sm font-semibold group-hover:underline" style={{ color: meta.color }}>
                            {lang === 'ar' ? meta.labelAr : meta.label}
                          </span>
                          <span className="text-xs font-mono text-slate-500 ml-2 tabular-nums">
                            {win.window_sec[0].toFixed(1)}s – {win.window_sec[1].toFixed(1)}s · {win.zones.join(', ')}
                          </span>
                        </button>
                        <span className="text-sm font-mono font-semibold text-emerald-700 tabular-nums">
                          avg F {win.avg_fun.toFixed(1)}
                        </span>
                      </div>
                      {win.counterfactual_root_causes.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-slate-600">
                          {win.counterfactual_root_causes.map((c, idx) => (
                            <span key={idx}>
                              {c.mechanic}:{' '}
                              <span className="text-emerald-700 font-semibold">+{c.causal_delta_fun.toFixed(1)}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Hippocampal Top 3 Memorable Moments */}
          <div className="pt-4 border-t border-slate-200">
            <h4 className="text-xs font-semibold text-slate-900 mb-2.5">
              {lang === 'ar'
                ? 'أقوى 3 لحظات عالقة في الذاكرة (الوسم التشابكي في الحُصين)'
                : 'Top 3 Memorable Moments (Hippocampal Salience Tagging)'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {moments.map((m, idx) => {
                const valenceColor =
                  m.valence === 'POSITIVE_PEAK'
                    ? 'text-emerald-700'
                    : m.valence === 'NEGATIVE_SCAR'
                      ? 'text-rose-700'
                      : 'text-violet-700';
                const glyph = m.valence === 'POSITIVE_PEAK' ? '▲' : m.valence === 'NEGATIVE_SCAR' ? '✖' : '◆';
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onJumpToTime(m.t)}
                    className="text-left p-3 rounded-md border border-slate-200 hover:border-slate-400 bg-slate-50/50 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-semibold text-slate-900">M{idx + 1} · t={m.t.toFixed(1)}s</span>
                      <span className={`font-semibold ${valenceColor}`}>{glyph}</span>
                    </div>
                    <div className={`text-xs font-medium mt-1 ${valenceColor}`}>
                      {m.valence.replace('_', ' ')}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                      F={m.fun_at_moment.toFixed(1)} · Sal={m.salience.toFixed(2)} · {m.zone}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: Pacing Audit + Anti-Goodhart Sanity Auditor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
            {lang === 'ar' ? 'مدقق الإيقاع (دورات التوتر والارتياح)' : 'L4D Pacing Cycle Audit'}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4 font-mono tabular-nums">
            <div>
              <div className="text-[11px] font-sans text-slate-500">{lang === 'ar' ? 'الدورات المكتملة' : 'Cycles'}</div>
              <div className="text-xl font-semibold text-slate-900 mt-0.5">
                {pareto.pacing_audit.completed_tension_release_cycles}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-500">{lang === 'ar' ? 'أطول جفاف استشفاء' : 'Max Drought'}</div>
              <div className="text-xl font-semibold text-slate-900 mt-0.5">
                {pareto.pacing_audit.max_recovery_drought_sec.toFixed(1)}
                <span className="text-xs text-slate-400 ml-0.5">s</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-500">{lang === 'ar' ? 'نسبة الاستشفاء' : 'Rest Ratio'}</div>
              <div className="text-xl font-semibold text-slate-900 mt-0.5">
                {Math.round(pareto.pacing_audit.breathing_rest_ratio * 100)}%
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-500">{lang === 'ar' ? 'نسبة الإثارة العالية' : 'High Action'}</div>
              <div className="text-xl font-semibold text-slate-900 mt-0.5">
                {Math.round(pareto.pacing_audit.high_action_ratio * 100)}%
              </div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 text-xs flex items-center justify-between">
            <span className="text-slate-500">{lang === 'ar' ? 'حكم الإيقاع:' : 'Rhythm Verdict:'}</span>
            <span
              className={`font-mono font-semibold ${
                rhythmInfo.tone === 'good'
                  ? 'text-emerald-700'
                  : rhythmInfo.tone === 'bad'
                    ? 'text-rose-700'
                    : 'text-amber-700'
              }`}
            >
              {rhythmInfo.tone === 'good' ? '● ' : rhythmInfo.tone === 'bad' ? '✖ ' : '▲ '}
              {lang === 'ar' ? rhythmInfo.ar : rhythmInfo.en}
            </span>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-baseline justify-between pb-3 border-b border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900">
              {lang === 'ar' ? 'مدقق النزاهة المضاد لقانون جودهارت' : 'Anti-Goodhart Telemetry Integrity Auditor'}
            </h3>
            <span
              className={`text-xs font-mono font-semibold tabular-nums ${
                integrity.status === 'VALID'
                  ? 'text-emerald-700'
                  : integrity.status === 'SUSPECT'
                    ? 'text-rose-700'
                    : 'text-amber-700'
              }`}
            >
              {integrity.status === 'VALID' ? '● ' : integrity.status === 'SUSPECT' ? '✖ ' : '▲ '}
              {integrity.status} ({Math.round(integrity.confidence * 100)}%)
            </span>
          </div>
          {integrity.warnings.length === 0 ? (
            <p className="text-xs text-slate-600 mt-4 leading-relaxed">
              {lang === 'ar'
                ? 'لا توجد مؤشرات على تزوير النبضات المتكررة أو فك ارتباط المكافآت بمدخلات اللاعب أو فجوات القياس.'
                : 'Telemetry passed all integrity checks: continuous sampling cadence, organic close_call inter-event variance (CV >= 0.08), and action-outcome coupling.'}
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs font-mono text-rose-800">
              {integrity.warnings.map((w, idx) => (
                <li key={idx} className="p-2.5 rounded bg-rose-50 border border-rose-200">
                  ▲ {w}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
