"""
FunSim v2.0 Reference Closed-Loop Autonomous Playtest Bot & Level Enhancer.

Demonstrates the exact workflow an external AI coding model executes when using
this repo to test and improve a game:
  Build v1 (Flawed Level: unfair spike trap + reskinned obstacle clones + no breathers)
    -> Bot plays level -> writes sessions/demo_build_v1.jsonl
    -> FunSim diagnoses root causes (toxic_spike ΔF < 0, SENSORY_BURNOUT)
    -> FunSim simulate_what_if verifies fix BEFORE mutating game parameters
  Build v2 (Telegraphed obstacles + breather valleys + fair recovery)
    -> Bot plays level -> writes sessions/demo_build_v2.jsonl
    -> compare_builds(v1, v2) => PARETO_IMPROVEMENT across all 4 personas
  Build v3 (Eliminates reskinned clones, adds novel kinetic verbs + clutch boss climax)
    -> Bot plays level -> writes sessions/demo_build_v3.jsonl
    -> compare_builds(v2, v3) => PARETO_IMPROVEMENT across all 4 personas
    -> Writes full audit history to sessions/enhance_loop.json
"""
from __future__ import annotations

import json
import math
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List

_THIS_DIR = Path(__file__).resolve().parent
_REPO_ROOT = _THIS_DIR.parent
if str(_THIS_DIR) not in sys.path:
    sys.path.insert(0, str(_THIS_DIR))

from engine import FunSimulator  # noqa: E402


@dataclass
class NeonRunnerLevelConfig:
    build_id: str
    has_unfair_spike: bool
    spike_telegraph_ms: int
    breather_valleys: bool
    reskin_clone_obstacles: bool
    clutch_climax_enabled: bool


