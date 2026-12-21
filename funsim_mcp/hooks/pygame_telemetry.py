"""
FunSim v4.0 (SomaEngine + Circuit #8 Multisensory Craft & Juice) Python / Pygame / Headless Bot Telemetry Hook.

Drop into any Python game loop or automated playtest bot to emit Universal JSONL
records to sessions/<build_id>.jsonl and optionally feed live ticks straight into
`funsim_mcp.EmbodiedPlayerSession.step(rec)`.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional


class FunSimPyRecorder:
    def __init__(
        self,
        sample_interval: float = 0.5,
        zone: str = "sector_1",
        measure_frame_stats: bool = False,
    ) -> None:
        self.sample_interval = max(0.1, float(sample_interval))
        self.current_zone = zone
        self.measure_frame_stats = bool(measure_frame_stats)
        self._t = 0.0
        self._accum = 0.0
        self._inputs = 0
        self._frame_dts: List[float] = []
        self.records: List[Dict[str, Any]] = []

    def register_input(self, count: int = 1) -> None:
        self._inputs += max(0, int(count))

    def tick(
        self,
        dt: float,
        tempo: float,
        threat: float,
        progress_rate: float = 0.0,
        zone: Optional[str] = None,
        fps: Optional[float] = None,
        frame_jitter_ms: Optional[float] = None,
        input_latency_ms: Optional[float] = None,
        anim_smoothness: Optional[float] = None,
        visual_clarity: Optional[float] = None,
        vfx_clutter: Optional[float] = None,
        art_cohesion: Optional[float] = None,
        music_energy: Optional[float] = None,
        audio_clarity: Optional[float] = None,
    ) -> Optional[Dict[str, Any]]:
        if zone is not None:
            self.current_zone = zone
        safe_dt = max(0.0001, float(dt))
        self._t += safe_dt
        self._accum += safe_dt
        self._frame_dts.append(safe_dt)
        if self._accum < self.sample_interval:
            return None

        input_rate = min(1.0, max(0.0, self._inputs / (self._accum * 4.0)))
        self._inputs = 0
        self._accum = 0.0
        sample: Dict[str, Any] = {
            "kind": "sample",
            "t": round(self._t, 2),
            "zone": self.current_zone,
            "tempo": round(min(1.0, max(0.0, float(tempo))), 3),
            "threat": round(min(1.0, max(0.0, float(threat))), 3),
            "input_rate": round(input_rate, 3),
            "progress_rate": round(min(1.0, max(-1.0, float(progress_rate))), 3),
        }

        has_sensory = self.measure_frame_stats or any(
            v is not None
            for v in (
                fps,
                frame_jitter_ms,
                input_latency_ms,
                anim_smoothness,
                visual_clarity,
                vfx_clutter,
                art_cohesion,
                music_energy,
                audio_clarity,
            )
        )
        if has_sensory:
            mean_dt = sum(self._frame_dts) / max(1, len(self._frame_dts))
            auto_fps = min(240.0, max(1.0, 1.0 / mean_dt))
            var = sum((d - mean_dt) ** 2 for d in self._frame_dts) / max(1, len(self._frame_dts))
            auto_jitter = math.sqrt(var) * 1000.0
            sample["fps"] = round(float(fps) if fps is not None else auto_fps, 1)
            sample["frame_jitter_ms"] = round(
                float(frame_jitter_ms) if frame_jitter_ms is not None else auto_jitter, 2
            )
            if input_latency_ms is not None:
                sample["input_latency_ms"] = round(max(0.0, float(input_latency_ms)), 1)
            if anim_smoothness is not None:
                sample["anim_smoothness"] = round(min(1.0, max(0.0, float(anim_smoothness))), 3)
            if visual_clarity is not None:
                sample["visual_clarity"] = round(min(1.0, max(0.0, float(visual_clarity))), 3)
            if vfx_clutter is not None:
                sample["vfx_clutter"] = round(min(1.0, max(0.0, float(vfx_clutter))), 3)
            if art_cohesion is not None:
                sample["art_cohesion"] = round(min(1.0, max(0.0, float(art_cohesion))), 3)
            if music_energy is not None:
                sample["music_energy"] = round(min(1.0, max(0.0, float(music_energy))), 3)
            if audio_clarity is not None:
                sample["audio_clarity"] = round(min(1.0, max(0.0, float(audio_clarity))), 3)

        self._frame_dts.clear()
        self.records.append(sample)
        return sample

    def log_event(
        self,
        ev_type: str,
        mechanic: str,
        intensity: float,
        outcome: float,
        difficulty: float,
        agency_coherence: float = 0.9,
        zone: Optional[str] = None,
        hitstop_ms: Optional[float] = None,
        camera_impulse: Optional[float] = None,
        vfx_intensity: Optional[float] = None,
        audio_punch: Optional[float] = None,
        av_sync_ms: Optional[float] = None,
        haptic_kick: Optional[float] = None,
    ) -> Dict[str, Any]:
        ev: Dict[str, Any] = {
            "kind": "event",
            "t": round(self._t, 2),
            "zone": zone or self.current_zone,
            "type": ev_type,
            "mechanic": mechanic,
            "intensity": round(min(1.0, max(0.0, float(intensity))), 3),
            "outcome": round(min(1.0, max(-1.0, float(outcome))), 3),
            "difficulty": round(min(1.0, max(0.0, float(difficulty))), 3),
            "agency_coherence": round(min(1.0, max(0.0, float(agency_coherence))), 3),
        }
        if hitstop_ms is not None:
            ev["hitstop_ms"] = round(max(0.0, float(hitstop_ms)), 1)
        if camera_impulse is not None:
            ev["camera_impulse"] = round(min(1.0, max(0.0, float(camera_impulse))), 3)
        if vfx_intensity is not None:
            ev["vfx_intensity"] = round(min(1.0, max(0.0, float(vfx_intensity))), 3)
        if audio_punch is not None:
            ev["audio_punch"] = round(min(1.0, max(0.0, float(audio_punch))), 3)
        if av_sync_ms is not None:
            ev["av_sync_ms"] = round(max(0.0, float(av_sync_ms)), 1)
        if haptic_kick is not None:
            ev["haptic_kick"] = round(min(1.0, max(0.0, float(haptic_kick))), 3)
        self.records.append(ev)
        return ev

    def save_jsonl(self, path: str | Path) -> Path:
        out = Path(path)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(
            "\n".join(json.dumps(r, separators=(",", ":")) for r in self.records) + "\n",
            encoding="utf-8",
        )
        return out
