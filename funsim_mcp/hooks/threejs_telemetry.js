/**
 * FunSim v4.0 (SomaEngine + Circuit #8 Multisensory Craft & Juice) Lightweight Telemetry & Live Embodiment Hook for Three.js / WebGL Games.
 * Emits Universal JSONL records compatible with FunSim Visual Workbench, MCP Server,
 * and optional live HTTP embodiment (/api/embody/start + /api/embody/step).
 */
export class FunSimRecorder {
  constructor(sampleIntervalSec = 0.5, { measureFrameStats = false } = {}) {
    this.sampleInterval = sampleIntervalSec;
    this.measureFrameStats = Boolean(measureFrameStats);
    this.records = [];
    this.t = 0;
    this.accum = 0;
    this.inputCount = 0;
    this.frameDts = [];
    this.zone = 'start_zone';
    this._onInput = () => { this.inputCount += 1; };
  }

  start() {
    this.records = [];
    this.t = 0;
    this.accum = 0;
    this.inputCount = 0;
    this.frameDts = [];
    window.addEventListener('keydown', this._onInput);
    window.addEventListener('pointerdown', this._onInput);
  }

  stop() {
    window.removeEventListener('keydown', this._onInput);
    window.removeEventListener('pointerdown', this._onInput);
  }

  tick(
    dtSec,
    {
      tempo = 0.2,
      threat = 0.1,
      progressRate = 0.0,
      zone = this.zone,
      fps,
      frameJitterMs,
      inputLatencyMs,
      animSmoothness,
      visualClarity,
      vfxClutter,
      artCohesion,
      musicEnergy,
      audioClarity,
    } = {}
  ) {
    this.zone = zone;
    const safeDt = Math.max(0.0001, Number(dtSec) || 0.0167);
    this.t += safeDt;
    this.accum += safeDt;
    this.frameDts.push(safeDt);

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

      const hasAnySensory =
        this.measureFrameStats ||
        fps !== undefined ||
        frameJitterMs !== undefined ||
        inputLatencyMs !== undefined ||
        animSmoothness !== undefined ||
        visualClarity !== undefined ||
        vfxClutter !== undefined ||
        artCohesion !== undefined ||
        musicEnergy !== undefined ||
        audioClarity !== undefined;

      if (hasAnySensory) {
        const meanDt = this.frameDts.reduce((a, b) => a + b, 0) / Math.max(1, this.frameDts.length);
        const autoFps = Math.max(1, Math.min(240, 1.0 / meanDt));
        const variance =
          this.frameDts.reduce((acc, d) => acc + (d - meanDt) ** 2, 0) / Math.max(1, this.frameDts.length);
        const autoJitterMs = Math.sqrt(variance) * 1000.0;

        sample.fps = Number((fps !== undefined ? fps : autoFps).toFixed(1));
        sample.frame_jitter_ms = Number((frameJitterMs !== undefined ? frameJitterMs : autoJitterMs).toFixed(2));
        if (inputLatencyMs !== undefined) sample.input_latency_ms = Number(Math.max(0, inputLatencyMs).toFixed(1));
        if (animSmoothness !== undefined) sample.anim_smoothness = Math.max(0, Math.min(1, animSmoothness));
        if (visualClarity !== undefined) sample.visual_clarity = Math.max(0, Math.min(1, visualClarity));
        if (vfxClutter !== undefined) sample.vfx_clutter = Math.max(0, Math.min(1, vfxClutter));
        if (artCohesion !== undefined) sample.art_cohesion = Math.max(0, Math.min(1, artCohesion));
        if (musicEnergy !== undefined) sample.music_energy = Math.max(0, Math.min(1, musicEnergy));
        if (audioClarity !== undefined) sample.audio_clarity = Math.max(0, Math.min(1, audioClarity));
      }

      this.frameDts = [];
      this.records.push(sample);
      this.accum = 0;
      return sample;
    }
    return null;
  }

  logEvent({
    type,
    mechanic,
    intensity = 0.5,
    outcome = 0.0,
    difficulty = 0.5,
    agencyCoherence = 0.9,
    hitstopMs,
    cameraImpulse,
    vfxIntensity,
    audioPunch,
    avSyncMs,
    hapticKick,
  }) {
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
    if (hitstopMs !== undefined) ev.hitstop_ms = Number(Math.max(0, hitstopMs).toFixed(1));
    if (cameraImpulse !== undefined) ev.camera_impulse = Math.max(0, Math.min(1, cameraImpulse));
    if (vfxIntensity !== undefined) ev.vfx_intensity = Math.max(0, Math.min(1, vfxIntensity));
    if (audioPunch !== undefined) ev.audio_punch = Math.max(0, Math.min(1, audioPunch));
    if (avSyncMs !== undefined) ev.av_sync_ms = Number(Math.max(0, avSyncMs).toFixed(1));
    if (hapticKick !== undefined) ev.haptic_kick = Math.max(0, Math.min(1, hapticKick));
    this.records.push(ev);
    return ev;
  }

  /** Optional live embodiment: send a sample/event to FunSim v4.0 Express API for real-time felt state. */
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