def playtest_neon_runner(cfg: NeonRunnerLevelConfig, duration_s: float = 56.0) -> List[Dict[str, Any]]:
    """
    Deterministic simulated playtest bot running a kinetic obstacle-runner game.
    Emits genuine Universal JSONL Contract telemetry (continuous 0.5s samples +
    discrete gameplay events).
    """
    records: List[Dict[str, Any]] = []
    t = 0.0
    dt = 0.5

    while t <= duration_s + 1e-9:
        phase = t / duration_s
        zone_idx = min(3, int(phase * 4))
        zone = f"sector_{zone_idx + 1}"

        if cfg.breather_valleys:
            # Sawtooth intensity modulation: 12s waves with clear breather valleys
            wave = 0.5 + 0.5 * math.sin(2.0 * math.pi * (t / 14.0) - math.pi / 2.0)
            tempo = 0.34 + 0.44 * wave
            threat = 0.22 + 0.46 * wave
            input_rate = 0.42 + 0.36 * wave
        else:
            # Flat high-stress grind with zero rest valleys -> Tonic NE burnout
            tempo = 0.84 + 0.04 * math.sin(t * 0.5)
            threat = 0.78 + 0.05 * math.cos(t * 0.4)
            input_rate = 0.72

        # Final climax ramp in v3 (escalating clutch with brief mid-fight telegraph pause)
        if cfg.clutch_climax_enabled and 40.0 <= t <= 50.0:
            if 44.5 <= t <= 46.5:
                tempo = 0.42
                threat = 0.24
                input_rate = 0.50
            else:
                tempo = 0.66
                threat = 0.56
                input_rate = 0.78
        elif cfg.clutch_climax_enabled and t > 50.0:
            # Victory cooldown glide
            tempo = 0.44
            threat = 0.16
            input_rate = 0.50

        records.append({
            "kind": "sample",
            "t": round(t, 2),
            "zone": zone,
            "tempo": round(max(0.05, min(0.98, tempo)), 3),
            "threat": round(max(0.05, min(0.98, threat)), 3),
            "input_rate": round(max(0.10, min(0.98, input_rate)), 3),
            "progress_rate": round(0.65 if not cfg.has_unfair_spike or not (16.0 <= t <= 22.0) else -0.35, 3),
        })
        t += dt

    # Discrete gameplay events
    if cfg.reskin_clone_obstacles:
        # Three cosmetically renamed obstacles with identical kinematics (caught by FlyBloom!)
        clone_names = ["ice_gap", "snow_gap", "frost_gap"]
        for i in range(1, 13):
            ev_t = round(i * 4.0, 2)
            if cfg.has_unfair_spike and 16.0 <= ev_t <= 22.0:
                continue
            records.append({
                "kind": "event",
                "t": ev_t,
                "zone": f"sector_{min(4, int(ev_t / 14) + 1)}",
                "type": "challenge_win",
                "mechanic": clone_names[i % len(clone_names)],
                "intensity": 0.62,
                "outcome": 0.42,
                "difficulty": 0.58,
                "agency_coherence": 0.82,
            })
    else:
        # Mechanically distinct verbs with varied kinematics and rhythm
        distinct_verbs = [
            (4.5, "sector_1", "challenge_win", "wall_run", 0.54, 0.78, 0.48, 0.95),
            (9.5, "sector_1", "discovery", "shortcut_vent", 0.62, 0.84, 0.52, 0.96),
            (15.5, "sector_2", "challenge_win", "grapple_swing", 0.70, 0.85, 0.62, 0.94),
            (21.5, "sector_2", "close_call", "laser_gate", 0.68, 0.62, 0.66, 0.94),
            (24.5, "sector_2", "challenge_win", "laser_gate", 0.74, 0.88, 0.66, 0.96),
            (31.0, "sector_3", "challenge_win", "rail_boost", 0.76, 0.88, 0.68, 0.95),
            (36.0, "sector_3", "discovery", "aerial_draft", 0.68, 0.86, 0.58, 0.96),
        ]
        for ev_t, zone, ev_type, mech, inten, outc, diff, ag in distinct_verbs:
            records.append({
                "kind": "event",
                "t": ev_t,
                "zone": zone,
                "type": ev_type,
                "mechanic": mech,
                "intensity": inten,
                "outcome": outc,
                "difficulty": diff,
                "agency_coherence": ag,
            })

    # Unfair zero-telegraph spike trap in Build v1
    if cfg.has_unfair_spike:
        agency = 0.14 if cfg.spike_telegraph_ms < 150 else 0.88
        for ev_t in (16.5, 18.5, 20.5):
            records.append({
                "kind": "event",
                "t": ev_t,
                "zone": "sector_2",
                "type": "challenge_fail",
                "mechanic": "toxic_spike",
                "intensity": 0.92,
                "outcome": -0.92,
                "difficulty": 0.95,
                "agency_coherence": agency,
            })
    elif not cfg.clutch_climax_enabled:
        # Build v2 replaces unfair trap with telegraphed hazard overcome fairly
        records.append({
            "kind": "event",
            "t": 17.0,
            "zone": "sector_2",
            "type": "challenge_fail",
            "mechanic": "telegraphed_spike",
            "intensity": 0.72,
            "outcome": -0.40,
            "difficulty": 0.70,
            "agency_coherence": 0.92,
        })
        records.append({
            "kind": "event",
            "t": 20.0,
            "zone": "sector_2",
            "type": "challenge_win",
            "mechanic": "telegraphed_spike",
            "intensity": 0.78,
            "outcome": 0.84,
            "difficulty": 0.72,
            "agency_coherence": 0.95,
        })

    # Clutch finale in Build v3 (fair back-and-forth tension -> breakthrough victory)
    if cfg.clutch_climax_enabled:
        climax_events = [
            (41.5, "sector_4", "challenge_fail", "warden_parry", 0.74, -0.26, 0.72, 0.94),
            (43.5, "sector_4", "close_call", "warden_parry", 0.78, 0.72, 0.74, 0.95),
            (48.5, "sector_4", "milestone", "warden_breakthrough", 0.86, 0.98, 0.78, 0.98),
            (52.5, "sector_4", "milestone", "sector_escape", 0.64, 0.94, 0.56, 0.98),
        ]
        for ev_t, zone, ev_type, mech, inten, outc, diff, ag in climax_events:
            records.append({
                "kind": "event",
                "t": ev_t,
                "zone": zone,
                "type": ev_type,
                "mechanic": mech,
                "intensity": inten,
                "outcome": outc,
                "difficulty": diff,
                "agency_coherence": ag,
            })

    records.sort(key=lambda r: (r["t"], 0 if r["kind"] == "sample" else 1))
    return records


