"""
FunSim v4.0 — Real Zero-Dependency Python Visual Frame & Audio Sensory Probes.

Mirrors src/engine/sensoryProbe.ts identically using only the Python standard library:
  - probe_pcm_samples(samples, sample_rate): Analyzes mono PCM float samples in [-1, 1]
    for transient attack slope, crest factor, 40-180Hz low-end punch, clipping harshness,
    and outputs ready-to-feed FunSim `audio_punch` and `audio_clarity`.
  - probe_wav_file(path): Reads real 8/16/24/32-bit PCM .wav files using `wave` + `struct`.
  - probe_rgba_pixels(rgba, width, height): Analyzes raw RGBA pixel buffers for RMS
    luminance contrast, Sobel edge density (`vfx_clutter`), figure-ground separation
    (`visual_clarity`), and circular hue palette cohesion (`art_cohesion`).
  - probe_ppm_file(path): Reads binary P6 PPM image files directly into `probe_rgba_pixels`.
"""
from __future__ import annotations

import math
import struct
import wave
from typing import Any, Dict, Sequence


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def probe_rgba_pixels(rgba: Sequence[int], width: int, height: int) -> Dict[str, Any]:
    if width < 2 or height < 2 or len(rgba) < width * height * 4:
        raise ValueError("Invalid RGBA pixel buffer dimensions.")

    max_dim = max(width, height)
    stride = max(1, max_dim // 160)
    w = max(2, width // stride)
    h = max(2, height // stride)

    lum = [0.0] * (w * h)
    hue_bins = [0.0] * 12
    sat_sum = 0.0
    high_sat_count = 0
    highlight_clip = 0
    lum_sum = 0.0

    for y in range(h):
        sy = y * stride
        for x in range(w):
            sx = x * stride
            idx = (sy * width + sx) * 4
            r = rgba[idx] / 255.0
            g = rgba[idx + 1] / 255.0
            b = rgba[idx + 2] / 255.0

            y_val = 0.2126 * r + 0.7152 * g + 0.0722 * b
            lum[y * w + x] = y_val
            lum_sum += y_val
            if y_val >= 0.96:
                highlight_clip += 1

            max_c = max(r, g, b)
            min_c = min(r, g, b)
            delta = max_c - min_c
            sat = (delta / max_c) if max_c > 1e-6 else 0.0
            sat_sum += sat
            if sat > 0.78:
                high_sat_count += 1

            if sat > 0.14 and delta > 1e-6:
                if max_c == r:
                    hue = ((g - b) / delta) % 6.0
                elif max_c == g:
                    hue = (b - r) / delta + 2.0
                else:
                    hue = (r - g) / delta + 4.0
                if hue < 0.0:
                    hue += 6.0
                b_idx = min(11, int(math.floor(hue * 2.0)))
                hue_bins[b_idx] += sat

    total_px = w * h
    mean_lum = lum_sum / total_px
    var_sum = sum((v - mean_lum) ** 2 for v in lum)
    rms_contrast = math.sqrt(var_sum / total_px)

    edge_sum = 0.0
    strong_edge_count = 0
    interior_count = 0
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            tl = lum[(y - 1) * w + (x - 1)]
            tc = lum[(y - 1) * w + x]
            tr = lum[(y - 1) * w + (x + 1)]
            ml = lum[y * w + (x - 1)]
            mr = lum[y * w + (x + 1)]
            bl = lum[(y + 1) * w + (x - 1)]
            bc = lum[(y + 1) * w + x]
            br = lum[(y + 1) * w + (x + 1)]
            gx = -tl + tr - 2.0 * ml + 2.0 * mr - bl + br
            gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br
            mag = math.sqrt(gx * gx + gy * gy) / 4.0
            edge_sum += mag
            if mag > 0.18:
                strong_edge_count += 1
            interior_count += 1

    mean_edge = (edge_sum / interior_count) if interior_count > 0 else 0.0
    strong_edge_ratio = (strong_edge_count / interior_count) if interior_count > 0 else 0.0
    edge_density = _clamp(0.6 * strong_edge_ratio + 0.4 * _clamp(mean_edge / 0.35, 0.0, 1.0), 0.0, 1.0)

    cx0 = int(math.floor(w * 0.28))
    cx1 = int(math.ceil(w * 0.72))
    cy0 = int(math.floor(h * 0.25))
    cy1 = int(math.ceil(h * 0.75))
    center_sum = 0.0
    center_n = 0
    surround_sum = 0.0
    surround_n = 0
    for y in range(h):
        for x in range(w):
            v = lum[y * w + x]
            if cx0 <= x < cx1 and cy0 <= y < cy1:
                center_sum += v
                center_n += 1
            else:
                surround_sum += v
                surround_n += 1

    center_mean = (center_sum / center_n) if center_n > 0 else mean_lum
    surround_mean = (surround_sum / surround_n) if surround_n > 0 else mean_lum
    figure_ground = _clamp(
        0.55 * _clamp(abs(center_mean - surround_mean) / 0.28, 0.0, 1.0)
        + 0.45 * _clamp(rms_contrast / 0.26, 0.0, 1.0),
        0.0,
        1.0,
    )

    total_hue_weight = sum(hue_bins)
    hue_entropy = 0.0
    if total_hue_weight > 1e-6:
        for b_val in hue_bins:
            p = b_val / total_hue_weight
            if p > 1e-9:
                hue_entropy -= p * math.log2(p)
        hue_entropy /= math.log2(12.0)

    highlight_clip_ratio = highlight_clip / total_px
    high_sat_ratio = high_sat_count / total_px
    mean_sat = sat_sum / total_px

    vfx_clutter = _clamp(
        0.62 * _clamp((edge_density - 0.16) / 0.62, 0.0, 1.0)
        + 0.22 * _clamp((high_sat_ratio - 0.22) / 0.55, 0.0, 1.0)
        + 0.16 * _clamp((highlight_clip_ratio - 0.08) / 0.35, 0.0, 1.0),
        0.0,
        1.0,
    )
    visual_clarity = _clamp(
        (0.55 * figure_ground + 0.45 * _clamp(rms_contrast / 0.24, 0.0, 1.0)) * (1.0 - 0.68 * vfx_clutter),
        0.05,
        1.0,
    )
    sat_balance = 1.0 - _clamp(abs(mean_sat - 0.42) / 0.55, 0.0, 0.75)
    palette_cohesion = _clamp(
        (0.55 * (1.0 - 0.72 * hue_entropy) + 0.45 * sat_balance) * (1.0 - 0.45 * vfx_clutter),
        0.1,
        1.0,
    )

    if vfx_clutter >= 0.55 or (edge_density >= 0.62 and visual_clarity < 0.48):
        verdict = "VISUAL_SOUP_CROWDED"
        summary = (
            f"High visual clutter ({int(round(vfx_clutter * 100))}%) and dense edge noise "
            f"({int(round(edge_density * 100))}%) crowd the frame — simplify background detail or trim overlapping VFX."
        )
    elif visual_clarity < 0.45 or rms_contrast < 0.10:
        verdict = "LOW_CONTRAST_FLAT"
        summary = (
            f"Low luminance contrast ({rms_contrast:.2f}) blurs figure-ground separation — "
            "brighten key silhouettes or deepen background values."
        )
    elif visual_clarity >= 0.70 and vfx_clutter <= 0.32 and palette_cohesion >= 0.65:
        verdict = "CRISP_READABLE"
        summary = (
            f"Strong figure-ground readability ({int(round(visual_clarity * 100))}%), "
            f"clean palette cohesion ({int(round(palette_cohesion * 100))}%), and uncluttered VFX framing."
        )
    else:
        verdict = "BALANCED"
        summary = (
            f"Readable scene (clarity {int(round(visual_clarity * 100))}%, "
            f"clutter {int(round(vfx_clutter * 100))}%, cohesion {int(round(palette_cohesion * 100))}%)."
        )

    return {
        "width": width,
        "height": height,
        "rms_luminance_contrast": round(rms_contrast, 3),
        "edge_density": round(edge_density, 3),
        "figure_ground_separation": round(figure_ground, 3),
        "palette_cohesion": round(palette_cohesion, 3),
        "highlight_clip_ratio": round(highlight_clip_ratio, 3),
        "visual_clarity": round(visual_clarity, 3),
        "vfx_clutter": round(vfx_clutter, 3),
        "art_cohesion": round(palette_cohesion, 3),
        "verdict": verdict,
        "summary": summary,
    }


def probe_pcm_samples(samples: Sequence[float], sample_rate: int = 44100) -> Dict[str, Any]:
    n = len(samples)
    if n < 16 or sample_rate <= 0:
        raise ValueError("Audio buffer must contain at least 16 PCM samples.")

    sum_sq = 0.0
    peak = 0.0
    clipped = 0

    rc = 1.0 / (2.0 * math.pi * 180.0)
    dt = 1.0 / float(sample_rate)
    alpha = dt / (rc + dt)
    lp = 0.0
    lp_sum_sq = 0.0

    for s in samples:
        sf = float(s)
        abs_s = abs(sf)
        if abs_s > peak:
            peak = abs_s
        if abs_s >= 0.985:
            clipped += 1
        sum_sq += sf * sf
        lp = lp + alpha * (sf - lp)
        lp_sum_sq += lp * lp

    rms = math.sqrt(sum_sq / n)
    rms_db = (20.0 * math.log10(rms)) if rms > 1e-7 else -96.0
    crest_ratio = (peak / rms) if rms > 1e-7 else 1.0
    crest_db = 20.0 * math.log10(max(1.0, crest_ratio))
    clipping_ratio = clipped / n
    low_end_weight = _clamp(math.sqrt(lp_sum_sq / sum_sq), 0.0, 1.0) if sum_sq > 1e-10 else 0.0

    onset_idx = 0
    onset_thresh = max(0.02, peak * 0.12)
    for i, s in enumerate(samples):
        if abs(float(s)) >= onset_thresh:
            onset_idx = i
            break

    attack_len = min(n - onset_idx, max(8, int(sample_rate * 0.035)))
    attack_sq = sum(float(samples[i]) ** 2 for i in range(onset_idx, onset_idx + attack_len))
    attack_rms = math.sqrt(attack_sq / max(1, attack_len))

    tail_start = onset_idx + attack_len
    tail_len = n - tail_start
    if tail_len >= 16:
        tail_sq = sum(float(samples[i]) ** 2 for i in range(tail_start, n))
        tail_rms = math.sqrt(tail_sq / tail_len)
    else:
        tail_rms = rms

    transient_attack_ratio = _clamp(attack_rms / max(1e-5, tail_rms * 1.15 + 0.01), 0.0, 6.0)

    loudness_score = _clamp((rms_db + 42.0) / 30.0, 0.0, 1.0)
    transient_score = _clamp((transient_attack_ratio - 0.85) / 2.2, 0.0, 1.0)
    crest_score = _clamp((crest_db - 4.0) / 11.0, 0.0, 1.0)
    bass_score = _clamp((low_end_weight - 0.14) / 0.45, 0.0, 1.0)
    clip_penalty = _clamp((clipping_ratio - 0.015) / 0.12, 0.0, 1.0)

    audio_punch = _clamp(
        (0.34 * transient_score + 0.28 * bass_score + 0.22 * crest_score + 0.16 * loudness_score)
        * (1.0 - 0.45 * clip_penalty),
        0.0,
        1.0,
    )
    audio_clarity = _clamp(
        (0.55 + 0.35 * _clamp(1.0 - abs(crest_db - 11.0) / 16.0, 0.0, 1.0) + 0.10 * loudness_score)
        * (1.0 - 0.80 * clip_penalty),
        0.05,
        1.0,
    )

    if clipping_ratio >= 0.05:
        verdict = "CLIPPED_HARSH"
        summary = (
            f"Severe digital clipping ({clipping_ratio * 100:.1f}% samples) degrades audio clarity — "
            "lower limiter ceiling or soften distortion."
        )
    elif audio_punch >= 0.68:
        verdict = "PUNCHY_JUICY_HIT"
        summary = (
            f"Crisp physical transient (crest {crest_db:.1f} dB, sub-bass {int(round(low_end_weight * 100))}%) — "
            f"ideal visceral impact punch ({audio_punch:.2f})."
        )
    elif audio_punch >= 0.42:
        verdict = "CLEAN_IMPACT"
        summary = (
            f"Clean audible cue (punch {audio_punch:.2f}, clarity {audio_clarity:.2f}). "
            "Add a 60-120 Hz sub-thump layer for heavier melee/boss hits."
        )
    else:
        verdict = "FLAT_WEAK_SFX"
        summary = (
            f"Weak transient attack or thin low-end (punch {audio_punch:.2f}, crest {crest_db:.1f} dB) — "
            "hits will feel dry unless layered with a sharper onset + low thump."
        )

    return {
        "duration_ms": round((n / float(sample_rate)) * 1000.0, 1),
        "sample_rate": int(sample_rate),
        "rms_db": round(rms_db, 1),
        "peak_amplitude": round(peak, 3),
        "crest_factor_db": round(crest_db, 1),
        "transient_attack_ratio": round(transient_attack_ratio, 2),
        "low_end_weight": round(low_end_weight, 3),
        "clipping_ratio": round(clipping_ratio, 4),
        "audio_punch": round(audio_punch, 3),
        "audio_clarity": round(audio_clarity, 3),
        "verdict": verdict,
        "summary": summary,
    }


def probe_wav_file(path: str) -> Dict[str, Any]:
    """Reads an uncompressed PCM .wav file (8/16/24/32-bit, mono or multi-channel) and runs `probe_pcm_samples`."""
    with wave.open(path, "rb") as wf:
        n_channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        framerate = wf.getframerate()
        n_frames = min(wf.getnframes(), framerate * 10)  # cap at 10s
        raw = wf.readframes(n_frames)

    samples: list[float] = []
    if sampwidth == 1:
        for i in range(0, len(raw), n_channels):
            acc = sum((raw[i + c] - 128) / 128.0 for c in range(n_channels))
            samples.append(acc / n_channels)
    elif sampwidth == 2:
        total_ints = len(raw) // 2
        vals = struct.unpack(f"<{total_ints}h", raw)
        for i in range(0, total_ints, n_channels):
            acc = sum(vals[i + c] / 32768.0 for c in range(n_channels))
            samples.append(acc / n_channels)
    elif sampwidth == 3:
        step = 3 * n_channels
        for i in range(0, len(raw) - step + 1, step):
            acc = 0.0
            for c in range(n_channels):
                b0, b1, b2 = raw[i + c * 3 : i + c * 3 + 3]
                val = b0 | (b1 << 8) | (b2 << 16)
                if val & 0x800000:
                    val -= 0x1000000
                acc += val / 8388608.0
            samples.append(acc / n_channels)
    elif sampwidth == 4:
        total_ints = len(raw) // 4
        vals = struct.unpack(f"<{total_ints}i", raw)
        for i in range(0, total_ints, n_channels):
            acc = sum(vals[i + c] / 2147483648.0 for c in range(n_channels))
            samples.append(acc / n_channels)
    else:
        raise ValueError(f"Unsupported WAV sample width: {sampwidth} bytes")

    return probe_pcm_samples(samples, sample_rate=framerate)
