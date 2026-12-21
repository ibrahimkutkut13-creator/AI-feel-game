"""
Telemetry Adapters & JSONL Loader for FunSim v2.0.
Converts raw game telemetry logs (kinetic 3D runners/platformers or spatial puzzles)
into the Universal FunSim JSONL Contract.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List


def load_jsonl(path: str | Path) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    with open(path, "r", encoding="utf-8") as f:
        for line_num, raw in enumerate(f, 1):
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            try:
                rec = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON on line {line_num}: {exc}") from exc
            if "kind" not in rec or "t" not in rec:
                raise ValueError(f"Record on line {line_num} missing required 'kind' or 't' field.")
            records.append(rec)
    return sorted(records, key=lambda r: float(r["t"]))


class KineticAdapter:
    """Normalizes 3D momentum, runner, racing, or action-platformer telemetry into FunSim records."""

    def __init__(self, max_speed: float = 40.0, danger_dist: float = 12.0, max_apm: float = 5.0):
        self.max_speed = max(1e-3, max_speed)
        self.danger_dist = max(1e-3, danger_dist)
        self.max_apm = max(1e-3, max_apm)

    def adapt_sample(self, raw: Dict[str, Any]) -> Dict[str, Any]:
        speed = float(raw.get("speed", 0.0))
        nearest_hazard = float(raw.get("nearest_hazard_dist", self.danger_dist * 2.0))
        inputs_per_sec = float(raw.get("inputs_per_sec", 0.0))
        hp_ratio = float(raw.get("hp_ratio", 1.0))

        tempo = max(0.0, min(1.0, speed / self.max_speed))
        prox_threat = max(0.0, min(1.0, 1.0 - (nearest_hazard / self.danger_dist)))
        hp_threat = max(0.0, min(1.0, 1.0 - hp_ratio))
        threat = max(0.0, min(1.0, 0.7 * prox_threat + 0.3 * hp_threat))
        input_rate = max(0.0, min(1.0, inputs_per_sec / self.max_apm))

        return {
            "kind": "sample",
            "t": round(float(raw["t"]), 3),
            "zone": str(raw.get("zone", "track")),
            "tempo": round(tempo, 3),
            "threat": round(threat, 3),
            "input_rate": round(input_rate, 3),
            "progress_rate": round(max(-1.0, min(1.0, float(raw.get("progress_rate", tempo)))), 3),
        }

    def adapt_event(self, raw: Dict[str, Any]) -> Dict[str, Any]:
        telegraph_ms = float(raw.get("telegraph_ms", 450.0))
        # Sightline / telegraph < 250ms lowers perceived agency coherence
        agency = float(raw["agency_coherence"]) if "agency_coherence" in raw else max(0.12, min(0.98, telegraph_ms / 420.0))
        return {
            "kind": "event",
            "t": round(float(raw["t"]), 3),
            "zone": str(raw.get("zone", "track")),
            "type": str(raw.get("type", "challenge_win")),
            "mechanic": str(raw.get("mechanic", "generic_obstacle")),
            "intensity": round(max(0.0, min(1.0, float(raw.get("intensity", 0.5)))), 3),
            "outcome": round(max(-1.0, min(1.0, float(raw.get("outcome", 0.0)))), 3),
            "difficulty": round(max(0.0, min(1.0, float(raw.get("difficulty", 0.5)))), 3),
            "agency_coherence": round(agency, 3),
        }


class SpatialPuzzleAdapter:
    """Normalizes grid, strategy, or turn-based puzzle telemetry into FunSim records."""

    def __init__(self, max_branching: float = 16.0, par_think_sec: float = 8.0):
        self.max_branching = max(1.0, max_branching)
        self.par_think_sec = max(0.5, par_think_sec)

    def adapt_sample(self, raw: Dict[str, Any]) -> Dict[str, Any]:
        branching = float(raw.get("valid_moves", 4.0))
        time_pressure = float(raw.get("timer_pressure", 0.0))
        dead_end_risk = float(raw.get("dead_end_risk", 0.0))
        move_rate = float(raw.get("moves_per_min", 12.0)) / 30.0

        tempo = max(0.0, min(1.0, 0.55 * (branching / self.max_branching) + 0.45 * min(1.0, move_rate)))
        threat = max(0.0, min(1.0, 0.5 * time_pressure + 0.5 * dead_end_risk))
        input_rate = max(0.0, min(1.0, move_rate))

        return {
            "kind": "sample",
            "t": round(float(raw["t"]), 3),
            "zone": str(raw.get("zone", "board")),
            "tempo": round(tempo, 3),
            "threat": round(threat, 3),
            "input_rate": round(input_rate, 3),
            "progress_rate": round(max(-1.0, min(1.0, float(raw.get("progress_rate", 0.0)))), 3),
        }

    def adapt_event(self, raw: Dict[str, Any]) -> Dict[str, Any]:
        undo_available = bool(raw.get("undo_available", True))
        default_agency = 0.92 if undo_available else 0.72
        return {
            "kind": "event",
            "t": round(float(raw["t"]), 3),
            "zone": str(raw.get("zone", "board")),
            "type": str(raw.get("type", "insight_move")),
            "mechanic": str(raw.get("mechanic", "grid_rule")),
            "intensity": round(max(0.0, min(1.0, float(raw.get("intensity", 0.6)))), 3),
            "outcome": round(max(-1.0, min(1.0, float(raw.get("outcome", 0.5)))), 3),
            "difficulty": round(max(0.0, min(1.0, float(raw.get("difficulty", 0.5)))), 3),
            "agency_coherence": round(float(raw.get("agency_coherence", default_agency)), 3),
        }
