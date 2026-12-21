import type { EventRecord, SampleRecord, TelemetryRecord } from './types';

export interface ParsedJSONLResult {
  records: TelemetryRecord[];
  errors: string[];
  sampleCount: number;
  eventCount: number;
}

export function parseJSONL(text: string): ParsedJSONLResult {
  const records: TelemetryRecord[] = [];
  const errors: string[] = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) return;
    try {
      const obj = JSON.parse(line) as Record<string, unknown>;
      if (obj.kind !== 'sample' && obj.kind !== 'event') {
        errors.push(`Line ${i + 1}: missing valid "kind" ("sample" or "event").`);
        return;
      }
      if (typeof obj.t !== 'number' || Number.isNaN(obj.t)) {
        errors.push(`Line ${i + 1}: missing numeric "t" timestamp.`);
        return;
      }
      if (obj.kind === 'sample') {
        const rec: SampleRecord = {
          kind: 'sample',
          t: obj.t,
          zone: String(obj.zone ?? 'unknown'),
          tempo: clamp01(Number(obj.tempo ?? 0.2)),
          threat: clamp01(Number(obj.threat ?? 0.1)),
          input_rate: clamp01(Number(obj.input_rate ?? 0.2)),
          progress_rate:
            typeof obj.progress_rate === 'number'
              ? Math.max(-1, Math.min(1, obj.progress_rate))
              : undefined,
        };
        records.push(rec);
      } else {
        const rec: EventRecord = {
          kind: 'event',
          t: obj.t,
          zone: String(obj.zone ?? 'unknown'),
          type: String(obj.type ?? 'challenge_win'),
          mechanic: String(obj.mechanic ?? 'unknown_mechanic'),
          intensity: clamp01(Number(obj.intensity ?? 0.5)),
          outcome: Math.max(-1, Math.min(1, Number(obj.outcome ?? 0))),
          difficulty: clamp01(Number(obj.difficulty ?? 0.5)),
          agency_coherence: clamp01(Number(obj.agency_coherence ?? 0.85)),
        };
        records.push(rec);
      }
    } catch (err) {
      errors.push(`Line ${i + 1}: invalid JSON (${(err as Error).message}).`);
    }
  });

  records.sort((a, b) => a.t - b.t);
  return {
    records,
    errors,
    sampleCount: records.filter((r) => r.kind === 'sample').length,
    eventCount: records.filter((r) => r.kind === 'event').length,
  };
}

export function serializeJSONL(records: TelemetryRecord[]): string {
  return records.map((r) => JSON.stringify(r)).join('\n');
}

function clamp01(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export function extractUniqueMechanics(records: TelemetryRecord[]): string[] {
  const set = new Set<string>();
  for (const r of records) {
    if (r.kind === 'event') set.add(r.mechanic);
  }
  return Array.from(set).sort();
}