def _write_jsonl(path: Path, records: List[Dict[str, Any]]) -> None:
    lines = [json.dumps(r, separators=(",", ":")) for r in records]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def run_closed_loop_demo(out_dir: Path | None = None) -> Dict[str, Any]:
    target_dir = (out_dir or (_REPO_ROOT / "sessions")).resolve()
    target_dir.mkdir(parents=True, exist_ok=True)
    sim = FunSimulator()

    # Build v1: Baseline with unfair spike trap, no breathers, reskinned clones
    cfg_v1 = NeonRunnerLevelConfig(
        build_id="demo_build_v1",
        has_unfair_spike=True,
        spike_telegraph_ms=60,
        breather_valleys=False,
        reskin_clone_obstacles=True,
        clutch_climax_enabled=False,
    )
    rec_v1 = playtest_neon_runner(cfg_v1)
    _write_jsonl(target_dir / f"{cfg_v1.build_id}.jsonl", rec_v1)
    an_v1 = sim.analyze_session(rec_v1, primary_persona="balanced")

    # Agent inspects counterfactual root causes and runs What-If BEFORE editing game
    pain_causes = [
        c["mechanic"]
        for win in an_v1.get("where_and_why_not_fun", [])
        for c in win.get("counterfactual_root_causes", [])
        if c.get("causal_delta_fun", 0) < 0
    ]
    top_cause_v1 = pain_causes[0] if pain_causes else "toxic_spike"
    whatif_v1 = sim.simulate_what_if(
        rec_v1,
        modifications=[
            {"op": "tune_mechanic", "mechanic": top_cause_v1, "agency_set": 0.92, "outcome_mult": 0.4},
            {"op": "insert_recovery_valley", "t_start": 24.0, "t_end": 30.0},
        ],
    )

    # Build v2: Apply telegraphing + breather valleys
    cfg_v2 = NeonRunnerLevelConfig(
        build_id="demo_build_v2",
        has_unfair_spike=False,
        spike_telegraph_ms=420,
        breather_valleys=True,
        reskin_clone_obstacles=True,
        clutch_climax_enabled=False,
    )
    rec_v2 = playtest_neon_runner(cfg_v2)
    _write_jsonl(target_dir / f"{cfg_v2.build_id}.jsonl", rec_v2)
    an_v2 = sim.analyze_session(rec_v2, primary_persona="balanced")
    cmp_1_2 = sim.compare_builds(rec_v1, rec_v2)

    # Agent runs What-If to test tuning monotonous reskinned obstacle payoff before Build v3
    whatif_v2 = sim.simulate_what_if(
        rec_v2,
        modifications=[
            {"op": "tune_mechanic", "mechanic": "ice_gap", "outcome_mult": 2.0, "agency_set": 0.96},
            {"op": "tune_mechanic", "mechanic": "snow_gap", "outcome_mult": 2.0, "agency_set": 0.96},
            {"op": "tune_mechanic", "mechanic": "frost_gap", "outcome_mult": 2.0, "agency_set": 0.96},
        ],
    )

    # Build v3: Replace reskinned clones with distinct kinetic verbs + clutch finale
    cfg_v3 = NeonRunnerLevelConfig(
        build_id="demo_build_v3",
        has_unfair_spike=False,
        spike_telegraph_ms=420,
        breather_valleys=True,
        reskin_clone_obstacles=False,
        clutch_climax_enabled=True,
    )
    rec_v3 = playtest_neon_runner(cfg_v3)
    _write_jsonl(target_dir / f"{cfg_v3.build_id}.jsonl", rec_v3)
    an_v3 = sim.analyze_session(rec_v3, primary_persona="balanced")
    cmp_2_3 = sim.compare_builds(rec_v2, rec_v3)

    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    history = [
        {
            "iteration": 1,
            "timestamp": now,
            "build_id": cfg_v1.build_id,
            "parent_build_id": None,
            "hypothesis": "Baseline playtest capture of initial Neon Runner prototype.",
            "root_cause_targeted": top_cause_v1,
            "changes_made": [
                "Recorded initial prototype telemetry (unfair 60ms spike trap, flat high tempo, reskinned clones)."
            ],
            "what_if_verified": False,
            "verdict": "BASELINE",
            "telemetry_status": an_v1["telemetry_integrity"]["status"],
            "scores_by_persona": an_v1["pareto_summary"]["remembered_fun_by_persona"],
            "pareto_deltas": {},
        },
        {
            "iteration": 2,
            "timestamp": now,
            "build_id": cfg_v2.build_id,
            "parent_build_id": cfg_v1.build_id,
            "hypothesis": (
                f"Eliminate unfair {top_cause_v1} spikes (420ms telegraph) and add sawtooth breather valleys "
                f"(What-If verdict: {whatif_v1['verdict']})."
            ),
            "root_cause_targeted": top_cause_v1,
            "changes_made": [
                "Increased hazard telegraph window from 60ms to 420ms (agency_coherence 0.14 -> 0.92)",
                "Replaced flat 0.84 tempo grind with 14s sawtooth tension-release breather valleys",
            ],
            "what_if_verified": whatif_v1["verdict"] == "PARETO_IMPROVEMENT",
            "verdict": cmp_1_2["verdict"],
            "telemetry_status": an_v2["telemetry_integrity"]["status"],
            "scores_by_persona": an_v2["pareto_summary"]["remembered_fun_by_persona"],
            "pareto_deltas": cmp_1_2["remembered_fun_delta_by_persona"],
        },
        {
            "iteration": 3,
            "timestamp": now,
            "build_id": cfg_v3.build_id,
            "parent_build_id": cfg_v2.build_id,
            "hypothesis": (
                f"Replace reskinned ice/snow/frost clones caught by FlyBloom with distinct mechanical verbs "
                f"and add a fair clutch climax (What-If verdict: {whatif_v2['verdict']})."
            ),
            "root_cause_targeted": "reskin_habituation",
            "changes_made": [
                "Replaced 3 cosmetically reskinned gap clones with distinct wall_run, grapple_swing, laser_gate, rail_boost verbs",
                "Added fair 2-step Warden clutch climax + breakthrough catharsis ending (Peak-End lift)",
            ],
            "what_if_verified": whatif_v2["verdict"] == "PARETO_IMPROVEMENT",
            "verdict": cmp_2_3["verdict"],
            "telemetry_status": an_v3["telemetry_integrity"]["status"],
            "scores_by_persona": an_v3["pareto_summary"]["remembered_fun_by_persona"],
            "pareto_deltas": cmp_2_3["remembered_fun_delta_by_persona"],
        },
    ]

    history_path = target_dir / "enhance_loop.json"
    history_path.write_text(json.dumps(history, indent=2), encoding="utf-8")

    return {
        "sessions_dir": str(target_dir),
        "history_path": str(history_path),
        "iterations": history,
        "comparisons": {
            "v1_to_v2": cmp_1_2,
            "v2_to_v3": cmp_2_3,
        },
    }


if __name__ == "__main__":
    res = run_closed_loop_demo()
    for it in res["iterations"]:
        scores = it["scores_by_persona"]
        print(
            f"[Iter {it['iteration']}] {it['build_id']} | {it['verdict']:18s} | "
            f"balanced={scores['balanced']:.1f} novice={scores['novice']:.1f} "
            f"hardcore={scores['hardcore']:.1f} explorer={scores['explorer']:.1f}"
        )
