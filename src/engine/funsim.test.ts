import test from 'node:test';
import assert from 'node:assert/strict';
import { FunSimulator, PERSONAS } from './funsim';
import {
  makeAutopilotGrind,
  makeClutchVsApathy,
  makeConstantBurnout,
  makePeakEndTrap,
  makeSawtoothIdeal,
  makeStruggleSession,
  makeToxicInjection,
  runAllInvariantTests,
} from './scenarios';
import { parseJSONL, serializeJSONL } from './adapters';
import { calibrateBradleyTerry } from './calibrate';

test('all 20 neuro-affective & sensory craft invariant tests pass in TypeScript port', () => {
  const results = runAllInvariantTests();
  assert.equal(results.length, 20);
  for (const r of results) {
    assert.equal(r.passed, true, `Invariant #${r.id} (${r.name}) failed: ${r.summary}`);
  }
});

test('engine is 100% deterministic across repeated runs', () => {
  const sim = new FunSimulator();
  const recs = makeToxicInjection();
  const a = sim.analyzeSession(recs, 'balanced');
  const b = sim.analyzeSession(recs, 'balanced');
  assert.deepEqual(a.pareto_summary, b.pareto_summary);
  assert.deepEqual(a.where_and_why_not_fun, b.where_and_why_not_fun);
  assert.deepEqual(a.top_memorable_moments, b.top_memorable_moments);
});

test('JSONL serialization round-trip preserves telemetry records and catches invalid lines', () => {
  const orig = makeSawtoothIdeal().slice(0, 12);
  const raw = serializeJSONL(orig);
  const parsed = parseJSONL(raw + '\n{broken json\n{"kind":"unknown","t":1}');
  assert.equal(parsed.records.length, orig.length);
  assert.equal(parsed.errors.length, 2);
});

test('What-If insert_recovery_valley improves Constant Burnout pacing & score', () => {
  const sim = new FunSimulator();
  const burnout = makeConstantBurnout();
  const cmp = sim.simulateWhatIf(burnout, [
    { op: 'insert_recovery_valley', t_start: 28, t_end: 36 },
    { op: 'insert_recovery_valley', t_start: 58, t_end: 66 },
  ]);
  assert.equal(cmp.verdict, 'PARETO_IMPROVEMENT');
  assert.ok(cmp.remembered_fun_delta_by_persona.balanced > 5.0);
});

test('Bradley-Terry 2-AFC calibrator evaluates and optimizes pairwise rankings', () => {
  const [clutch, apathy] = makeClutchVsApathy();
  const pairs = [
    { id: '1', labelA: 'Sawtooth', labelB: 'Burnout', recordsA: makeSawtoothIdeal(), recordsB: makeConstantBurnout(), preferred: 1 as const },
    { id: '2', labelA: 'Sawtooth', labelB: 'Grind', recordsA: makeSawtoothIdeal(), recordsB: makeAutopilotGrind(), preferred: 1 as const },
    { id: '3', labelA: 'Fair', labelB: 'Unfair', recordsA: makeStruggleSession(0.9), recordsB: makeStruggleSession(0.15), preferred: 1 as const },
    { id: '4', labelA: 'Clutch', labelB: 'Apathy', recordsA: clutch, recordsB: apathy, preferred: 1 as const },
    { id: '5', labelA: 'Sawtooth', labelB: 'PeakEndTrap', recordsA: makeSawtoothIdeal(), recordsB: makePeakEndTrap(), preferred: 1 as const },
  ];
  const cal = calibrateBradleyTerry(pairs, { epochs: 4 });
  assert.ok(cal.final.accuracy >= 0.82);
  assert.equal(cal.history.length, 4);
  const sim = new FunSimulator(0.2, cal.weights);
  assert.ok(sim.simulate(makeSawtoothIdeal(), PERSONAS.balanced).scores.remembered_fun_peak_end > 70);
});
