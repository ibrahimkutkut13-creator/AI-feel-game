/**
 * FunSim v4.0 — Real Zero-Dependency Visual Frame & Audio Signal Sensory Probes.
 *
 * Extracts real psychophysical Circuit #8 sensory telemetry directly from:
 *  1. Raw RGBA pixel buffers (screenshots, HTML Canvas frames, headless renders):
 *     - RMS luminance contrast (Peli 1990 / Reber processing fluency)
 *     - Sobel high-frequency edge congestion (`vfx_clutter`, Rosenholtz et al. 2007)
 *     - Center-vs-surround figure-ground contrast (`visual_clarity`, Pelli & Tillman 2008)
 *     - Circular hue entropy & saturation balance (`art_cohesion`)
 *  2. Raw PCM audio sample buffers (WAV/MP3 decoded via Web Audio API or Node):
 *     - Transient onset attack slope (peak energy in first 25 ms vs body)
 *     - Peak-to-RMS crest factor (impact crispness vs flat drone)
 *     - Low-frequency sub-bass punch ratio (40-180 Hz via 1-pole LP filter)
 *     - Hard-clipping ratio (`audio_clarity`)
 *     - Combined `audio_punch` (0..1) ready to feed directly into FunSim EventRecord!
 */

export interface FrameProbeResult {
  width: number;
  height: number;
  rms_luminance_contrast: number;
  edge_density: number;
  figure_ground_separation: number;
  palette_cohesion: number;
  highlight_clip_ratio: number;
  // Ready-to-feed FunSim Circuit #8 SampleRecord fields:
  visual_clarity: number;
  vfx_clutter: number;
  art_cohesion: number;
  verdict: 'CRISP_READABLE' | 'BALANCED' | 'LOW_CONTRAST_FLAT' | 'VISUAL_SOUP_CROWDED';
  summary: string;
}

