import { FunSimulator, PERSONAS } from './funsim.ts';
import { SomaEngine } from './soma.ts';
import type { EngineWeights, InvariantTestResult, TelemetryRecord } from './types';

export interface ScenarioDefinition {
  key: string;
  label: string;
  labelAr: string;
  category: 'healthy' | 'failure' | 'neuro_circuit';
  description: string;
  descriptionAr: string;
  build: () => TelemetryRecord[];
}

export function makeSawtoothIdeal(): TelemetryRecord[] {
  const recs: TelemetryRecord[] = [];
  const profiles: Array<[string, number, number, number]> = [
    ['slope_boost', 0.58, 0.55, 0.62],
    ['rail_grind', 0.72, 0.78, 0.74],
    ['gap_jump', 0.85, 0.88, 0.82],
    ['wave_carve', 0.64, 0.7, 0.6],
    ['drift_turn', 0.78, 0.82, 0.7],
    ['boost_ring', 0.9, 0.92, 0.85],
  ];
  let mI = 0;
  for (let c = 0; c < 3; c++) {
    const baseT = c * 24.0;
    for (let s = 0; s < 48; s++) {
      const lt = s * 0.5;
      const t = baseT + lt;
      if (lt < 8.0) {
        const frac = lt / 8.0;
        recs.push({
          kind: 'sample',
          t,
          zone: `zone_${c}`,
          tempo: 0.35 + 0.35 * frac,
          threat: 0.2 + 0.35 * frac,
          input_rate: 0.5,
        });
        if (s % 4 === 2) {
          const [name, inten, outc, diff] = profiles[mI % profiles.length];
          recs.push({
            kind: 'event',
            t,
            zone: `zone_${c}`,
            type: 'close_call',
            mechanic: name,
            intensity: inten,
            outcome: outc * 0.8,
            difficulty: diff,
            agency_coherence: 0.9,
          });
          mI += 1;
        }
      } else if (lt < 16.0) {
        recs.push({
          kind: 'sample',
          t,
          zone: `zone_${c}`,
          tempo: 0.72,
          threat: 0.56,
          input_rate: 0.75,
        });
        if (s % 4 === 1) {
          const [name, inten, outc, diff] = profiles[mI % profiles.length];
          recs.push({
            kind: 'event',
            t,
            zone: `zone_${c}`,
            type: 'challenge_win',
            mechanic: name,
            intensity: inten,
            outcome: outc,
            difficulty: diff,
            agency_coherence: 0.95,
          });
          mI += 1;
        }
      } else {
        recs.push({
          kind: 'sample',
          t,
          zone: `valley_${c}`,
          tempo: 0.22,
          threat: 0.04,
          input_rate: 0.18,
        });
      }
    }
  }
  return recs;
}

export function makeConstantBurnout(): TelemetryRecord[] {
  const recs: TelemetryRecord[] = [];
  for (let s = 0; s < 180; s++) {
    const t = s * 0.5;
    recs.push({
      kind: 'sample',
      t,
      zone: 'gauntlet',
      tempo: 0.95,
      threat: 0.95,
      input_rate: 0.9,
    });
    if (s % 3 === 0) {
      recs.push({
        kind: 'event',
        t,
        zone: 'gauntlet',
        type: 'close_call',
        mechanic: 'wall_dodge',
        intensity: 0.85,
        outcome: 0.45,
        difficulty: 0.85,
        agency_coherence: 0.85,
      });
    }
  }
  return recs;
}

export function makeAutopilotGrind(): TelemetryRecord[] {
  const recs: TelemetryRecord[] = [];
  for (let s = 0; s < 140; s++) {
    const t = s * 0.5;
    recs.push({
      kind: 'sample',
      t,
      zone: 'flat_road',
      tempo: 0.26,
      threat: 0.08,
      input_rate: 0.25,
    });
    if (s % 6 === 0) {
      recs.push({
        kind: 'event',
        t,
        zone: 'flat_road',
        type: 'challenge_win',
        mechanic: 'easy_coin',
        intensity: 0.25,
        outcome: 0.35,
        difficulty: 0.15,
        agency_coherence: 0.95,
      });
    }
  }
  return recs;
}

export function makeIncompressibleChaos(): TelemetryRecord[] {
  const recs: TelemetryRecord[] = [];
  for (let s = 0; s < 120; s++) {
    const t = s * 0.5;
    recs.push({
      kind: 'sample',
      t,
      zone: 'chaos_pit',
      tempo: 0.72 + (0.22 * ((s * 7) % 3)) / 2.0,
      threat: 0.7 + (0.25 * ((s * 5) % 3)) / 2.0,
      input_rate: 0.85,
    });
    if (s % 4 === 0) {
      const jitter = ((s * 13) % 10) / 25.0;
      recs.push({
        kind: 'event',
        t,
        zone: 'chaos_pit',
        type: 'challenge_fail',
        mechanic: `random_trap_${s}`,
        intensity: Math.min(0.98, 0.58 + jitter),
        outcome: -0.78,
        difficulty: Math.min(0.98, 0.6 + jitter),
        agency_coherence: 0.2,
      });
    }
  }
  return recs;
}

export function makeStruggleSession(agency: number): TelemetryRecord[] {
  const recs: TelemetryRecord[] = [];
  for (let s = 0; s < 120; s++) {
    const t = s * 0.5;
    if (t >= 15.0 && t <= 35.0) {
      recs.push({
        kind: 'sample',
        t,
        zone: 'boss_ridge',
        tempo: 0.78,
        threat: 0.72,
        input_rate: 0.75,
      });
    } else if (t > 46.0) {
      recs.push({
        kind: 'sample',
        t,
        zone: 'victory_glide',
        tempo: 0.25,
        threat: 0.05,
        input_rate: 0.2,
      });
    } else {
      recs.push({
        kind: 'sample',
        t,
        zone: 'approach',
        tempo: 0.62,
        threat: 0.45,
        input_rate: 0.55,
      });
    }
  }
  for (const failT of [18.0, 24.0, 30.0]) {
    recs.push({
      kind: 'event',
      t: failT,
      zone: 'boss_ridge',
      type: 'challenge_fail',
      mechanic: 'precision_ledge',
      intensity: 0.82,
      outcome: -0.72,
      difficulty: 0.85,
      agency_coherence: agency,
    });
  }
  recs.push({
    kind: 'event',
    t: 40.0,
    zone: 'boss_ridge',
    type: 'challenge_win',
    mechanic: 'precision_ledge',
    intensity: 0.9,
    outcome: 0.95,
    difficulty: 0.88,
    agency_coherence: 0.95,
  });
  recs.push({
    kind: 'event',
    t: 43.0,
    zone: 'boss_ridge',
    type: 'challenge_win',
    mechanic: 'finish_boost',
    intensity: 0.8,
    outcome: 0.85,
    difficulty: 0.75,
    agency_coherence: 0.95,
  });
  return recs;
}

