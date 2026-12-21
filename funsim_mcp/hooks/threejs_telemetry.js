/**
 * FunSim v3.0 (SomaEngine) Lightweight Telemetry & Live Embodiment Hook for Three.js / WebGL Games.
 * Emits Universal JSONL records compatible with FunSim Visual Workbench, MCP Server,
 * and optional live HTTP embodiment (/api/embody/start + /api/embody/step).
 */
export class FunSimRecorder {
  constructor(sampleIntervalSec = 0.5) {
    this.sampleInterval = sampleIntervalSec;
    this.records = [];
    this.t = 0;
    this.accum = 0;
    this.inputCount = 0;
    this.zone = 'start_zone';
    this._onInput = () => { this.inputCount += 1; };
  }

  start() {
    this.records = [];
    this.t = 0;
    this.accum = 0;
    this.inputCount = 0;
    window.addEventListener('keydown', this._onInput);
    window.addEventListener('pointerdown', this._onInput);
  }

  stop() {
    window.removeEventListener('keydown', this._onInput);
    window.removeEventListener('pointerdown', this._onInput);
  }

  tick(dtSec, { tempo = 0.2, threat = 0.1, progressRate = 0.0, zone = this.zone } = {}) {
    this.zone = zone;
    this.t += dtSec;
    this.accum += dtSec;
    if (this.accum >= this.sampleInterval) {
      const inputRate = Math.max(0, Math.min(1, this.inputCount / (this.accum * 4.0)));
      this.inputCount = 0;
      const sample = {
        kind: 'sample',
        t: Number(this.t.toFixed(2)),
        zone: this.zone,
        tempo: Math.max(0, Math.min(1, tempo)),
        threat: Math.max(0, Math.min(1, threat)),
        input_rate: Number(inputRate.toFixed(3)),
        progress_rate: Math.max(-1, Math.min(1, progressRate)),
      };
      this.records.push(sample);
      this.accum = 0;
      return sample;
    }
    return null;
  }

  logEvent({ type, mechanic, intensity = 0.5, outcome = 0.0, difficulty = 0.5, agencyCoherence = 0.9 }) {
    const ev = {
      kind: 'event',
      t: Number(this.t.toFixed(2)),
      zone: this.zone,
      type,
      mechanic,
      intensity: Math.max(0, Math.min(1, intensity)),
      outcome: Math.max(-1, Math.min(1, outcome)),
      difficulty: Math.max(0, Math.min(1, difficulty)),
      agency_coherence: Math.max(0, Math.min(1, agencyCoherence)),
    };
    this.records.push(ev);
    return ev;
  }

  /** Optional live embodiment: send a sample/event to FunSim v3.0 Express API for real-time felt state. */
  async sendLiveEmbodyStep(baseUrl, sessionId, record) {
    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/api/embody/step`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, record }),
    });
    if (!res.ok) throw new Error(`FunSim embody step failed: ${res.status}`);
    return res.json();
  }

  toJSONL() {
    return this.records.map((r) => JSON.stringify(r)).join('\n');
  }
}
