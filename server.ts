import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { FunSimulator, PERSONA_ORDER } from './src/engine/funsim.ts';
import { parseJSONL, serializeJSONL } from './src/engine/adapters.ts';
import { runAutonomousDemoLoop } from './src/engine/demoLoop.ts';
import type { LoopIterationEntry } from './src/engine/demoLoop.ts';
import { runAllInvariantTests } from './src/engine/scenarios.ts';
import { probeAudioSamples, probeImagePixels } from './src/engine/sensoryProbe.ts';
import { EmbodiedPlayerSession, SomaEngine } from './src/engine/soma.ts';
import type {
  PersonaKey,
  TelemetryRecord,
  WhatIfModification,
} from './src/engine/types.ts';

const PORT = Number(process.env.PORT ?? 3000);
const REPO_ROOT = path.resolve(process.cwd());
const SESSIONS_DIR = path.resolve(process.env.FUNSIM_SESSIONS_DIR ?? path.join(REPO_ROOT, 'sessions'));
const HISTORY_FILE = path.join(SESSIONS_DIR, 'enhance_loop.json');

const SAFE_ID_RE = /^[a-zA-Z0-9._-]{1,64}$/;
const VALID_PERSONAS = new Set<PersonaKey>(PERSONA_ORDER);
const MAX_RECORDS_PER_SESSION = 50000;

fs.mkdirSync(SESSIONS_DIR, { recursive: true });

function assertSafeSessionId(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new Error('Session ID must be a string.');
  }
  const clean = raw.replace(/\.jsonl$/i, '').trim();
  if (!SAFE_ID_RE.test(clean) || clean.includes('..')) {
    throw new Error('Invalid session ID. Use 1-64 characters from [a-zA-Z0-9._-].');
  }
  return clean;
}

function resolveConfinedSessionPath(sessionId: string): string {
  const safeId = assertSafeSessionId(sessionId);
  const resolved = path.resolve(SESSIONS_DIR, `${safeId}.jsonl`);
  if (!resolved.startsWith(SESSIONS_DIR + path.sep)) {
    throw new Error('Path traversal rejected.');
  }
  return resolved;
}

function parsePersona(raw: unknown): PersonaKey {
  if (typeof raw === 'string' && VALID_PERSONAS.has(raw as PersonaKey)) {
    return raw as PersonaKey;
  }
  return 'balanced';
}

function validateRecordsInput(body: Record<string, unknown>): TelemetryRecord[] {
  if (typeof body.jsonl === 'string') {
    const parsed = parseJSONL(body.jsonl);
    if (parsed.records.length === 0) {
      throw new Error(parsed.errors[0] ?? 'No valid FunSim records in jsonl payload.');
    }
    if (parsed.records.length > MAX_RECORDS_PER_SESSION) {
      throw new Error(`Session exceeds max ${MAX_RECORDS_PER_SESSION} records.`);
    }
    return parsed.records;
  }

  if (Array.isArray(body.records)) {
    if (body.records.length === 0) {
      throw new Error('records array cannot be empty.');
    }
    if (body.records.length > MAX_RECORDS_PER_SESSION) {
      throw new Error(`Session exceeds max ${MAX_RECORDS_PER_SESSION} records.`);
    }
    const serialized = body.records.map((r) => JSON.stringify(r)).join('\n');
    const parsed = parseJSONL(serialized);
    if (parsed.records.length === 0) {
      throw new Error(parsed.errors[0] ?? 'No valid FunSim records provided.');
    }
    return parsed.records;
  }

  if (typeof body.sessionId === 'string') {
    return readSessionRecords(body.sessionId);
  }

  throw new Error('Provide "sessionId", "jsonl" string, or "records" array.');
}