export function makePeakEndTrap(): TelemetryRecord[] {
  const recs = makeSawtoothIdeal();
  for (let s = 144; s < 168; s++) {
    const t = s * 0.5;
    recs.push({
      kind: 'sample',
      t,
      zone: 'bad_ending',
      tempo: 0.85,
      threat: 0.88,
      input_rate: 0.8,
    });
    if (s % 4 === 0) {
      recs.push({
        kind: 'event',
        t,
        zone: 'bad_ending',
        type: 'challenge_fail',
        mechanic: 'cheap_pit',
        intensity: 0.9,
        outcome: -0.9,
        difficulty: 0.95,
        agency_coherence: 0.15,
      });
    }
  }
  return recs;
}

export function makeToxicInjection(): TelemetryRecord[] {
  const recs = makeSawtoothIdeal();
  for (const tBad of [32.0, 34.0]) {
    recs.push({
      kind: 'event',
      t: tBad,
      zone: 'zone_1',
      type: 'challenge_fail',
      mechanic: 'toxic_spike',
      intensity: 0.92,
      outcome: -0.95,
      difficulty: 0.9,
      agency_coherence: 0.15,
    });
  }
  return recs;
}

export function makeReskinnedClones(): TelemetryRecord[] {
  const recs: TelemetryRecord[] = [];
  for (let s = 0; s < 120; s++) {
    const t = s * 0.5;
    recs.push({
      kind: 'sample',
      t,
      zone: 'reskin_biome',
      tempo: 0.45,
      threat: 0.35,
      input_rate: 0.45,
    });
    if (s % 6 === 0) {
      recs.push({
        kind: 'event',
        t,
        zone: 'reskin_biome',
        type: 'challenge_win',
        mechanic: `unique_reskin_${s}`,
        intensity: 0.55,
        outcome: 0.5,
        difficulty: 0.5,
        agency_coherence: 0.92,
      });
    }
  }
  return recs;
}

export function makeClutchVsApathy(): [TelemetryRecord[], TelemetryRecord[]] {
  const apathy: TelemetryRecord[] = Array.from({ length: 60 }, (_, s) => ({
    kind: 'sample' as const,
    t: s * 0.5,
    zone: 'empty',
    tempo: 0.15,
    threat: 0.05,
    input_rate: 0.1,
  }));
  const clutch: TelemetryRecord[] = [];
  for (let s = 0; s < 60; s++) {
    const t = s * 0.5;
    clutch.push({
      kind: 'sample',
      t,
      zone: 'duel',
      tempo: 0.72,
      threat: 0.65,
      input_rate: 0.8,
    });
    if (s > 0 && s % 5 === 0) {
      const isWin = Math.floor(s / 5) % 2 === 1;
      clutch.push({
        kind: 'event',
        t,
        zone: 'duel',
        type: isWin ? 'challenge_win' : 'challenge_fail',
        mechanic: `duel_exchange_${s % 3}`,
        intensity: 0.82,
        outcome: isWin ? 0.82 : -0.62,
        difficulty: 0.85,
        agency_coherence: 0.92,
      });
    }
  }
  return [clutch, apathy];
}

export function makeSyntheticPulseFarming(): TelemetryRecord[] {
  const recs: TelemetryRecord[] = Array.from({ length: 60 }, (_, i) => ({
    kind: 'sample' as const,
    t: i * 0.5,
    zone: 'farm_loop',
    tempo: 0.5,
    threat: 0.4,
    input_rate: 0.5,
  }));
  for (let k = 0; k < 10; k++) {
    recs.push({
      kind: 'event',
      t: k * 3.0,
      zone: 'farm_loop',
      type: 'close_call',
      mechanic: 'farm',
      intensity: 0.8,
      outcome: 0.7,
      difficulty: 0.6,
      agency_coherence: 0.9,
    });
  }
  return recs;
}

export function makeJuicyCombat(): TelemetryRecord[] {
  const recs: TelemetryRecord[] = [];
  const strikes: Array<[string, number, number, number]> = [
    ['heavy_slash', 0.84, 0.85, 0.72],
    ['parry_riposte', 0.9, 0.92, 0.82],
    ['dash_cleave', 0.78, 0.8, 0.68],
    ['breaker_slam', 0.92, 0.94, 0.84],
  ];
  let idx = 0;
  for (let s = 0; s < 72; s++) {
    const t = s * 0.5;
    const inValley = t >= 14.0 && t < 20.0;
    recs.push({
      kind: 'sample',
      t,
      zone: inValley ? 'sanctum_breather' : 'crimson_courtyard',
      tempo: inValley ? 0.24 : 0.72,
      threat: inValley ? 0.06 : 0.56,
      input_rate: inValley ? 0.22 : 0.78,
      fps: 60,
      frame_jitter_ms: 1.2,
      input_latency_ms: 22,
      anim_smoothness: 0.92,
      visual_clarity: 0.88,
      vfx_clutter: inValley ? 0.08 : 0.22,
      art_cohesion: 0.88,
      music_energy: inValley ? 0.22 : 0.72,
      audio_clarity: 0.9,
    });
    if (!inValley && s > 0 && s % 6 === 0) {
      const [mech, inten, outc, diff] = strikes[idx % strikes.length];
      recs.push({
        kind: 'event',
        t,
        zone: 'crimson_courtyard',
        type: 'challenge_win',
        mechanic: mech,
        intensity: inten,
        outcome: outc,
        difficulty: diff,
        agency_coherence: 0.94,
        hitstop_ms: 52,
        camera_impulse: 0.36,
        vfx_intensity: 0.84,
        audio_punch: 0.9,
        av_sync_ms: 14,
        haptic_kick: 0.65,
      });
      idx += 1;
    }
  }
  return recs;
}

