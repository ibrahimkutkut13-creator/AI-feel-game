import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EmbodiedPlayerSession, SomaEngine } from './soma.ts';
import { runAllInvariantTests } from './scenarios.ts';
import { runAutonomousDemoLoop } from './demoLoop.ts';

describe('FunSim v4.0 SomaEngine, Circuit #8 Sensory Craft & Real Probes', () => {
  it('passes all 20 neuro-dynamical, affective & sensory craft invariants', () => {
    const results = runAllInvariantTests();
    assert.equal(results.length, 20);
    const failed = results.filter((r) => !r.passed);
    assert.equal(
      failed.length,
      0,
      `Failed invariants: ${failed.map((f) => `#${f.id} ${f.name}: ${f.summary}`).join(' | ')}`
    );
  });

  it('tracks real-time live embodiment via EmbodiedPlayerSession step-by-step', () => {
    const session = new EmbodiedPlayerSession('live_test_1', 'balanced');

    const s1 = session.step({
      kind: 'sample',
      t: 0.0,
      zone: 'sector_1',
      tempo: 0.45,
      threat: 0.25,
      input_rate: 0.55,
    });
    assert.ok(s1.felt_monologue.includes('[t=0.0s'));
    assert.ok(s1.current_felt_state.somatic.hr_bpm >= 60);

    // Hit with an unfair zero-telegraph spike
    const s2 = session.step({
      kind: 'event',
      t: 2.0,
      zone: 'sector_1',
      type: 'challenge_fail',
      mechanic: 'cheap_spike',
      intensity: 0.92,
      outcome: -0.92,
      difficulty: 0.94,
      agency_coherence: 0.12,
    });
    assert.ok(
      s2.current_felt_state.emotions.unfair_betrayal >= 0.6,
      `Expected unfair_betrayal >= 0.6, got ${s2.current_felt_state.emotions.unfair_betrayal}`
    );
    assert.ok(
      s2.somatic_memory.mechanic_markers['cheap_spike'] <= -0.35,
      'Expected negative Damasio somatic scar on cheap_spike'
    );
  });

  it('proves demo_build_v3 eliminates rage-quit impulse compared to demo_build_v1', () => {
    const loop = runAutonomousDemoLoop();
    const soma = new SomaEngine();
    const expV1 = soma.analyzeExperience(loop.builds[0].records, 'balanced');
    const expV3 = soma.analyzeExperience(loop.builds[2].records, 'balanced');

    assert.ok(
      expV1.emotional_summary.peak_quit_urge > expV3.emotional_summary.peak_quit_urge + 0.3,
      `Expected v1 quit urge (${expV1.emotional_summary.peak_quit_urge}) >> v3 (${expV3.emotional_summary.peak_quit_urge})`
    );
    assert.ok(
      expV1.somatic_memory.scars.length > 0 && expV3.somatic_memory.scars.length === 0,
      'Expected v1 to leave somatic scars and v3 to have zero scars'
    );
    assert.ok(expV3.first_person_review.length > 40);
  });

  it('forwards calibrated EngineWeights into SomaEngine and covers all 8 circuits in SCIENTIFIC_CITATIONS', async () => {
    const { DEFAULT_WEIGHTS } = await import('./funsim.ts');
    const { SCIENTIFIC_CITATIONS } = await import('./citations.ts');
    assert.ok(SCIENTIFIC_CITATIONS.length >= 17);
    for (const circuitNum of [1, 2, 3, 4, 5, 6, 7, 8]) {
      assert.ok(
        SCIENTIFIC_CITATIONS.some((c) => c.circuit.includes(`Circuit #${circuitNum}`)),
        `Missing peer-reviewed citation for Circuit #${circuitNum}`
      );
    }

    const loop = runAutonomousDemoLoop();
    const baseSoma = new SomaEngine(0.2, undefined, DEFAULT_WEIGHTS);
    const tunedSoma = new SomaEngine(0.2, undefined, {
      ...DEFAULT_WEIGHTS,
      w_flow: 0.9,
      fun_bias: 52.0,
    });
    const rBase = baseSoma.analyzeExperience(loop.builds[2].records, 'balanced');
    const rTuned = tunedSoma.analyzeExperience(loop.builds[2].records, 'balanced');
    assert.ok(
      rTuned.remembered_fun_peak_end > rBase.remembered_fun_peak_end,
      `Expected calibrated weights to raise Remembered Fun (${rTuned.remembered_fun_peak_end} vs ${rBase.remembered_fun_peak_end})`
    );
  });

  it('extracts real psychophysical metrics from pixel frames and PCM audio via sensoryProbe', async () => {
    const { probeImagePixels, probeAudioSamples } = await import('./sensoryProbe.ts');

    // 1. Clean high-contrast silhouette frame vs noisy visual-soup frame
    const w = 64;
    const h = 64;
    const clean = new Uint8ClampedArray(w * h * 4);
    const soup = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const inCenter = x >= 20 && x < 44 && y >= 18 && y < 46;
        clean[i] = inCenter ? 235 : 22;
        clean[i + 1] = inCenter ? 240 : 32;
        clean[i + 2] = inCenter ? 250 : 52;
        clean[i + 3] = 255;

        const checker = (x + y) % 2 === 0;
        soup[i] = checker ? 255 : 0;
        soup[i + 1] = (x * 37 + y * 13) % 255;
        soup[i + 2] = checker ? 10 : 255;
        soup[i + 3] = 255;
      }
    }
    const cleanRes = probeImagePixels(clean, w, h);
    const soupRes = probeImagePixels(soup, w, h);
    assert.ok(cleanRes.visual_clarity > soupRes.visual_clarity + 0.35);
    assert.ok(soupRes.vfx_clutter > cleanRes.vfx_clutter + 0.45);
    assert.equal(soupRes.verdict, 'VISUAL_SOUP_CROWDED');

    // 2. Juicy sub-bass transient hit vs flat quiet sine beep
    const sr = 22050;
    const len = Math.floor(sr * 0.25);
    const juicyWav = new Float32Array(len);
    const flatWav = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.exp(-t * 28.0);
      const pitch = 140 * Math.exp(-t * 22.0) + 55;
      juicyWav[i] = Math.min(0.95, 0.92 * env * Math.sin(2 * Math.PI * pitch * t));
      flatWav[i] = 0.08 * Math.sin(2 * Math.PI * 880 * t);
    }
    const juicySfx = probeAudioSamples(juicyWav, sr);
    const flatSfx = probeAudioSamples(flatWav, sr);
    assert.ok(
      juicySfx.audio_punch > flatSfx.audio_punch + 0.4,
      `Expected juicy audio_punch (${juicySfx.audio_punch}) >> flat (${flatSfx.audio_punch})`
    );
    assert.equal(juicySfx.verdict, 'PUNCHY_JUICY_HIT');
    assert.equal(flatSfx.verdict, 'FLAT_WEAK_SFX');
  });
});
