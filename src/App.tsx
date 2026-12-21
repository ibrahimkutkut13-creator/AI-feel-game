import React, { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import { DEFAULT_WEIGHTS, FunSimulator, PERSONAS, PERSONA_ORDER } from './engine/funsim';
import { SCENARIOS } from './engine/scenarios';
import type {
  EngineWeights,
  EventRecord,
  PersonaKey,
  TelemetryRecord,
  WhatIfModification,
} from './engine/types';
import { PERSONA_LABELS, RHYTHM_LABELS, type Lang } from './i18n/labels';
import { NeuroChart } from './components/NeuroChart';
import { KenyonMatrix } from './components/KenyonMatrix';
import { DiagnosticPanels } from './components/DiagnosticPanels';
import { JsonlModal } from './components/JsonlModal';
import { WhatIfLab } from './components/WhatIfLab';
import { InvariantsView } from './components/InvariantsView';
import { CalibrationLab } from './components/CalibrationLab';
import { EnhanceLoopView } from './components/EnhanceLoopView';
import { EmbodiedFeelView } from './components/EmbodiedFeelView';

type TabKey = 'feel' | 'loop' | 'debugger' | 'whatif' | 'lab';

const STORAGE_WEIGHTS_KEY = 'funsim_v2_weights';

function loadSavedWeights(): EngineWeights {
  try {
    const raw = localStorage.getItem(STORAGE_WEIGHTS_KEY);
    if (!raw) return { ...DEFAULT_WEIGHTS };
    const parsed = JSON.parse(raw) as Partial<EngineWeights>;
    return { ...DEFAULT_WEIGHTS, ...parsed };
  } catch {
    return { ...DEFAULT_WEIGHTS };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('feel');
  const [labSubTab, setLabSubTab] = useState<'invariants' | 'calibration'>('invariants');
  const [lang, setLang] = useState<Lang>('en');
  const [scenarioKey, setScenarioKey] = useState<string>('toxic_injection');
  const [customSession, setCustomSession] = useState<{
    name: string;
    records: TelemetryRecord[];
  } | null>(null);
  const [primaryPersona, setPrimaryPersona] = useState<PersonaKey>('balanced');
  const [weights, setWeights] = useState<EngineWeights>(() => loadSavedWeights());
  const [selectedTime, setSelectedTime] = useState<number | null>(null);
  const [whatIfMods, setWhatIfMods] = useState<WhatIfModification[]>([
    { op: 'remove_mechanic', mechanic: 'toxic_spike' },
  ]);
  const [isJsonlOpen, setIsJsonlOpen] = useState(false);

  const activeScenario = useMemo(
    () => SCENARIOS.find((s) => s.key === scenarioKey) ?? SCENARIOS[0],
    [scenarioKey]
  );

  const activeRecords = useMemo(() => {
    if (customSession) return customSession.records;
    return activeScenario.build();
  }, [customSession, activeScenario]);

  const activeSessionName = customSession
    ? customSession.name
    : lang === 'ar'
      ? activeScenario.labelAr
      : activeScenario.label;

  const analysis = useMemo(() => {
    const sim = new FunSimulator(0.2, weights);
    return sim.analyzeSession(activeRecords, primaryPersona);
  }, [activeRecords, primaryPersona, weights]);

  const activeEvents = useMemo(
    () => activeRecords.filter((r): r is EventRecord => r.kind === 'event'),
    [activeRecords]
  );

  const isCustomWeights = useMemo(
    () =>
      Object.keys(DEFAULT_WEIGHTS).some(
        (k) =>
          Math.abs(
            weights[k as keyof EngineWeights] - DEFAULT_WEIGHTS[k as keyof EngineWeights]
          ) > 0.001
      ),
    [weights]
  );

  const handleApplyWeights = (next: EngineWeights) => {
    setWeights(next);
    try {
      localStorage.setItem(STORAGE_WEIGHTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleSelectScenario = (key: string) => {
    setCustomSession(null);
    setScenarioKey(key);
    setSelectedTime(null);
  };

  const handleLoadCustomJsonl = (records: TelemetryRecord[], name: string) => {
    setCustomSession({ name, records });
    setSelectedTime(null);
    setActiveTab('debugger');
  };

  const handleSendMechanicToWhatIf = (mechanic: string) => {
    setWhatIfMods([{ op: 'remove_mechanic', mechanic }]);
    setActiveTab('whatif');
  };

  const handleInspectFromInvariants = (key: string) => {
    handleSelectScenario(key);
    setActiveTab('debugger');
  };

  const handleLoadDiskSession = async (
    sessionId: string,
    targetTab: 'feel' | 'debugger' | 'whatif'
  ) => {
    try {
      const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { id: string; records: TelemetryRecord[] };
      if (Array.isArray(data.records) && data.records.length > 0) {
        setCustomSession({ name: `sessions/${data.id}.jsonl`, records: data.records });
        setSelectedTime(null);
        setActiveTab(targetTab);
      }
    } catch {
      // Ignore transient network errors
    }
  };

  const navItems: Array<{ key: TabKey; en: string; ar: string }> = [
    { key: 'feel', en: 'Embodied Feel', ar: 'الشعور الحي' },
    { key: 'loop', en: 'Enhance Loop', ar: 'حلقة التحسين' },
    { key: 'debugger', en: 'Debugger', ar: 'المُصحِّح' },
    { key: 'whatif', en: 'What-If & A/B', ar: 'المقارنة' },
    { key: 'lab', en: 'Tests & Calib', ar: 'الاختبارات' },
  ];

  const scores = analysis.pareto_summary.primary_scores;
  const pacing = analysis.pareto_summary.pacing_audit;
  const rhythm = RHYTHM_LABELS[pacing.rhythm_verdict];

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]"
    >
      {/* Strict 3-Zone Top Bar Contract: [Brand] — [5 single-line nav links on desktop] — [1 primary action] */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('feel')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            FunSim
          </button>

          {/* Zone 2: 5 clean single-line text navigation links (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6"
          >
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-blue-600 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {lang === 'ar' ? item.ar : item.en}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setIsJsonlOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'تحميل JSONL' : 'Load JSONL'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Row (non-sticky so sticky header stays well below 15% mobile height cap) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden bg-white border-b border-slate-200 px-4 flex items-center gap-4 overflow-x-auto"
      >
        {navItems.map((item) => {
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              aria-current={active ? 'page' : undefined}
              className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-blue-600 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {lang === 'ar' ? item.ar : item.en}
            </button>
          );
        })}
      </nav>

      {/* Workspace Sub-Toolbar (Language toggle, Active session context, Calibrated weights notice) */}
      <div className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-600">
            <span className="font-semibold text-slate-900">{activeSessionName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-500">
              {activeRecords.length} {lang === 'ar' ? 'سجل' : 'records'} ({activeEvents.length}{' '}
              {lang === 'ar' ? 'أحداث' : 'events'})
            </span>
            {isCustomWeights && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-blue-700 font-medium">
                  {lang === 'ar' ? 'أوزان معايرة مفعلة' : 'Calibrated weights active'}
                </span>
                <button
                  type="button"
                  onClick={() => handleApplyWeights({ ...DEFAULT_WEIGHTS })}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-900 underline"
                >
                  {lang === 'ar' ? 'إعادة ضبط' : 'Reset'}
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div
              className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('ar')}
                aria-pressed={lang === 'ar'}
                className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                  lang === 'ar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                العربية
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Stage */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'debugger' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Left Control & Parameter Column */}
            <aside className="xl:col-span-3 space-y-5">
              {/* Scenario Selector */}
              <section className="bg-white border border-slate-200 rounded-lg p-4">
                <h2 className="text-xs font-semibold text-slate-900 uppercase tracking-wider mb-2.5">
                  {lang === 'ar' ? 'السيناريوهات المرجعية' : 'Telemetry Scenarios'}
                </h2>
                <div className="space-y-1 max-h-[320px] overflow-y-auto pr-1">
                  {SCENARIOS.map((sc) => {
                    const selected = !customSession && scenarioKey === sc.key;
                    return (
                      <button
                        key={sc.key}
                        type="button"
                        onClick={() => handleSelectScenario(sc.key)}
                        className={`w-full text-left px-3 py-2 rounded-md text-xs transition-colors border ${
                          selected
                            ? 'bg-blue-50 border-blue-600 text-blue-950 font-semibold'
                            : 'bg-white border-transparent text-slate-700 hover:bg-slate-50 hover:border-slate-200'
                        }`}
                      >
                        <div className="truncate">{lang === 'ar' ? sc.labelAr : sc.label}</div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100 leading-relaxed">
                  {customSession
                    ? lang === 'ar'
                      ? `جلسة JSONL مخصصة محملة (${customSession.name}).`
                      : `Custom JSONL telemetry loaded (${customSession.name}).`
                    : lang === 'ar'
                      ? activeScenario.descriptionAr
                      : activeScenario.description}
                </p>
              </section>

              {/* Multi-Persona Sweep Selector */}
              <section className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="flex items-baseline justify-between mb-2.5">
                  <h2 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
                    {lang === 'ar' ? 'مسح الشخصيات الأربع' : 'Multi-Persona Sweep'}
                  </h2>
                  <span className="text-[11px] font-mono text-slate-400">F_rem</span>
                </div>
                <div className="space-y-1.5">
                  {PERSONA_ORDER.map((pk) => {
                    const score = analysis.pareto_summary.remembered_fun_by_persona[pk];
                    const selected = primaryPersona === pk;
                    return (
                      <button
                        key={pk}
                        type="button"
                        onClick={() => setPrimaryPersona(pk)}
                        aria-pressed={selected}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs border transition-colors ${
                          selected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <span className="font-medium">{PERSONA_LABELS[pk][lang]}</span>
                        <span className="font-mono font-semibold tabular-nums">{score.toFixed(1)}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 mt-3 leading-relaxed">
                  {lang === 'ar'
                    ? PERSONA_LABELS[primaryPersona].descAr
                    : PERSONA_LABELS[primaryPersona].descEn}
                </p>
              </section>

              {/* FlyBloom 128 Kenyon Cell Synaptic Matrix */}
              <KenyonMatrix weights={analysis.primary_simulation.kc_weights} lang={lang} />
            </aside>

            {/* Main Viewport Stage */}
            <div className="xl:col-span-9 space-y-6">
              {/* Top 4-Column Scientific KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                    {lang === 'ar' ? 'المتعة المتذكَّرة (Peak-End)' : 'Remembered Fun'}
                  </div>
                  <div
                    data-testid="kpi-remembered-fun"
                    className="text-3xl font-mono font-bold text-slate-900 tabular-nums mt-1"
                  >
                    {scores.remembered_fun_peak_end.toFixed(1)}
                    <span className="text-xs font-normal text-slate-400 ml-1">/100</span>
                  </div>
                  <div className="text-xs font-mono text-slate-500 tabular-nums mt-1">
                    mean {scores.mean_fun.toFixed(1)} · end {scores.end_window_fun.toFixed(1)}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                    {lang === 'ar' ? 'ذروة توتر اللحظة الحاسمة' : 'Peak Clutch Tension'}
                  </div>
                  <div className="text-3xl font-mono font-bold text-violet-700 tabular-nums mt-1">
                    {scores.peak_clutch_tension.toFixed(2)}
                    <span className="text-xs font-normal text-slate-400 ml-1">min(G,V)</span>
                  </div>
                  <div className="text-xs font-mono text-slate-500 tabular-nums mt-1">
                    p95 {scores.peak_p95.toFixed(1)} · p05 {scores.trough_p05.toFixed(1)}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                    {lang === 'ar' ? 'إيقاع التوتر والارتياح' : 'Pacing Rhythm'}
                  </div>
                  <div
                    className={`text-sm font-semibold mt-2 ${
                      rhythm.tone === 'good'
                        ? 'text-emerald-700'
                        : rhythm.tone === 'bad'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {rhythm.tone === 'good' ? '● ' : rhythm.tone === 'bad' ? '✖ ' : '▲ '}
                    {lang === 'ar' ? rhythm.ar : rhythm.en}
                  </div>
                  <div className="text-xs font-mono text-slate-500 tabular-nums mt-1.5">
                    {pacing.completed_tension_release_cycles} cycles · grad {scores.dynamic_gradient.toFixed(1)}/s
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                    {lang === 'ar' ? 'نزاهة القياس (Anti-Goodhart)' : 'Telemetry Integrity'}
                  </div>
                  <div
                    className={`text-sm font-mono font-semibold mt-2 ${
                      analysis.telemetry_integrity.status === 'VALID'
                        ? 'text-emerald-700'
                        : analysis.telemetry_integrity.status === 'SUSPECT'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {analysis.telemetry_integrity.status === 'VALID'
                      ? '● '
                      : analysis.telemetry_integrity.status === 'SUSPECT'
                        ? '✖ '
                        : '▲ '}
                    {analysis.telemetry_integrity.status}
                  </div>
                  <div className="text-xs font-mono text-slate-500 tabular-nums mt-1.5">
                    conf {Math.round(analysis.telemetry_integrity.confidence * 100)}% ·{' '}
                    {analysis.telemetry_integrity.warnings.length} warnings
                  </div>
                </div>
              </div>

              {/* Multi-Channel Neuro-Dynamical Chart */}
              <NeuroChart
                timeline={analysis.primary_simulation.timeline}
                segments={analysis.primary_simulation.segments}
                memorableMoments={analysis.top_memorable_moments}
                events={activeEvents}
                persona={PERSONAS[primaryPersona]}
                selectedTime={selectedTime}
                onSelectTime={setSelectedTime}
                lang={lang}
              />

              {/* Counterfactual Causal Diagnostics, Memorable Moments & Pacing */}
              <DiagnosticPanels
                analysis={analysis}
                onJumpToTime={(t) => setSelectedTime(t)}
                onSendMechanicToWhatIf={handleSendMechanicToWhatIf}
                lang={lang}
              />
            </div>
          </div>
        )}

        {activeTab === 'feel' && (
          <EmbodiedFeelView
            activeRecords={activeRecords}
            activeSessionName={activeSessionName}
            primaryPersona={primaryPersona}
            onChangePersona={setPrimaryPersona}
            onSelectScenario={handleSelectScenario}
            onLoadDiskSession={(id) => handleLoadDiskSession(id, 'feel')}
            weights={weights}
            lang={lang}
          />
        )}

        {activeTab === 'whatif' && (
          <WhatIfLab
            baselineRecords={activeRecords}
            baselineName={activeSessionName}
            primaryPersona={primaryPersona}
            weights={weights}
            initialMods={whatIfMods}
            onModsChange={setWhatIfMods}
            lang={lang}
          />
        )}

        {activeTab === 'lab' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLabSubTab('invariants')}
                  className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                    labSubTab === 'invariants'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                  }`}
                >
                  {lang === 'ar'
                    ? '20 اختبار صمود عصبي-حسي'
                    : '20 Neuro-Affective & Sensory Invariants'}
                </button>
                <button
                  type="button"
                  onClick={() => setLabSubTab('calibration')}
                  className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                    labSubTab === 'calibration'
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                  }`}
                >
                  {lang === 'ar' ? 'معايرة 2-AFC (Bradley-Terry)' : '2-AFC Calibration'}
                </button>
              </div>
              <span className="text-xs font-mono text-slate-500">
                {lang === 'ar'
                  ? 'التحقق العلمي من 8 دوائر عصبية-شعورية وحسية ومعايرة الأوزان'
                  : '8-Circuit Verification Suite & Human Preference Calibration'}
              </span>
            </div>

            {labSubTab === 'invariants' ? (
              <InvariantsView
                weights={weights}
                onInspectScenario={handleInspectFromInvariants}
                lang={lang}
              />
            ) : (
              <CalibrationLab
                activeWeights={weights}
                onApplyWeights={handleApplyWeights}
                primaryPersona={primaryPersona}
                lang={lang}
              />
            )}
          </div>
        )}

        {activeTab === 'loop' && (
          <EnhanceLoopView
            activeRecords={activeRecords}
            onEmbodyDiskSession={(id) => handleLoadDiskSession(id, 'feel')}
            onInspectDiskSession={(id) => handleLoadDiskSession(id, 'debugger')}
            onCompareInWhatIf={(id) => handleLoadDiskSession(id, 'whatif')}
            lang={lang}
          />
        )}
      </main>

      {/* Quiet Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>FunSim v4.0 · 8-Circuit Neuro-Dynamical, SomaEngine &amp; Multisensory Craft Core</span>
          <span className="font-mono">
            FlyBloom · Basal Ganglia · LC-NE · Active Inference -dFE/dt · Damasio Markers · Circuit #8 Sensory Juice
          </span>
        </div>
      </footer>

      <JsonlModal
        isOpen={isJsonlOpen}
        onClose={() => setIsJsonlOpen(false)}
        currentRecords={activeRecords}
        onLoadRecords={handleLoadCustomJsonl}
        lang={lang}
      />
    </div>
  );
}