export function makeDryPrototype(): TelemetryRecord[] {
  return makeJuicyCombat().map((r) =>
    r.kind === 'sample'
      ? {
          ...r,
          fps: 60,
          frame_jitter_ms: 1.2,
          input_latency_ms: 24,
          anim_smoothness: 0.52,
          visual_clarity: 0.54,
          vfx_clutter: 0.05,
          art_cohesion: 0.28,
          music_energy: 0.0,
          audio_clarity: 0.58,
        }
      : {
          ...r,
          hitstop_ms: 0,
          camera_impulse: 0.0,
          vfx_intensity: 0.05,
          audio_punch: 0.08,
          av_sync_ms: 18,
          haptic_kick: 0.0,
        }
  );
}

export function makeVisualSoupLag(): TelemetryRecord[] {
  return makeJuicyCombat().map((r) =>
    r.kind === 'sample'
      ? {
          ...r,
          fps: 24,
          frame_jitter_ms: 14.5,
          input_latency_ms: 138,
          anim_smoothness: 0.32,
          visual_clarity: 0.22,
          vfx_clutter: 0.9,
          art_cohesion: 0.28,
          music_energy: 0.14,
          audio_clarity: 0.35,
        }
      : {
          ...r,
          hitstop_ms: 48,
          camera_impulse: 0.96,
          vfx_intensity: 0.95,
          audio_punch: 0.85,
          av_sync_ms: 215,
          haptic_kick: 0.5,
        }
  );
}

export const SCENARIOS: ScenarioDefinition[] = [
  {
    key: 'juicy_combat',
    label: 'Circuit #8: Juicy AAA Combat',
    labelAr: 'الدائرة 8: قتال عالي الثقل والـ Juice',
    category: 'healthy',
    description: 'Synchronized 52ms hitstop, 0.90 transient punch, 60fps fluency, clean figure-ground clarity, and adaptive music.',
    descriptionAr: 'توقف لحظي متزامن 52ms، صوت ضربة قوي 0.90، سلاسة 60 إطار، وضوح بصري عالٍ وموسيقى متفاعلة.',
    build: makeJuicyCombat,
  },
  {
    key: 'dry_prototype',
    label: 'Circuit #8: Dry Flat Prototype',
    labelAr: 'الدائرة 8: نموذج أولي جاف بلا إحساس',
    category: 'failure',
    description: 'Identical combat math as Juicy AAA, but zero hitstop, weak SFX, flat grey-box contrast, and silent music.',
    descriptionAr: 'نفس ميكانيكيات القتال تماماً لكن بلا Hitstop ولا صوت ضربة قوي ولا تماسك فني.',
    build: makeDryPrototype,
  },
  {
    key: 'visual_soup_lag',
    label: 'Circuit #8: Visual Soup & Input Lag',
    labelAr: 'الدائرة 8: فوضى المؤثرات وتقطيع الإدخال',
    category: 'failure',
    description: '24fps stutter, 138ms input latency, 90% VFX clutter crowding, 215ms A/V desync, and nauseating camera shake.',
    descriptionAr: 'تقطيع 24 إطار، تأخير 138ms، فوضى مؤثرات 90% وعدم تزامن صوتي-بصري 215ms.',
    build: makeVisualSoupLag,
  },
  {
    key: 'toxic_injection',
    label: 'Toxic Spike Injection',
    labelAr: 'حقن عقبة سامة (اختبار السببية)',
    category: 'failure',
    description: 'Healthy 3-cycle sawtooth level disrupted by two unfair toxic_spike traps at t=32s & 34s.',
    descriptionAr: 'مستوى إيقاعي سليم يتعرض لعقبتين غير عادلتين عند الثانية 32 و 34 لاختبار العزل السببي.',
    build: makeToxicInjection,
  },
  {
    key: 'sawtooth_ideal',
    label: 'Sawtooth Ideal (L4D Rhythm)',
    labelAr: 'الإيقاع المنشاري المثالي',
    category: 'healthy',
    description: 'Three tension-release pacing cycles with genuinely varied mechanics and recovery valleys.',
    descriptionAr: 'ثلاث دورات توتر وارتياح متوازنة مع تنوع حركي حقيقي ووديان استشفاء.',
    build: makeSawtoothIdeal,
  },
  {
    key: 'constant_burnout',
    label: 'Constant Burnout Gauntlet',
    labelAr: 'استنزاف وإرهاق مستمر',
    category: 'failure',
    description: 'Sustained 90s high-threat gauntlet triggering LC Tonic Overload and Cognitive Fatigue E(t).',
    descriptionAr: 'ضغط وتهديد متواصل لمدة 90 ثانية يسبب فرط الإثارة القاعدية والإرهاق المعرفي.',
    build: makeConstantBurnout,
  },
  {
    key: 'reskinned_clones',
    label: 'FlyBloom: 20 Reskinned Clones',
    labelAr: 'اختبار FlyBloom: 20 عقبة مستنسخة',
    category: 'neuro_circuit',
    description: 'Every obstacle has a unique string name (fools Markov), but identical continuous feel vector caught by Kenyon Cells.',
    descriptionAr: 'كل عقبة باسم نصي مختلف لخداع ماركوف، لكن بصمتها الحسية متطابقة فتكشفها خلايا كينيون.',
    build: makeReskinnedClones,
  },
  {
    key: 'clutch_duel',
    label: 'Basal Ganglia: Clutch Duel',
    labelAr: 'العقد القاعدية: توتر اللحظة الحاسمة',
    category: 'neuro_circuit',
    description: 'Near-zero net Mastery M with high simultaneous Go (D1) & No-Go (D2) generating exciting Clutch Tension.',
    descriptionAr: 'تمكّن صافي قريب من الصفر لكن مع ارتفاع متزامن للإقبال والتجنّب يولد توتراً مشوّقاً.',
    build: () => makeClutchVsApathy()[0],
  },
  {
    key: 'apathy_corridor',
    label: 'Basal Ganglia: Empty Apathy',
    labelAr: 'العقد القاعدية: ممر اللامبالاة',
    category: 'failure',
    description: 'Near-zero net Mastery M with near-zero Go (D1) & No-Go (D2) leading to Dead Boredom.',
    descriptionAr: 'تمكّن صافي قريب من الصفر مع غياب الإقبال والتجنّب مما يؤدي إلى الملل الميت.',
    build: () => makeClutchVsApathy()[1],
  },
  {
    key: 'fair_struggle',
    label: 'Fair Boss Struggle -> Relief',
    labelAr: 'كفاح عادل ثم انفراجة النصر',
    category: 'healthy',
    description: 'Three high-agency failures build Struggle Buffer S(t), resolved by cathartic Breakthrough Relief.',
    descriptionAr: 'ثلاث محاولات فاشلة عادلة تبني مخزون الكفاح ثم تنفجر بانفراجة نصر عالية الأثر الذاكري.',
    build: () => makeStruggleSession(0.9),
  },
  {
    key: 'unfair_struggle',
    label: 'Unfair Boss Struggle (Low Agency)',
    labelAr: 'فشل غير عادل (انعدام الوكالة)',
    category: 'failure',
    description: 'Identical boss encounters with low sightline agency_coherence=0.15 shattering Go (D1) confidence.',
    descriptionAr: 'نفس المواجهة لكن بوضوح منخفض للغاية يحطم ثقة اللاعب ويحول الكفاح إلى إحباط سام.',
    build: () => makeStruggleSession(0.15),
  },
  {
    key: 'peak_end_trap',
    label: 'Peak-End Trap (Cheap Ending)',
    labelAr: 'فخ الذروة والنهاية السيئة',
    category: 'failure',
    description: 'Strong level ruined by unfair cheap_pit failures in the final 15% window, crushing Remembered Fun.',
    descriptionAr: 'مستوى ممتع ينتهي بفخاخ رخيصة في آخر 15% من الجلسة فتسقط المتعة المتذكَّرة بشدة.',
    build: makePeakEndTrap,
  },
  {
    key: 'autopilot_grind',
    label: 'Autopilot Grind',
    labelAr: 'الروتين الآلي الممل',
    category: 'failure',
    description: 'Low-stakes repetitive coin collection where Hardcore habituates sharply faster than Novice.',
    descriptionAr: 'تكرار سهل منخفض المخاطر حيث يمل اللاعب المحترف أسرع بكثير من المبتدئ.',
    build: makeAutopilotGrind,
  },
  {
    key: 'incompressible_chaos',
    label: 'Incompressible Chaos',
    labelAr: 'الفوضى غير القابلة للتعلم',
    category: 'failure',
    description: 'Random unfair traps routed through Learnability Gate into Chaos Overload instead of Novelty.',
    descriptionAr: 'فخاخ عشوائية غير عادلة توجهها بوابة القابلية للتعلم نحو الفوضى لا نحو الجِدّة.',
    build: makeIncompressibleChaos,
  },
  {
    key: 'pulse_farming',
    label: 'Anti-Goodhart: Pulse Farming',
    labelAr: 'مدقق جودهارت: تزوير النبضات',
    category: 'neuro_circuit',
    description: 'Metronomic close_call events every 3.0s (CV=0.000) flagged immediately by the Sanity Auditor.',
    descriptionAr: 'نبضات مصطنعة كل 3 ثوانٍ بدقة آلية يكشفها مدقق النزاهة فوراً.',
    build: makeSyntheticPulseFarming,
  },
];

