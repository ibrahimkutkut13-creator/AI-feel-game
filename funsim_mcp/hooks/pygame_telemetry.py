"""
FunSim v3.0 (SomaEngine) Python / Pygame / Headless Bot Telemetry & Live Embodiment Hook.

Drop into any Python game loop or automated playtest bot to emit Universal JSONL
records to sessions/<build_id>.jsonl and optionally feed live ticks straight into
`funsim_mcp.EmbodiedPlayerSession.step(rec)`.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional


class FunSimPyRecorder:
    def __init__(self, sample_interval: float = 0.5, zone: str = "sector_1") -> None:
        self.sample_interval = max(0.1, float(sample_interval))
        self.current_zone = zone
        self._t = 0.0
        self._accum = 0.0
        self._inputs = 0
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
    ) -> Optional[Dict[str, Any]]:
        if zone is not None:
            self.current_zone = zone
        self._t += max(0.0, float(dt))
        self._accum += max(0.0, float(dt))
        if self._accum < self.sample_interval:
            return None
        input_rate = min(1.0, max(0.0, self._inputs / (self._accum * 4.0)))
        self._inputs = 0
        self._accum = 0.0
        sample = {
            "kind": "sample",
            "t": round(self._t, 2),
            "zone": self.current_zone,
            "tempo": round(min(1.0, max(0.0, float(tempo))), 3),
            "threat": round(min(1.0, max(0.0, float(threat))), 3),
            "input_rate": round(input_rate, 3),
            "progress_rate": round(min(1.0, max(-1.0, float(progress_rate))), 3),
        }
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
    ) -> Dict[str, Any]:
        ev = {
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