function readSessionRecords(sessionId: string): TelemetryRecord[] {
  const fullPath = resolveConfinedSessionPath(sessionId);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Session "${sessionId}" not found.`);
  }
  const raw = fs.readFileSync(fullPath, 'utf-8');
  const parsed = parseJSONL(raw);
  if (parsed.records.length === 0) {
    throw new Error(`Session "${sessionId}" contains no valid telemetry records.`);
  }
  return parsed.records;
}

function writeSessionRecords(sessionId: string, records: TelemetryRecord[]): string {
  const fullPath = resolveConfinedSessionPath(sessionId);
  fs.writeFileSync(fullPath, serializeJSONL(records) + '\n', 'utf-8');
  return fullPath;
}

function readLoopHistory(): LoopIterationEntry[] {
  if (!fs.existsSync(HISTORY_FILE)) return [];
  try {
    const raw = fs.readFileSync(HISTORY_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LoopIterationEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLoopHistory(entries: LoopIterationEntry[]): void {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(entries, null, 2), 'utf-8');
}

function validateWhatIfMods(raw: unknown): WhatIfModification[] {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20) {
    throw new Error('modifications must be a non-empty array (max 20 items).');
  }
  const mods: WhatIfModification[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      throw new Error('Each modification must be an object.');
    }
    const m = item as Record<string, unknown>;
    if (m.op === 'remove_mechanic' && typeof m.mechanic === 'string' && m.mechanic.trim()) {
      mods.push({ op: 'remove_mechanic', mechanic: m.mechanic.trim() });
    } else if (m.op === 'tune_mechanic' && typeof m.mechanic === 'string' && m.mechanic.trim()) {
      const next: WhatIfModification = { op: 'tune_mechanic', mechanic: m.mechanic.trim() };
      if (typeof m.outcome_mult === 'number' && Number.isFinite(m.outcome_mult)) {
        next.outcome_mult = Math.max(-2, Math.min(3, m.outcome_mult));
      }
      if (typeof m.agency_set === 'number' && Number.isFinite(m.agency_set)) {
        next.agency_set = Math.max(0, Math.min(1, m.agency_set));
      }
      mods.push(next);
    } else if (
      m.op === 'insert_recovery_valley' &&
      typeof m.t_start === 'number' &&
      typeof m.t_end === 'number' &&
      Number.isFinite(m.t_start) &&
      Number.isFinite(m.t_end) &&
      m.t_end > m.t_start
    ) {
      mods.push({ op: 'insert_recovery_valley', t_start: m.t_start, t_end: m.t_end });
    } else {
      throw new Error(`Invalid What-If modification: ${JSON.stringify(item)}`);
    }
  }
  return mods;
}

export function createApiApp(): express.Express {
  const app = express();
  const sim = new FunSimulator();
  const soma = new SomaEngine(0.2, sim);
  const liveEmbodiedSessions = new Map<string, EmbodiedPlayerSession>();
  const MAX_LIVE_EMBODIED = 32;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    const files = fs
      .readdirSync(SESSIONS_DIR)
      .filter((f) => f.endsWith('.jsonl'));
    res.json({
      ok: true,
      engine: 'FunSim v4.0 (8-Circuit SomaEngine)',
      sessionsCount: files.length,
      loopIterationsCount: readLoopHistory().length,
    });
  });

  app.get('/api/invariants', (_req, res) => {
    const results = runAllInvariantTests();
    const passed = results.filter((r) => r.passed).length;
    res.json({ passed, total: results.length, all_passed: passed === results.length, results });
  });

  app.get('/api/sessions', (_req, res) => {
    const files = fs
      .readdirSync(SESSIONS_DIR)
      .filter((f) => f.endsWith('.jsonl'))
      .sort();

    const sessions = [];
    for (const file of files) {
      const id = file.replace(/\.jsonl$/i, '');
      try {
        const fullPath = resolveConfinedSessionPath(id);
        const stat = fs.statSync(fullPath);
        const records = readSessionRecords(id);
        const analysis = sim.analyzeSession(records, 'balanced');
        sessions.push({
          id,
          filename: file,
          updatedAt: stat.mtime.toISOString(),
          recordCount: records.length,
          eventCount: records.filter((r) => r.kind === 'event').length,
          durationSec: records.length > 0 ? records[records.length - 1].t : 0,
          rememberedFun: analysis.pareto_summary.remembered_fun_by_persona,
          rhythmVerdict: analysis.pareto_summary.pacing_audit.rhythm_verdict,
          integrityStatus: analysis.telemetry_integrity.status,
          topPainMechanic:
            analysis.where_and_why_not_fun[0]?.counterfactual_root_causes[0]?.mechanic ?? null,
        });
      } catch {
        // Skip unreadable/corrupt jsonl files cleanly
      }
    }
    res.json({ sessions });
  });

  app.get('/api/sessions/:id', (req, res) => {
    try {
      const safeId = assertSafeSessionId(req.params.id);
      const persona = parsePersona(req.query.persona);
      const records = readSessionRecords(safeId);
      const analysis = sim.analyzeSession(records, persona);
      res.json({ id: safeId, records, analysis });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load session.';
      res.status(msg.includes('not found') ? 404 : 400).json({ error: msg });
    }
  });

  app.post('/api/sessions/ingest', (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const safeId = assertSafeSessionId(body.id ?? body.build_id ?? body.sessionId);
      const persona = parsePersona(body.persona);
      const records = validateRecordsInput(body);
      writeSessionRecords(safeId, records);
      const analysis = sim.analyzeSession(records, persona);
      res.status(201).json({
        id: safeId,
        recordCount: records.length,
        analysis,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid telemetry ingest.' });
    }
  });

  app.delete('/api/sessions/:id', (req, res) => {
    try {
      const safeId = assertSafeSessionId(req.params.id);
      const fullPath = resolveConfinedSessionPath(safeId);
      if (!fs.existsSync(fullPath)) {
        res.status(404).json({ error: `Session "${safeId}" not found.` });
        return;
      }
      fs.unlinkSync(fullPath);
      res.json({ deleted: true, id: safeId });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete session.' });
    }
  });

  app.post('/api/analyze', (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const persona = parsePersona(body.persona);
      const records = validateRecordsInput(body);
      res.json(sim.analyzeSession(records, persona));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Analysis failed.' });
    }
  });

  app.post('/api/compare', (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const persona = parsePersona(body.persona);
      const baseline =
        typeof body.baselineId === 'string'
          ? readSessionRecords(body.baselineId)
          : validateRecordsInput({ jsonl: body.baselineJsonl, records: body.baselineRecords });
      const candidate =
        typeof body.candidateId === 'string'
          ? readSessionRecords(body.candidateId)
          : validateRecordsInput({ jsonl: body.candidateJsonl, records: body.candidateRecords });
      res.json(sim.compareBuilds(baseline, candidate, persona));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Comparison failed.' });
    }
  });

  app.post('/api/whatif', (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const persona = parsePersona(body.persona);
      const records = validateRecordsInput(body);
      const mods = validateWhatIfMods(body.modifications);
      res.json(sim.simulateWhatIf(records, mods, persona));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'What-If simulation failed.' });
    }
  });

  app.get('/api/loop/history', (_req, res) => {
    res.json({ iterations: readLoopHistory() });
  });

  app.post('/api/loop/record', (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const buildId = assertSafeSessionId(body.build_id);
      const parentId =
        typeof body.parent_build_id === 'string' && body.parent_build_id.trim()
          ? assertSafeSessionId(body.parent_build_id)
          : null;
      if (typeof body.hypothesis !== 'string' || !body.hypothesis.trim()) {
        throw new Error('hypothesis is required.');
      }
      const scores = body.scores_by_persona as Record<PersonaKey, number> | undefined;
      if (!scores || typeof scores !== 'object') {
        throw new Error('scores_by_persona is required.');
      }
      const history = readLoopHistory();
      const entry: LoopIterationEntry = {
        iteration: history.length + 1,
        timestamp: new Date().toISOString(),
        build_id: buildId,
        parent_build_id: parentId,
        hypothesis: body.hypothesis.trim().slice(0, 600),
        root_cause_targeted:
          typeof body.root_cause_targeted === 'string' ? body.root_cause_targeted.slice(0, 120) : null,
        changes_made: Array.isArray(body.changes_made)
          ? body.changes_made.map((c) => String(c).slice(0, 300)).slice(0, 12)
          : [],
        what_if_verified: Boolean(body.what_if_verified),
        verdict: typeof body.verdict === 'string' ? body.verdict.slice(0, 40) : 'RECORDED',
        telemetry_status:
          typeof body.telemetry_status === 'string' ? body.telemetry_status.slice(0, 24) : 'VALID',
        scores_by_persona: scores,
        pareto_deltas: (body.pareto_deltas as Partial<Record<PersonaKey, number>>) ?? {},
      };
      history.push(entry);
      writeLoopHistory(history);
      res.status(201).json({ entry, iterations: history });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to record loop iteration.' });
    }
  });

  app.post('/api/loop/run-demo', (_req, res) => {
    try {
      const run = runAutonomousDemoLoop();
      for (const build of run.builds) {
        writeSessionRecords(build.build_id, build.records);
      }
      writeLoopHistory(run.iterations);
      res.json({
        iterations: run.iterations,
        comparisons: {
          v1_to_v2: {
            verdict: run.comparisons.v1_to_v2.verdict,
            remembered_fun_delta_by_persona: run.comparisons.v1_to_v2.remembered_fun_delta_by_persona,
          },
          v2_to_v3: {
            verdict: run.comparisons.v2_to_v3.verdict,
            remembered_fun_delta_by_persona: run.comparisons.v2_to_v3.remembered_fun_delta_by_persona,
          },
        },
        buildsSaved: run.builds.map((b) => b.build_id),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to execute demo loop.' });
    }
  });

  app.delete('/api/loop/history', (_req, res) => {
    if (fs.existsSync(HISTORY_FILE)) {
      fs.unlinkSync(HISTORY_FILE);
    }
    res.json({ cleared: true });
  });

  // --- FunSim v3.0 SomaEngine Embodied Affective Endpoints ---
  app.post('/api/embody/replay', (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const persona = parsePersona(body.persona);
      const maxBeats =
        typeof body.maxBeats === 'number' && Number.isFinite(body.maxBeats)
          ? Math.max(3, Math.min(24, Math.round(body.maxBeats)))
          : 12;
      const includeTimeline = body.includeTimeline !== false;
      const records = validateRecordsInput(body);
      const exp = soma.analyzeExperience(records, persona, maxBeats);
      if (!includeTimeline) {
        const { affect_timeline: _omit, ...concise } = exp;
        res.json(concise);
        return;
      }
      res.json(exp);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Embodied replay failed.' });
    }
  });

  app.post('/api/embody/start', (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const sessionId = assertSafeSessionId(body.sessionId ?? `live_${Date.now()}`);
      const persona = parsePersona(body.persona);
      if (liveEmbodiedSessions.size >= MAX_LIVE_EMBODIED && !liveEmbodiedSessions.has(sessionId)) {
        const oldestKey = liveEmbodiedSessions.keys().next().value;
        if (oldestKey) liveEmbodiedSessions.delete(oldestKey);
      }
      const session = new EmbodiedPlayerSession(sessionId, persona);
      liveEmbodiedSessions.set(sessionId, session);
      res.status(201).json({
        started: true,
        sessionId,
        persona,
        instructions:
          'Call POST /api/embody/step with each gameplay sample or event to receive live somatic telemetry, 12-emotion activations, Damasio somatic markers, cognitive modulators, and first-person monologue.',
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to start embodied session.' });
    }
  });

  app.post('/api/embody/step', (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const sessionId = assertSafeSessionId(body.sessionId);
      const session = liveEmbodiedSessions.get(sessionId);
      if (!session) {
        res.status(404).json({ error: `Live embodied session "${sessionId}" not found. Call /api/embody/start first.` });
        return;
      }
      const parsed = validateRecordsInput({ records: [body.record] });
      const stepRes = session.step(parsed[0]);
      res.json(stepRes);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Embodied step failed.' });
    }
  });

  app.post('/api/embody/probe-sensory', (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const mode = body.mode;
      if (mode === 'audio') {
        if (!Array.isArray(body.samples) || body.samples.length < 16) {
          throw new Error('samples must be a numeric array with at least 16 PCM values.');
        }
        if (body.samples.length > 441000) {
          throw new Error('samples exceeds max limit of 441,000 samples (10s @ 44.1kHz).');
        }
        const sampleRate =
          typeof body.sampleRate === 'number' && Number.isFinite(body.sampleRate)
            ? Math.round(body.sampleRate)
            : 44100;
        if (sampleRate < 8000 || sampleRate > 192000) {
          throw new Error('sampleRate must be between 8000 and 192000 Hz.');
        }
        const pcm = new Float32Array(body.samples.length);
        for (let i = 0; i < body.samples.length; i++) {
          const v = Number(body.samples[i]);
          if (!Number.isFinite(v)) throw new Error('samples must contain only finite numbers.');
          pcm[i] = Math.max(-1, Math.min(1, v));
        }
        const result = probeAudioSamples(pcm, sampleRate);
        res.json({
          mode: 'audio',
          result,
          event_fields: { audio_punch: result.audio_punch },
          sample_fields: { audio_clarity: result.audio_clarity },
        });
        return;
      }

      if (mode === 'frame') {
        const width = typeof body.width === 'number' ? Math.round(body.width) : 0;
        const height = typeof body.height === 'number' ? Math.round(body.height) : 0;
        if (width < 2 || height < 2 || width > 320 || height > 320) {
          throw new Error('Frame probe width and height must each be between 2 and 320 pixels.');
        }
        if (!Array.isArray(body.rgba) || body.rgba.length !== width * height * 4) {
          throw new Error('rgba must be an array of exact length width * height * 4.');
        }
        const rgba = new Uint8ClampedArray(body.rgba.length);
        for (let i = 0; i < body.rgba.length; i++) {
          const v = Number(body.rgba[i]);
          if (!Number.isFinite(v)) throw new Error('rgba must contain only finite numbers.');
          rgba[i] = Math.max(0, Math.min(255, Math.round(v)));
        }
        const result = probeImagePixels(rgba, width, height);
        res.json({
          mode: 'frame',
          result,
          sample_fields: {
            visual_clarity: result.visual_clarity,
            vfx_clutter: result.vfx_clutter,
            art_cohesion: result.art_cohesion,
          },
        });
        return;
      }

      throw new Error('mode must be "audio" or "frame".');
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Sensory probe failed.' });
    }
  });

  app.delete('/api/embody/:id', (req, res) => {
    try {
      const sessionId = assertSafeSessionId(req.params.id);
      const existed = liveEmbodiedSessions.delete(sessionId);
      res.json({ deleted: existed, sessionId });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid session ID.' });
    }
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.join(REPO_ROOT, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FunSim v4.0 Agent API & Visual Workbench listening on http://0.0.0.0:${PORT}`);
  });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(REPO_ROOT, 'server.ts');

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start FunSim server:', err);
    process.exit(1);
  });
}