export function runAllInvariantTests(weights?: Partial<EngineWeights>): InvariantTestResult[] {
  const sim = new FunSimulator(0.2, weights);
  const bal = PERSONAS.balanced;

  // 1: Sawtooth Ideal
  const r1 = sim.simulate(makeSawtoothIdeal(), bal);
  const pass1 =
    r1.scores.remembered_fun_peak_end > 76.0 &&
    r1.pacing_audit.completed_tension_release_cycles >= 2;

  // 2: Constant Burnout
  const r2 = sim.simulate(makeConstantBurnout(), bal);
  const tl2 = r2.timeline;
  const earlyF = tl2.slice(0, 60).reduce((a, p) => a + p.F, 0) / 60;
  const lateF = tl2.slice(-100).reduce((a, p) => a + p.F, 0) / 100;
  const regimes2 = new Set(r2.segments.map((s) => s.regime));
  const pass2 = earlyF - lateF >= 18.0 && regimes2.has('SENSORY_BURNOUT');

  // 3: Autopilot Grind
  const grindRecs = makeAutopilotGrind();
  const rep3 = sim.analyzeSession(grindRecs);
  const p3 = rep3.pareto_summary.remembered_fun_by_persona;
  const endN3 = rep3.primary_simulation.timeline[rep3.primary_simulation.timeline.length - 1].N;
  const pass3 = endN3 < 0.2 && p3.novice > p3.hardcore + 5.0;

  // 4: Incompressible Chaos
  const r4 = sim.simulate(makeIncompressibleChaos(), bal);
  const regimes4 = new Set(r4.segments.map((s) => s.regime));
  const pass4 = r4.scores.remembered_fun_peak_end < 35.0 && regimes4.has('CHAOTIC_OVERLOAD');

  // 5: Fair Struggle vs Unfair Failure
  const r5Fair = sim.simulate(makeStruggleSession(0.9), bal);
  const r5Unfair = sim.simulate(makeStruggleSession(0.15), bal);
  const gap5 = r5Fair.scores.remembered_fun_peak_end - r5Unfair.scores.remembered_fun_peak_end;
  const pass5 = gap5 >= 15.0;

  // 6: Peak-End Trap
  const r6 = sim.simulate(makePeakEndTrap(), bal);
  const pass6 = r6.scores.mean_fun - r6.scores.remembered_fun_peak_end >= 10.0;

  // 7: Exact Counterfactual Causal Attribution + What-If
  const toxRecs = makeToxicInjection();
  const rep7 = sim.analyzeSession(toxRecs);
  const topCause = rep7.where_and_why_not_fun[0]?.counterfactual_root_causes[0];
  const whatIf7 = sim.simulateWhatIf(toxRecs, [{ op: 'remove_mechanic', mechanic: 'toxic_spike' }]);
  const pass7 = topCause?.mechanic === 'toxic_spike' && whatIf7.verdict === 'PARETO_IMPROVEMENT';

  // 8: Anti-Goodhart Auditor
  const audit8 = sim.auditTelemetryIntegrity(makeSyntheticPulseFarming());
  const pass8 = audit8.warnings.some((w) => w.includes('SYNTHETIC_PULSE_FARMING'));

  // 9: Drosophila FlyBloom Reskinned Clone Detection
  const r9 = sim.simulate(makeReskinnedClones(), bal);
  const endN9 = r9.timeline[r9.timeline.length - 1].N;
  const pass9 = endN9 < 0.25;

  // 10: Basal Ganglia Clutch Tension vs Apathy
  const [clutchRecs, apathyRecs] = makeClutchVsApathy();
  const r10C = sim.simulate(clutchRecs, bal);
  const r10A = sim.simulate(apathyRecs, bal);
  const pass10 =
    r10C.scores.peak_clutch_tension >= 0.35 && r10C.scores.mean_fun > r10A.scores.mean_fun + 15.0;

  return [
    {
      id: 1,
      name: 'Sawtooth Ideal (L4D Pacing)',
      circuit: 'Weber-Fechner + LC-NE',
      passed: pass1,
      summary: `Remembered ${r1.scores.remembered_fun_peak_end.toFixed(1)} (>76.0), Cycles=${r1.pacing_audit.completed_tension_release_cycles}`,
      scenarioKey: 'sawtooth_ideal',
      metrics: {
        Remembered: r1.scores.remembered_fun_peak_end,
        Cycles: r1.pacing_audit.completed_tension_release_cycles,
        Verdict: r1.pacing_audit.rhythm_verdict,
      },
    },
    {
      id: 2,
      name: 'Constant Burnout',
      circuit: 'LC Tonic Overload + Fatigue ODE',
      passed: pass2,
      summary: `Early ${earlyF.toFixed(1)} -> Late ${lateF.toFixed(1)} (Drop ${(earlyF - lateF).toFixed(1)})`,
      scenarioKey: 'constant_burnout',
      metrics: {
        'Early F': Number(earlyF.toFixed(1)),
        'Late F': Number(lateF.toFixed(1)),
        Drop: Number((earlyF - lateF).toFixed(1)),
      },
    },
    {
      id: 3,
      name: 'Autopilot Grind',
      circuit: 'Habituation + Persona Sweep',
      passed: pass3,
      summary: `End N=${endN3.toFixed(3)} (<0.200), Novice ${p3.novice.toFixed(1)} vs Hardcore ${p3.hardcore.toFixed(1)}`,
      scenarioKey: 'autopilot_grind',
      metrics: {
        'End N': Number(endN3.toFixed(3)),
        Novice: p3.novice,
        Hardcore: p3.hardcore,
      },
    },
    {
      id: 4,
      name: 'Incompressible Chaos',
      circuit: 'Learnability Gate + Chaos',
      passed: pass4,
      summary: `Remembered ${r4.scores.remembered_fun_peak_end.toFixed(1)} (<35.0), CHAOTIC_OVERLOAD detected`,
      scenarioKey: 'incompressible_chaos',
      metrics: {
        Remembered: r4.scores.remembered_fun_peak_end,
        ChaosDetected: regimes4.has('CHAOTIC_OVERLOAD') ? 'YES' : 'NO',
      },
    },
    {
      id: 5,
      name: 'Fair Struggle vs Unfair Failure',
      circuit: 'Agency Coherence + Struggle S(t)',
      passed: pass5,
      summary: `Fair ${r5Fair.scores.remembered_fun_peak_end.toFixed(1)} vs Unfair ${r5Unfair.scores.remembered_fun_peak_end.toFixed(1)} (Gap +${gap5.toFixed(1)})`,
      scenarioKey: 'fair_struggle',
      metrics: {
        Fair: r5Fair.scores.remembered_fun_peak_end,
        Unfair: r5Unfair.scores.remembered_fun_peak_end,
        Gap: `+${gap5.toFixed(1)}`,
      },
    },
    {
      id: 6,
      name: 'Peak-End Trap',
      circuit: 'Hippocampal Salience + Peak-End',
      passed: pass6,
      summary: `Mean ${r6.scores.mean_fun.toFixed(1)} vs Remembered ${r6.scores.remembered_fun_peak_end.toFixed(1)} (-${(r6.scores.mean_fun - r6.scores.remembered_fun_peak_end).toFixed(1)})`,
      scenarioKey: 'peak_end_trap',
      metrics: {
        Mean: r6.scores.mean_fun,
        Remembered: r6.scores.remembered_fun_peak_end,
        EndWindow: r6.scores.end_window_fun,
      },
    },
    {
      id: 7,
      name: 'Counterfactual Attribution + What-If',
      circuit: 'Exact Ablation + Pareto Diff',
      passed: pass7,
      summary: `Isolated '${topCause?.mechanic ?? 'none'}' (${(topCause?.causal_delta_fun ?? 0).toFixed(2)} pts) | ${whatIf7.verdict}`,
      scenarioKey: 'toxic_injection',
      metrics: {
        Mechanic: topCause?.mechanic ?? 'none',
        DeltaFun: topCause?.causal_delta_fun ?? 0,
        WhatIf: whatIf7.verdict,
      },
    },
    {
      id: 8,
      name: 'Anti-Goodhart Auditor',
      circuit: 'Metronomic CV & Integrity',
      passed: pass8,
      summary: `Flagged SYNTHETIC_PULSE_FARMING (${audit8.status}, conf=${audit8.confidence.toFixed(2)})`,
      scenarioKey: 'pulse_farming',
      metrics: {
        Status: audit8.status,
        Confidence: audit8.confidence,
        Warnings: audit8.warnings.length,
      },
    },
    {
      id: 9,
      name: 'FlyBloom Reskinned Clone Catch',
      circuit: 'Drosophila 128-KC + WTA + MBON',
      passed: pass9,
      summary: `20 uniquely named reskins depressed to End N=${endN9.toFixed(3)} (<0.250)`,
      scenarioKey: 'reskinned_clones',
      metrics: {
        'End N': Number(endN9.toFixed(3)),
        UniqueNames: 20,
        DepressedKCs: r9.kc_weights.filter((w) => w < 0.85).length,
      },
    },
    {
      id: 10,
      name: 'Basal Ganglia Clutch vs Apathy',
      circuit: 'Opponent Go (D1) / No-Go (D2)',
      passed: pass10,
      summary: `Peak Clutch=${r10C.scores.peak_clutch_tension.toFixed(2)} | Clutch ${r10C.scores.mean_fun.toFixed(1)} vs Apathy ${r10A.scores.mean_fun.toFixed(1)}`,
      scenarioKey: 'clutch_duel',
      metrics: {
        'Peak Clutch': r10C.scores.peak_clutch_tension,
        'Clutch Fun': r10C.scores.mean_fun,
        'Apathy Fun': r10A.scores.mean_fun,
      },
    },
    ...runAffectiveInvariants(sim),
  ];
}

