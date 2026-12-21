import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { runAutonomousDemoLoop } from './demoLoop.ts';

describe('FunSim v2.0 Closed-Loop Reference Game Bot', () => {
  it('achieves strict PARETO_IMPROVEMENT from v1 -> v2 -> v3 with VALID telemetry', () => {
    const run = runAutonomousDemoLoop();
    assert.equal(run.builds.length, 3);
    assert.equal(run.iterations.length, 3);

    // Every build must pass Anti-Goodhart telemetry integrity
    for (const build of run.builds) {
      assert.equal(
        build.analysis.telemetry_integrity.status,
        'VALID',
        `${build.build_id} should have VALID telemetry`
      );
    }

    // Iteration 2 (telegraphing + breathers) must be a strict Pareto improvement
    assert.equal(
      run.comparisons.v1_to_v2.verdict,
      'PARETO_IMPROVEMENT',
      `v1 -> v2 expected PARETO_IMPROVEMENT, got ${run.comparisons.v1_to_v2.verdict}`
    );

    // Iteration 3 (distinct mechanical verbs + clutch climax) must also be a Pareto improvement
    assert.equal(
      run.comparisons.v2_to_v3.verdict,
      'PARETO_IMPROVEMENT',
      `v2 -> v3 expected PARETO_IMPROVEMENT, got ${run.comparisons.v2_to_v3.verdict}`
    );

    // Overall Balanced Remembered Fun should improve meaningfully across the loop
    const v1Bal = run.iterations[0].scores_by_persona.balanced;
    const v3Bal = run.iterations[2].scores_by_persona.balanced;
    assert.ok(
      v3Bal - v1Bal >= 15.0,
      `Expected >= +15.0 balanced score gain from v1 (${v1Bal}) to v3 (${v3Bal})`
    );
  });
});