export interface AudioProbeResult {
  duration_ms: number;
  sample_rate: number;
  rms_db: number;
  peak_amplitude: number;
  crest_factor_db: number;
  transient_attack_ratio: number;
  low_end_weight: number;
  clipping_ratio: number;
  // Ready-to-feed FunSim Circuit #8 EventRecord / SampleRecord fields:
  audio_punch: number;
  audio_clarity: number;
  verdict: 'PUNCHY_JUICY_HIT' | 'CLEAN_IMPACT' | 'FLAT_WEAK_SFX' | 'CLIPPED_HARSH';
  summary: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function roundTo(v: number, digits = 3): number {
  const m = 10 ** digits;
  return Math.round(v * m) / m;
}

/**
 * Analyzes an RGBA pixel buffer (length === width * height * 4, values 0..255).
 * Automatically subsamples large frames to <= 160px on the longest edge for fast deterministic analysis.
 */
export function probeImagePixels(
  rgba: Uint8ClampedArray | Uint8Array | number[],
  width: number,
  height: number
): FrameProbeResult {
  if (width < 2 || height < 2 || rgba.length < width * height * 4) {
    throw new Error('Invalid RGBA pixel buffer dimensions.');
  }

  // Deterministic stride downsampling for fast O(N) processing on full-HD frames
  const maxDim = Math.max(width, height);
  const stride = Math.max(1, Math.floor(maxDim / 160));
  const w = Math.max(2, Math.floor(width / stride));
  const h = Math.max(2, Math.floor(height / stride));

  const lum = new Float64Array(w * h);
  const hueBins = new Float64Array(12);
  let satSum = 0;
  let highSatCount = 0;
  let highlightClip = 0;
  let lumSum = 0;

  for (let y = 0; y < h; y++) {
    const sy = y * stride;
    for (let x = 0; x < w; x++) {
      const sx = x * stride;
      const idx = (sy * width + sx) * 4;
      const r = rgba[idx] / 255;
      const g = rgba[idx + 1] / 255;
      const b = rgba[idx + 2] / 255;

      // Rec. 709 relative luminance
      const yVal = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      lum[y * w + x] = yVal;
      lumSum += yVal;
      if (yVal >= 0.96) highlightClip++;

      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const delta = maxC - minC;
      const sat = maxC > 1e-6 ? delta / maxC : 0;
      satSum += sat;
      if (sat > 0.78) highSatCount++;

      if (sat > 0.14 && delta > 1e-6) {
        let hue = 0;
        if (maxC === r) hue = ((g - b) / delta) % 6;
        else if (maxC === g) hue = (b - r) / delta + 2;
        else hue = (r - g) / delta + 4;
        if (hue < 0) hue += 6;
        const bin = Math.min(11, Math.floor(hue * 2));
        hueBins[bin] += sat;
      }
    }
  }

  const totalPx = w * h;
  const meanLum = lumSum / totalPx;
  let varSum = 0;
  for (let i = 0; i < totalPx; i++) {
    const d = lum[i] - meanLum;
    varSum += d * d;
  }
  const rmsContrast = Math.sqrt(varSum / totalPx);

  // Sobel edge magnitude density (Rosenholtz visual clutter proxy)
  let edgeSum = 0;
  let strongEdgeCount = 0;
  let interiorCount = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const tl = lum[(y - 1) * w + (x - 1)];
      const tc = lum[(y - 1) * w + x];
      const tr = lum[(y - 1) * w + (x + 1)];
      const ml = lum[y * w + (x - 1)];
      const mr = lum[y * w + (x + 1)];
      const bl = lum[(y + 1) * w + (x - 1)];
      const bc = lum[(y + 1) * w + x];
      const br = lum[(y + 1) * w + (x + 1)];
      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.sqrt(gx * gx + gy * gy) / 4.0;
      edgeSum += mag;
      if (mag > 0.18) strongEdgeCount++;
      interiorCount++;
    }
  }
  const meanEdge = interiorCount > 0 ? edgeSum / interiorCount : 0;
  const strongEdgeRatio = interiorCount > 0 ? strongEdgeCount / interiorCount : 0;
  const edgeDensity = clamp(0.6 * strongEdgeRatio + 0.4 * clamp(meanEdge / 0.35, 0, 1), 0, 1);

  // Figure-ground center-vs-surround luminance separation (focal zone vs outer periphery)
  const cx0 = Math.floor(w * 0.28);
  const cx1 = Math.ceil(w * 0.72);
  const cy0 = Math.floor(h * 0.25);
  const cy1 = Math.ceil(h * 0.75);
  let centerSum = 0;
  let centerN = 0;
  let surroundSum = 0;
  let surroundN = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = lum[y * w + x];
      if (x >= cx0 && x < cx1 && y >= cy0 && y < cy1) {
        centerSum += v;
        centerN++;
      } else {
        surroundSum += v;
        surroundN++;
      }
    }
  }
  const centerMean = centerN > 0 ? centerSum / centerN : meanLum;
  const surroundMean = surroundN > 0 ? surroundSum / surroundN : meanLum;
  const figureGround = clamp(
    0.55 * clamp(Math.abs(centerMean - surroundMean) / 0.28, 0, 1) +
      0.45 * clamp(rmsContrast / 0.26, 0, 1),
    0,
    1
  );

  // Palette harmony via normalized hue entropy + saturation balance
  let totalHueWeight = 0;
  for (let i = 0; i < 12; i++) totalHueWeight += hueBins[i];
  let hueEntropy = 0;
  if (totalHueWeight > 1e-6) {
    for (let i = 0; i < 12; i++) {
      const p = hueBins[i] / totalHueWeight;
      if (p > 1e-9) hueEntropy -= p * Math.log2(p);
    }
    hueEntropy /= Math.log2(12); // 0 = single cohesive hue family, 1 = rainbow noise
  }
  const highlightClipRatio = highlightClip / totalPx;
  const highSatRatio = highSatCount / totalPx;
  const meanSat = satSum / totalPx;

  // VFX clutter combines dense high-frequency edge congestion, excessive neon saturation & highlight blowout
  const vfxClutter = clamp(
    0.62 * clamp((edgeDensity - 0.16) / 0.62, 0, 1) +
      0.22 * clamp((highSatRatio - 0.22) / 0.55, 0, 1) +
      0.16 * clamp((highlightClipRatio - 0.08) / 0.35, 0, 1),
    0,
    1
  );

  // Visual clarity rewards clean figure-ground contrast and penalizes Pelli crowding/clutter
  const visualClarity = clamp(
    (0.55 * figureGround + 0.45 * clamp(rmsContrast / 0.24, 0, 1)) * (1.0 - 0.68 * vfxClutter),
    0.05,
    1.0
  );

  // Art cohesion rewards intentional limited palettes (low-mid hue entropy) & clean value distribution
  const satBalance = 1.0 - clamp(Math.abs(meanSat - 0.42) / 0.55, 0, 0.75);
  const paletteCohesion = clamp(
    (0.55 * (1.0 - 0.72 * hueEntropy) + 0.45 * satBalance) * (1.0 - 0.45 * vfxClutter),
    0.1,
    1.0
  );

  let verdict: FrameProbeResult['verdict'];
  let summary: string;
  if (vfxClutter >= 0.55 || (edgeDensity >= 0.62 && visualClarity < 0.48)) {
    verdict = 'VISUAL_SOUP_CROWDED';
    summary = `High visual clutter (${Math.round(vfxClutter * 100)}%) and dense edge noise (${Math.round(edgeDensity * 100)}%) crowd the frame — simplify background detail or trim overlapping VFX.`;
  } else if (visualClarity < 0.45 || rmsContrast < 0.1) {
    verdict = 'LOW_CONTRAST_FLAT';
    summary = `Low luminance contrast (${rmsContrast.toFixed(2)}) blurs figure-ground separation — brighten key silhouettes or deepen background values.`;
  } else if (visualClarity >= 0.7 && vfxClutter <= 0.32 && paletteCohesion >= 0.65) {
    verdict = 'CRISP_READABLE';
    summary = `Strong figure-ground readability (${Math.round(visualClarity * 100)}%), clean palette cohesion (${Math.round(paletteCohesion * 100)}%), and uncluttered VFX framing.`;
  } else {
    verdict = 'BALANCED';
    summary = `Readable scene (clarity ${Math.round(visualClarity * 100)}%, clutter ${Math.round(vfxClutter * 100)}%, cohesion ${Math.round(paletteCohesion * 100)}%).`;
  }

  return {
    width,
    height,
    rms_luminance_contrast: roundTo(rmsContrast),
    edge_density: roundTo(edgeDensity),
    figure_ground_separation: roundTo(figureGround),
    palette_cohesion: roundTo(paletteCohesion),
    highlight_clip_ratio: roundTo(highlightClipRatio),
    visual_clarity: roundTo(visualClarity),
    vfx_clutter: roundTo(vfxClutter),
    art_cohesion: roundTo(paletteCohesion),
    verdict,
    summary,
  };
}