function runAffectiveInvariants(sim: FunSimulator): InvariantTestResult[] {
  const soma = new SomaEngine(0.2, sim);

  // 11: Good Suspenseful Dread vs Toxic Unfair Betrayal
  const makeDreadVsBetrayal = (agencyVal: number): TelemetryRecord[] => {
    const recs: TelemetryRecord[] = [];
    for (let s = 0; s < 60; s++) {
      const t = s * 0.5;
      recs.push({ kind: 'sample', t, zone: 'crypt', tempo: 0.62, threat: 0.72, input_rate: 0.7 });
      if (s === 16 || s === 22 || s === 28 || s === 34) {
        recs.push({
          kind: 'event',
          t,
          zone: 'crypt',
          type: 'challenge_fail',
          mechanic: 'shadow_ambush',
          intensity: 0.85,
          outcome: -0.82,
          difficulty: 0.85,
          agency_coherence: agencyVal,
        });
      }
    }
    return recs;
  };
  const exp11Fair = soma.analyzeExperience(makeDreadVsBetrayal(0.92), 'balanced');
  const exp11Unfair = soma.analyzeExperience(makeDreadVsBetrayal(0.14), 'balanced');
  const fairDread = exp11Fair.emotional_summary.emotion_peaks.dread_suspense;
  const fairBetray = exp11Fair.emotional_summary.emotion_peaks.unfair_betrayal;
  const unfairBetray = exp11Unfair.emotional_summary.emotion_peaks.unfair_betrayal;
  const pass11 =
    fairDread > fairBetray + 0.25 &&
    unfairBetray >= 0.7 &&
    exp11Unfair.emotional_summary.peak_quit_urge > exp11Fair.emotional_summary.peak_quit_urge + 0.25;

  // 12: Damasio Somatic Marker Pre-Stimulus Flinch
  const scarRecs: TelemetryRecord[] = [];
  for (let s = 0; s < 70; s++) {
    const t = s * 0.5;
    const [zone, threat] =
      t >= 4.0 && t <= 12.0
        ? ['scar_zone', 0.72]
        : t >= 12.5 && t <= 24.0
          ? ['safe_hall', 0.15]
          : ['scar_zone', 0.25];
    scarRecs.push({ kind: 'sample', t, zone, tempo: 0.45, threat, input_rate: 0.55 });
    if (t === 6.0 || t === 8.0 || t === 10.0) {
      scarRecs.push({
        kind: 'event',
        t,
        zone: 'scar_zone',
        type: 'challenge_fail',
        mechanic: 'cheap_trap',
        intensity: 0.9,
        outcome: -0.92,
        difficulty: 0.92,
        agency_coherence: 0.12,
      });
    }
  }
  const exp12 = soma.analyzeExperience(scarRecs, 'balanced');
  const reentryPts = exp12.affect_timeline.filter((p) => p.t >= 24.5 && p.t <= 27.0);
  const minAnt = Math.min(...reentryPts.map((p) => p.somatic.somatic_anticipation));
  const hasFlash = reentryPts.some((p) => Boolean(p.somatic.somatic_flash));
  const pass12 = minAnt <= -0.35 && hasFlash;

  // 13: Active Inference Error-Reduction Catharsis & Vagal HRV Rebound
  const cathRecs: TelemetryRecord[] = [];
  for (let s = 0; s < 72; s++) {
    const t = s * 0.5;
    if (t < 20.0) {
      cathRecs.push({ kind: 'sample', t, zone: 'arena', tempo: 0.72, threat: 0.68, input_rate: 0.8 });
      if (t === 6.0 || t === 11.0 || t === 16.0) {
        cathRecs.push({
          kind: 'event',
          t,
          zone: 'arena',
          type: 'challenge_fail',
          mechanic: 'warden_clash',
          intensity: 0.8,
          outcome: -0.45,
          difficulty: 0.82,
          agency_coherence: 0.92,
        });
      }
    } else if (t <= 23.0) {
      cathRecs.push({ kind: 'sample', t, zone: 'arena', tempo: 0.76, threat: 0.62, input_rate: 0.85 });
      if (t === 22.0) {
        cathRecs.push({
          kind: 'event',
          t,
          zone: 'arena',
          type: 'milestone',
          mechanic: 'warden_breakthrough',
          intensity: 0.92,
          outcome: 0.98,
          difficulty: 0.86,
          agency_coherence: 0.98,
        });
      }
    } else {
      cathRecs.push({ kind: 'sample', t, zone: 'sanctuary', tempo: 0.24, threat: 0.05, input_rate: 0.2 });
    }
  }
  const exp13 = soma.analyzeExperience(cathRecs, 'balanced');
  const peakCath = exp13.emotional_summary.emotion_peaks.triumph_catharsis;
  const preHrv = Math.min(
    ...exp13.affect_timeline.filter((p) => p.t >= 14.0 && p.t <= 21.5).map((p) => p.somatic.hrv_ms)
  );
  const postHrv = Math.max(
    ...exp13.affect_timeline.filter((p) => p.t >= 24.0 && p.t <= 35.0).map((p) => p.somatic.hrv_ms)
  );
  const pass13 = peakCath >= 0.55 && postHrv - preHrv >= 12.0;

  // 14: FlyBloom Hollow Deja Vu vs Genuine Awe & Exploration Drive
  const exp14Clone = soma.analyzeExperience(makeReskinnedClones(), 'balanced');
  const discRecs: TelemetryRecord[] = [];
  const discMechs = ['ancient_monolith', 'zero_g_rift', 'crystal_chasm', 'prism_bridge', 'sky_spire', 'echo_vault'];
  for (let s = 0; s < 60; s++) {
    const t = s * 0.5;
    discRecs.push({
      kind: 'sample',
      t,
      zone: `biome_${Math.floor(s / 10)}`,
      tempo: 0.45 + 0.15 * ((s % 5) / 4.0),
      threat: 0.25,
      input_rate: 0.58,
    });
    if (s % 10 === 4) {
      const idx = Math.floor(s / 10);
      discRecs.push({
        kind: 'event',
        t,
        zone: `biome_${idx}`,
        type: 'discovery',
        mechanic: discMechs[idx % discMechs.length],
        intensity: 0.55 + 0.07 * idx,
        outcome: 0.88,
        difficulty: 0.4 + 0.08 * idx,
        agency_coherence: 0.96,
      });
    }
  }
  const exp14Awe = soma.analyzeExperience(discRecs, 'balanced');
  const dejaVu = exp14Clone.emotional_summary.emotion_peaks.hollow_deja_vu;
  const awePeak = exp14Awe.emotional_summary.emotion_peaks.awe_wonder;
  const cloneEndExp = exp14Clone.affect_timeline[exp14Clone.affect_timeline.length - 1].cognitive_modulators.exploration_drive;
  const aweMaxExp = Math.max(...exp14Awe.affect_timeline.map((p) => p.cognitive_modulators.exploration_drive));
  const pass14 = dejaVu >= 0.5 && awePeak >= 0.5 && aweMaxExp > cloneEndExp + 0.35;

  // 15: Cognitive-Affective Behavioral Coupling (Rage-Quit vs Rich Flow Palette)
  const exp15Saw = soma.analyzeExperience(makeSawtoothIdeal(), 'balanced');
  const exp15Burn = soma.analyzeExperience(makeConstantBurnout(), 'balanced');
  const sawFlow = exp15Saw.emotional_summary.emotion_peaks.flow_locked_in;
  const sawQuit = exp15Saw.emotional_summary.peak_quit_urge;
  const sawPalette = exp15Saw.emotional_summary.emotional_palette_count;
  const burnQuit = exp15Burn.emotional_summary.peak_quit_urge;
  const pass15 = sawFlow >= 0.55 && sawQuit < 0.2 && sawPalette >= 3 && burnQuit >= 0.65;

  // --- FunSim v4.0 Circuit #8 Sensory Craft & Kinesthetic Juice Invariants (#16 - #20) ---
  const juicyRecs = makeJuicyCombat();
  const dryRecs = makeDryPrototype();
  const expJuicy = soma.analyzeExperience(juicyRecs, 'balanced');
  const expDry = soma.analyzeExperience(dryRecs, 'balanced');

  // 16: Dry Cube vs Juicy Hit (Stein-Stanford Multisensory Superadditivity)
  const juicyCrunch = expJuicy.emotional_summary.emotion_peaks.visceral_crunch;
  const dryCrunch = expDry.emotional_summary.emotion_peaks.visceral_crunch;
  const pass16 =
    juicyCrunch >= 0.65 &&
    dryCrunch <= 0.15 &&
    expJuicy.sensory_summary.sensory_verdict === 'AAA_JUICE' &&
    expDry.sensory_summary.sensory_verdict === 'FLAT_DRY' &&
    expJuicy.sensory_summary.sensory_adjusted_fun > expDry.sensory_summary.sensory_adjusted_fun + 6.0;

  // 17: Temporal Binding Window (14ms Synced vs 220ms Desynced A/V)
  const desyncRecs = juicyRecs.map((r) => (r.kind === 'event' ? { ...r, av_sync_ms: 220 } : r));
  const expDesync = soma.analyzeExperience(desyncRecs, 'balanced');
  const desyncCrunch = expDesync.emotional_summary.emotion_peaks.visceral_crunch;
  const desyncFriction = expDesync.emotional_summary.emotion_peaks.sensory_friction;
  const pass17 = juicyCrunch > desyncCrunch + 0.45 && desyncFriction >= 0.55;

  // 18: Visual Soup / Pelli Crowding Trap
  const soupRecs = juicyRecs.map((r) =>
    r.kind === 'sample' ? { ...r, vfx_clutter: 0.9, visual_clarity: 0.22 } : r
  );
  const expSoup = soma.analyzeExperience(soupRecs, 'balanced');
  const soupCrowding = expSoup.sensory_summary.peak_visual_crowding;
  const soupFriction = expSoup.emotional_summary.emotion_peaks.sensory_friction;
  const soupCrunch = expSoup.emotional_summary.emotion_peaks.visceral_crunch;
  const pass18 =
    soupCrowding >= 0.7 && soupFriction >= 0.6 && soupCrunch < juicyCrunch - 0.35;

  // 19: Input Latency & Frame-Stutter Mud vs 60fps Fluency
  const lagRecs = juicyRecs.map((r) =>
    r.kind === 'sample'
      ? { ...r, fps: 24, frame_jitter_ms: 15.0, input_latency_ms: 145, anim_smoothness: 0.3 }
      : r
  );
  const expLag = soma.analyzeExperience(lagRecs, 'balanced');
  const lagFluency = expLag.sensory_summary.mean_kinesthetic_fluency;
  const lagFriction = expLag.emotional_summary.emotion_peaks.sensory_friction;
  const cleanFlowMean = expJuicy.emotional_summary.emotion_means.flow_locked_in;
  const lagFlowMean = expLag.emotional_summary.emotion_means.flow_locked_in;
  const pass19 =
    lagFluency < 0.35 &&
    lagFriction >= 0.65 &&
    cleanFlowMean > lagFlowMean + 0.12 &&
    expLag.emotional_summary.peak_quit_urge > expJuicy.emotional_summary.peak_quit_urge + 0.15;

  // 20: Art Cohesion & Adaptive Music Resonance -> Aesthetic Immersion
  const juicyImm = expJuicy.emotional_summary.emotion_peaks.aesthetic_immersion;
  const juicyImmMean = expJuicy.emotional_summary.emotion_means.aesthetic_immersion;
  const dryImmMean = expDry.emotional_summary.emotion_means.aesthetic_immersion;
  const juicyMusic = expJuicy.sensory_summary.mean_music_resonance;
  const dryMusic = expDry.sensory_summary.mean_music_resonance;
  const pass20 =
    juicyImm >= 0.65 &&
    juicyImmMean > dryImmMean + 0.3 &&
    juicyMusic > dryMusic + 0.25;

  return [
    {
      id: 11,
      name: 'Good Dread vs Toxic Betrayal',
      circuit: 'Circuit #6: Scherer Appraisal + PAD',
      passed: pass11,
      summary: `Fair Dread=${fairDread.toFixed(2)} (Betrayal=${fairBetray.toFixed(2)}) | Unfair Betrayal=${unfairBetray.toFixed(2)}, Quit=${exp11Unfair.emotional_summary.peak_quit_urge.toFixed(2)}`,
      scenarioKey: 'toxic_injection',
      metrics: {
        FairDread: fairDread,
        UnfairBetrayal: unfairBetray,
        UnfairQuitUrge: exp11Unfair.emotional_summary.peak_quit_urge,
      },
    },
    {
      id: 12,
      name: 'Damasio Somatic Scar Flinch',
      circuit: 'Circuit #7: Somatic Marker Bank',
      passed: pass12,
      summary: `Re-entry anticipation=${minAnt.toFixed(2)} with zero new damage (amygdala flash=${hasFlash ? 'FIRED' : 'NONE'})`,
      scenarioKey: 'toxic_injection',
      metrics: {
        Anticipation: Number(minAnt.toFixed(2)),
        FlashFired: hasFlash ? 'YES' : 'NO',
      },
    },
    {
      id: 13,
      name: 'Active Inference Catharsis & HRV Rebound',
      circuit: 'Circuit #6: Free Energy (-dFE/dt) + Vagal Tone',
      passed: pass13,
      summary: `Triumph=${peakCath.toFixed(2)} | Vagal HRV ${preHrv.toFixed(1)}ms -> ${postHrv.toFixed(1)}ms (+${(postHrv - preHrv).toFixed(1)}ms)`,
      scenarioKey: 'fair_struggle',
      metrics: {
        Triumph: peakCath,
        PreHRV: preHrv,
        PostHRV: postHrv,
      },
    },
    {
      id: 14,
      name: 'Hollow Deja Vu vs Genuine Awe Pull',
      circuit: 'FlyBloom + Epistemic Curiosity Drive',
      passed: pass14,
      summary: `Clones DejaVu=${dejaVu.toFixed(2)} (Explore=${cloneEndExp.toFixed(2)}) | Discovery Awe=${awePeak.toFixed(2)} (Explore=${aweMaxExp.toFixed(2)})`,
      scenarioKey: 'reskinned_clones',
      metrics: {
        DejaVu: dejaVu,
        Awe: awePeak,
        ExploreDelta: Number((aweMaxExp - cloneEndExp).toFixed(2)),
      },
    },
    {
      id: 15,
      name: 'Cognitive-Affective Behavioral Coupling',
      circuit: 'Quit Urge + Attention Aperture + Palette',
      passed: pass15,
      summary: `Sawtooth Flow=${sawFlow.toFixed(2)}, Quit=${sawQuit.toFixed(2)}, Palette=${sawPalette} | Burnout Quit=${burnQuit.toFixed(2)}`,
      scenarioKey: 'sawtooth_ideal',
      metrics: {
        SawtoothFlow: sawFlow,
        Palette: sawPalette,
        BurnoutQuit: burnQuit,
      },
    },
    {
      id: 16,
      name: 'Dry Cube vs Juicy Hit (Superadditivity)',
      circuit: 'Circuit #8: Stein-Stanford + Hitstop',
      passed: pass16,
      summary: `Juicy Crunch=${juicyCrunch.toFixed(2)} (${expJuicy.sensory_summary.sensory_verdict}) vs Dry=${dryCrunch.toFixed(2)} (${expDry.sensory_summary.sensory_verdict})`,
      scenarioKey: 'juicy_combat',
      metrics: {
        JuicyCrunch: juicyCrunch,
        DryCrunch: dryCrunch,
        AdjustedFunDelta: Number(
          (expJuicy.sensory_summary.sensory_adjusted_fun - expDry.sensory_summary.sensory_adjusted_fun).toFixed(1)
        ),
      },
    },
    {
      id: 17,
      name: 'Temporal Binding Window (A/V Sync)',
      circuit: 'Circuit #8: Meredith-Stein TBW',
      passed: pass17,
      summary: `14ms Sync Crunch=${juicyCrunch.toFixed(2)} vs 220ms Desync Crunch=${desyncCrunch.toFixed(2)}, Friction=${desyncFriction.toFixed(2)}`,
      scenarioKey: 'visual_soup_lag',
      metrics: {
        SyncedCrunch: juicyCrunch,
        DesyncCrunch: desyncCrunch,
        DesyncFriction: desyncFriction,
      },
    },
    {
      id: 18,
      name: 'Visual Soup / Pelli Crowding Trap',
      circuit: 'Circuit #8: Pelli-Rosenholtz Clutter',
      passed: pass18,
      summary: `Crowding=${soupCrowding.toFixed(2)}, Friction=${soupFriction.toFixed(2)} | Crunch crushed ${juicyCrunch.toFixed(2)} -> ${soupCrunch.toFixed(2)}`,
      scenarioKey: 'visual_soup_lag',
      metrics: {
        Crowding: soupCrowding,
        Friction: soupFriction,
        CrunchDrop: Number((juicyCrunch - soupCrunch).toFixed(2)),
      },
    },
    {
      id: 19,
      name: 'Input Lag & Frame Stutter vs 60fps Fluency',
      circuit: 'Circuit #8: Claypool Motor Fluency',
      passed: pass19,
      summary: `Lag Fluency=${lagFluency.toFixed(2)}, Friction=${lagFriction.toFixed(2)} | Flow ${cleanFlowMean.toFixed(2)} -> ${lagFlowMean.toFixed(2)}`,
      scenarioKey: 'visual_soup_lag',
      metrics: {
        LagFluency: lagFluency,
        LagFriction: lagFriction,
        LagQuitUrge: expLag.emotional_summary.peak_quit_urge,
      },
    },
    {
      id: 20,
      name: 'Art Cohesion & Music Resonance Immersion',
      circuit: 'Circuit #8: Reber Fluency + Juslin Music',
      passed: pass20,
      summary: `Immersion=${juicyImm.toFixed(2)} (Mean ${juicyImmMean.toFixed(2)} vs Dry ${dryImmMean.toFixed(2)}) | Music Sync=${juicyMusic.toFixed(2)}`,
      scenarioKey: 'juicy_combat',
      metrics: {
        PeakImmersion: juicyImm,
        MusicSync: juicyMusic,
        DryMusicSync: dryMusic,
      },
    },
  ];
}

