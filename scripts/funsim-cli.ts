#!/usr/bin/env npx tsx
/**
 * FunSim v2.0 Node/TypeScript AI-Agent CLI.
 *
 * Usage:
 *   npx tsx scripts/funsim-cli.ts analyze <path-or-session-id> [--persona balanced]
 *   npx tsx scripts/funsim-cli.ts compare <baseline> <candidate> [--require-pareto]
 *   npx tsx scripts/funsim-cli.ts whatif <path> --mods '[{"op":"remove_mechanic","mechanic":"toxic_spike"}]'
 *   npx tsx scripts/funsim-cli.ts inspect <path> <t_start> <t_end> [--persona balanced]
 *   npx tsx scripts/funsim-cli.ts invariants
 *   npx tsx scripts/funsim-cli.ts demo-loop [--out-dir sessions]
 */
import fs from 'node:fs';
import path from 'node:path';
import { FunSimulator } from '../src/engine/funsim.ts';
import { runAllInvariantTests } from '../src/engine/scenarios.ts';
import { parseJSONL, serializeJSONL } from '../src/engine/adapters.ts';
import { runAutonomousDemoLoop } from '../src/engine/demoLoop.ts';
import { SomaEngine } from '../src/engine/soma.ts';
import type { PersonaKey, TelemetryRecord, WhatIfModification } from '../src/engine/types.ts';

const SESSIONS_DIR = path.resolve(process.env.FUNSIM_SESSIONS_DIR ?? 'sessions');

function resolveSessionPath(input: string): string {
  if (fs.existsSync(input)) return path.resolve(input);
  const direct = path.join(SESSIONS_DIR, input);
  if (fs.existsSync(direct)) return direct;
  const withExt = path.join(SESSIONS_DIR, `${input}.jsonl`);
  if (fs.existsSync(withExt)) return withExt;
  throw new Error(`Telemetry JSONL file not found: ${input}`);
}

function loadRecords(input: string): TelemetryRecord[] {
  const fullPath = resolveSessionPath(input);
  const raw = fs.readFileSync(fullPath, 'utf-8');
  const parsed = parseJSONL(raw);
  if (parsed.records.length === 0) {
    throw new Error(`No valid telemetry records found in ${fullPath}: ${parsed.errors.join('; ')}`);
  }
  return parsed.records;
}

function getFlag(args: string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  const sim = new FunSimulator();

  if (!cmd || cmd === '--help' || cmd === '-h') {
    console.log(
      [
        'FunSim v4.0 AI-Agent CLI (8-Circuit Neuro-Dynamical, SomaEngine & Circuit #8 Sensory Craft)',
        'Commands:',
        '  analyze <path|sessionId> [--persona novice|balanced|hardcore|explorer]',
        '  embody-replay <path|sessionId> [--persona balanced] [--max-beats 12]',
        '  compare <baseline> <candidate> [--require-pareto]',
        '  whatif <path> --mods \'[{"op":"remove_mechanic","mechanic":"toxic_spike"}]\'',
        '  inspect <path> <t_start> <t_end> [--persona balanced]',
        '  invariants',
        '  demo-loop [--out-dir sessions]',
      ].join('\n')
    );
    return;
  }

  if (cmd === 'analyze') {
    const target = argv[1];
    if (!target) throw new Error('Missing <path|sessionId>');
    const persona = (getFlag(argv, '--persona') ?? 'balanced') as PersonaKey;
    const analysis = sim.analyzeSession(loadRecords(target), persona);
    console.log(JSON.stringify(analysis, null, 2));
    return;
  }

  if (cmd === 'embody-replay') {
    const target = argv[1];
    if (!target) throw new Error('Missing <path|sessionId>');
    const persona = (getFlag(argv, '--persona') ?? 'balanced') as PersonaKey;
    const maxBeats = Number(getFlag(argv, '--max-beats') ?? 12);
    const soma = new SomaEngine();
    const exp = soma.analyzeExperience(loadRecords(target), persona, maxBeats);
    const { affect_timeline: _omit, ...concise } = exp;
    console.log(JSON.stringify(concise, null, 2));
    return;
  }

  if (cmd === 'compare') {
    const baseline = argv[1];
    const candidate = argv[2];
    if (!baseline || !candidate) throw new Error('Usage: compare <baseline> <candidate> [--require-pareto]');
    const requirePareto = argv.includes('--require-pareto');
    const result = sim.compareBuilds(loadRecords(baseline), loadRecords(candidate));
    console.log(JSON.stringify(result, null, 2));
    if (requirePareto && result.verdict !== 'PARETO_IMPROVEMENT') {
      process.exit(2);
    }
    return;
  }

  if (cmd === 'whatif') {
    const target = argv[1];
    const modsRaw = getFlag(argv, '--mods');
    if (!target || !modsRaw) throw new Error('Usage: whatif <path> --mods <json>');
    const mods = JSON.parse(modsRaw) as WhatIfModification[];
    const result = sim.simulateWhatIf(loadRecords(target), mods);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (cmd === 'inspect') {
    const target = argv[1];
    const tStart = Number(argv[2]);
    const tEnd = Number(argv[3]);
    if (!target || Number.isNaN(tStart) || Number.isNaN(tEnd)) {
      throw new Error('Usage: inspect <path> <t_start> <t_end> [--persona balanced]');
    }
    const persona = (getFlag(argv, '--persona') ?? 'balanced') as PersonaKey;
    const result = sim.inspectMoment(loadRecords(target), tStart, tEnd, persona);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (cmd === 'invariants') {
    const results = runAllInvariantTests();
    const passed = results.filter((r) => r.passed).length;
    console.log(
      JSON.stringify(
        {
          passed,
          total: results.length,
          all_passed: passed === results.length,
          results,
        },
        null,
        2
      )
    );
    if (passed !== results.length) {
      process.exit(1);
    }
    return;
  }

  if (cmd === 'demo-loop') {
    const outDir = path.resolve(getFlag(argv, '--out-dir') ?? SESSIONS_DIR);
    fs.mkdirSync(outDir, { recursive: true });
    const run = runAutonomousDemoLoop();
    for (const build of run.builds) {
      fs.writeFileSync(
        path.join(outDir, `${build.build_id}.jsonl`),
        serializeJSONL(build.records) + '\n',
        'utf-8'
      );
    }
    const historyPath = path.join(outDir, 'enhance_loop.json');
    fs.writeFileSync(historyPath, JSON.stringify(run.iterations, null, 2), 'utf-8');
    console.log(
      JSON.stringify(
        {
          sessions_dir: outDir,
          history_path: historyPath,
          iterations: run.iterations,
          comparisons: run.comparisons,
        },
        null,
        2
      )
    );
    return;
  }

  throw new Error(`Unknown command: ${cmd}`);
}

try {
  main();
} catch (err) {
  console.error(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
  process.exit(1);
}