/**
 * Analyzes mono PCM float samples in [-1, 1] at sampleRate Hz.
 * Measures real impact punch (transient attack + crest factor + sub-bass weight) and audio clarity.
 */
export function probeAudioSamples(
  samples: Float32Array | number[],
  sampleRate = 44100
): AudioProbeResult {
  const n = samples.length;
  if (n < 16 || sampleRate <= 0) {
    throw new Error('Audio buffer must contain at least 16 PCM samples.');
  }

  let sumSq = 0;
  let peak = 0;
  let clipped = 0;

  // 1-pole low-pass filter around 180 Hz to isolate sub-bass physical thump
  const rc = 1 / (2 * Math.PI * 180);
  const dt = 1 / sampleRate;
  const alpha = dt / (rc + dt);
  let lp = 0;
  let lpSumSq = 0;

  // Find onset index (first sample exceeding 12% of peak)
  for (let i = 0; i < n; i++) {
    const s = samples[i];
    const absS = Math.abs(s);
    if (absS > peak) peak = absS;
    if (absS >= 0.985) clipped++;
    sumSq += s * s;
    lp = lp + alpha * (s - lp);
    lpSumSq += lp * lp;
  }

  const rms = Math.sqrt(sumSq / n);
  const rmsDb = rms > 1e-7 ? 20 * Math.log10(rms) : -96.0;
  const crestRatio = rms > 1e-7 ? peak / rms : 1.0;
  const crestDb = 20 * Math.log10(Math.max(1.0, crestRatio));
  const clippingRatio = clipped / n;
  const lowEndWeight = sumSq > 1e-10 ? clamp(Math.sqrt(lpSumSq / sumSq), 0, 1) : 0;

  // Transient attack sharpness: RMS of first 35ms after onset vs remaining tail RMS
  let onsetIdx = 0;
  const onsetThresh = Math.max(0.02, peak * 0.12);
  for (let i = 0; i < n; i++) {
    if (Math.abs(samples[i]) >= onsetThresh) {
      onsetIdx = i;
      break;
    }
  }
  const attackLen = Math.min(n - onsetIdx, Math.max(8, Math.floor(sampleRate * 0.035)));
  let attackSq = 0;
  for (let i = onsetIdx; i < onsetIdx + attackLen; i++) {
    attackSq += samples[i] * samples[i];
  }
  const attackRms = Math.sqrt(attackSq / Math.max(1, attackLen));
  const tailStart = onsetIdx + attackLen;
  const tailLen = n - tailStart;
  let tailRms = rms;
  if (tailLen >= 16) {
    let tailSq = 0;
    for (let i = tailStart; i < n; i++) tailSq += samples[i] * samples[i];
    tailRms = Math.sqrt(tailSq / tailLen);
  }
  const transientAttackRatio = clamp(attackRms / Math.max(1e-5, tailRms * 1.15 + 0.01), 0, 6);

  // Map DSP features to FunSim audio_punch (0..1) and audio_clarity (0..1)
  const loudnessScore = clamp((rmsDb + 42.0) / 30.0, 0, 1);
  const transientScore = clamp((transientAttackRatio - 0.85) / 2.2, 0, 1);
  const crestScore = clamp((crestDb - 4.0) / 11.0, 0, 1);
  const bassScore = clamp((lowEndWeight - 0.14) / 0.45, 0, 1);
  const clipPenalty = clamp((clippingRatio - 0.015) / 0.12, 0, 1);

  const audioPunch = clamp(
    (0.34 * transientScore + 0.28 * bassScore + 0.22 * crestScore + 0.16 * loudnessScore) *
      (1.0 - 0.45 * clipPenalty),
    0,
    1
  );
  const audioClarity = clamp(
    (0.55 + 0.35 * clamp(1.0 - Math.abs(crestDb - 11.0) / 16.0, 0, 1) + 0.1 * loudnessScore) *
      (1.0 - 0.8 * clipPenalty),
    0.05,
    1.0
  );

  let verdict: AudioProbeResult['verdict'];
  let summary: string;
  if (clippingRatio >= 0.05) {
    verdict = 'CLIPPED_HARSH';
    summary = `Severe digital clipping (${(clippingRatio * 100).toFixed(1)}% samples) degrades audio clarity — lower limiter ceiling or soften distortion.`;
  } else if (audioPunch >= 0.68) {
    verdict = 'PUNCHY_JUICY_HIT';
    summary = `Crisp physical transient (crest ${crestDb.toFixed(1)} dB, sub-bass ${Math.round(lowEndWeight * 100)}%) — ideal visceral impact punch (${audioPunch.toFixed(2)}).`;
  } else if (audioPunch >= 0.42) {
    verdict = 'CLEAN_IMPACT';
    summary = `Clean audible cue (punch ${audioPunch.toFixed(2)}, clarity ${audioClarity.toFixed(2)}). Add a 60-120 Hz sub-thump layer for heavier melee/boss hits.`;
  } else {
    verdict = 'FLAT_WEAK_SFX';
    summary = `Weak transient attack or thin low-end (punch ${audioPunch.toFixed(2)}, crest ${crestDb.toFixed(1)} dB) — hits will feel dry unless layered with a sharper onset + low thump.`;
  }

  return {
    duration_ms: roundTo((n / sampleRate) * 1000, 1),
    sample_rate: sampleRate,
    rms_db: roundTo(rmsDb, 1),
    peak_amplitude: roundTo(peak, 3),
    crest_factor_db: roundTo(crestDb, 1),
    transient_attack_ratio: roundTo(transientAttackRatio, 2),
    low_end_weight: roundTo(lowEndWeight, 3),
    clipping_ratio: roundTo(clippingRatio, 4),
    audio_punch: roundTo(audioPunch),
    audio_clarity: roundTo(audioClarity),
    verdict,
    summary,
  };
}
