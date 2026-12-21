"""
FunSim v3.0 (SomaEngine) Zero-Dependency MCP Server (JSON-RPC 2.0 stdio) & Agent CLI.

Designed to be used directly by autonomous AI coding models (Gemini, Claude,
Cursor, Windsurf, custom agents) to literally feel the games they build and execute
a deterministic closed-loop enhancement workflow:

  Play Build -> Record JSONL -> embody_replay_experience (Feel) + analyze_fun_session
  -> simulate_what_if -> Edit Game -> Play Candidate -> compare_game_builds (Pareto Gate)

Works out of the box with Python 3.9+ standard library (NO `pip install mcp`
required). Supports newline-delimited JSON-RPC 2.0 (MCP stdio standard) AND
Content-Length framed JSON-RPC messages.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

# Ensure sibling imports work regardless of current working directory
_THIS_DIR = Path(__file__).resolve().parent
_REPO_ROOT = _THIS_DIR.parent
if str(_THIS_DIR) not in sys.path:
    sys.path.insert(0, str(_THIS_DIR))

from adapters import load_jsonl  # noqa: E402
from engine import FunSimulator  # noqa: E402
from sensory_probe import probe_pcm_samples, probe_rgba_pixels, probe_wav_file  # noqa: E402
from soma import EmbodiedPlayerSession, SomaEngine  # noqa: E402

MCP_PROTOCOL_VERSION = "2024-11-05"
SERVER_INFO = {"name": "funsim-analyzer", "version": "4.0.0"}

AI_DESIGN_CONTRACT = """
You are using FunSim v4.0 (8-Circuit Neuro-Dynamical, SomaEngine Affective Core & Circuit #8 Multisensory Craft / Juice)
in an embodied closed-loop game enhancement cycle.

MANDATORY ENHANCE LOOP PROTOCOL:
1. INSTRUMENT: Emit Universal JSONL telemetry from your game build (continuous
   `sample` records every ~0.5s with optional `fps`, `frame_jitter_ms`, `input_latency_ms`,
   `anim_smoothness`, `visual_clarity`, `vfx_clutter`, `art_cohesion`, `music_energy`, `audio_clarity`
   + discrete `event` records with optional `hitstop_ms`, `camera_impulse`, `vfx_intensity`,
   `audio_punch`, `av_sync_ms`, `haptic_kick`). Save to `sessions/<build_id>.jsonl`.
2. PROBE REAL ASSETS: Call `probe_sensory_asset` on real `.wav` SFX files, PCM buffers,
   or RGBA frame buffers to measure true `audio_punch`, `audio_clarity`, `visual_clarity`,
   `vfx_clutter`, and `art_cohesion` without guessing.
3. EMBODY & FEEL: Call `embody_replay_experience` (or live `embody_session_start`
   + `embody_step` during play) so you experience HR/HRV, gut-drop (-dFE/dt),
   15 game emotions (including `visceral_crunch`, `aesthetic_immersion`, `sensory_friction`),
   `sensory_summary`, Damasio somatic scars, and quit-urge before diagnosing.
4. DIAGNOSE: Call `analyze_fun_session` on the recorded JSONL. Inspect:
   - `pareto_summary.remembered_fun_by_persona` (all 4 personas)
   - `telemetry_integrity` (must be VALID, never SUSPECT)
   - `counterfactual_root_causes` (mechanics with negative ΔF)
   - `lever_hypotheses`, `diagnostic_windows`, `top_memorable_moments`, `pacing_audit`
5. HYPOTHESIZE CHEAPLY: Before editing game source code, call `simulate_what_if`
   to verify that your planned design fix actually improves Pareto fun.
6. EDIT GAME & RE-TEST: Apply concrete mechanical + sensory craft fixes (telegraphing,
   breather zones, hitstop 40-100ms, synchronized AV transients <= 45ms, clean visual
   silhouette vs clutter, smooth 60fps pacing), re-run playtest, and save `sessions/<next_build_id>.jsonl`.
7. PARETO GATE: Call `compare_game_builds(baseline, candidate)`.
   - ACCEPT only on `PARETO_IMPROVEMENT` (every persona improves or holds steady
     within noise, telemetry_integrity is VALID, and somatic scars/sensory friction drop).
   - REVERT or refine on `REGRESSION`, `TRADEOFF`, or `INVALID_TELEMETRY`.
8. LOG ITERATION: Call `record_loop_iteration` to persist the iteration history.

ANTI-GOODHART CONTRACT:
- Never spam metronomic `close_call` events (detected by CV < 0.08).
- Never decouple positive rewards from player input (detected by zero-input audit).
- Never reskin obstacles with different names but identical kinematics (caught
  by FlyBloom 128-Kenyon-Cell continuous-feature novelty habituation).
- Never spam blinding VFX particles to inflate juice (caught by Circuit #8 Pelli-Rosenholtz visual crowding).
""".strip()

sim = FunSimulator()
soma_engine = SomaEngine(sim=sim)
_LIVE_EMBODIED_SESSIONS: Dict[str, EmbodiedPlayerSession] = {}
_SAFE_ID_RE = re.compile(r"^[a-zA-Z0-9._-]{1,64}$")

EMBODY_FEEL_PROMPT = """
You are inhabiting a live FunSim v4.0 SomaEngine interoceptive & multisensory player body.
Do NOT read gameplay telemetry as a detached spreadsheet. Follow this protocol:
1. LIVE OR REPLAY EMBODIMENT:
   - Live playtest: call `embody_session_start(session_id, persona)`, then feed each
     action/event (including Circuit #8 sensory craft fields) to `embody_step(session_id, record)`.
   - Recorded build: call `embody_replay_experience(jsonl_path, persona)` to relive
     the session chronologically beat-by-beat.
   - Real audio/frame files: call `probe_sensory_asset` to extract real psychophysical
     `audio_punch`, `visual_clarity`, `vfx_clutter`, and `art_cohesion`.
2. INHABIT YOUR INTEROCEPTIVE & SENSORY STATE:
   - Notice your virtual pulse (HR bpm), vagal recovery (HRV ms), gut-drop (-dFE/dt),
     Damasio somatic marker flashes, AND Circuit #8 kinesthetic crunch (`visceral_crunch`),
     art/audio cohesion (`aesthetic_immersion`), and lag/clutter/desync pain (`sensory_friction`).
   - Obey your Cognitive Modulators: if `impatience_quit_urge >= 0.70`, acknowledge
     viscerally that you want to quit the game right now and pinpoint the exact beat;
     if `sensory_summary.sensory_verdict` is `FLAT_DRY` or `SENSORY_FRICTION`, report
     the exact sensory craft deficit (dry hits, AV desync > 80ms, frame stutter, or visual soup).
3. ARTICULATE FELT EMPATHY BEFORE EDITING CODE:
   - Write a short first-person felt critique ("Where my heart pounded, where attacks felt
     crunchy vs cardboard-flat, where VFX/lag hurt my eyes, where I felt betrayed") grounded
     in the beats, then test your fix via `simulate_what_if` and verify `PARETO_IMPROVEMENT`
     plus clean `sensory_summary` on the next build.
""".strip()


def _sessions_dir() -> Path:
    env_dir = os.environ.get("FUNSIM_SESSIONS_DIR")
    base = Path(env_dir).resolve() if env_dir else (_REPO_ROOT / "sessions").resolve()
    base.mkdir(parents=True, exist_ok=True)
    return base


def _parse_jsonl_string(text: str) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or line.startswith("//"):
            continue
        records.append(json.loads(line))
    return records


def _load_records(
    jsonl_path: Optional[str] = None,
    jsonl_content: Optional[str] = None,
    records: Optional[List[Dict[str, Any]]] = None,
) -> List[Dict[str, Any]]:
    if records is not None:
        return list(records)
    if jsonl_content is not None:
        return _parse_jsonl_string(jsonl_content)
    if jsonl_path:
        p = Path(jsonl_path)
        if not p.exists():
            # Also check inside sessions/<id> or sessions/<id>.jsonl
            cand1 = _sessions_dir() / jsonl_path
            cand2 = _sessions_dir() / f"{jsonl_path}.jsonl"
            if cand1.exists():
                p = cand1
            elif cand2.exists():
                p = cand2
            else:
                raise FileNotFoundError(f"Telemetry JSONL file not found: {jsonl_path}")
        return load_jsonl(str(p))
    raise ValueError("Provide one of: jsonl_path, jsonl_content, or records.")


def analyze_fun_session(
    jsonl_path: Optional[str] = None,
    primary_persona: str = "balanced",
    jsonl_content: Optional[str] = None,
    records: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    recs = _load_records(jsonl_path=jsonl_path, jsonl_content=jsonl_content, records=records)
    return sim.analyze_session(recs, primary_persona=primary_persona)


def compare_game_builds(
    baseline_jsonl: Optional[str] = None,
    candidate_jsonl: Optional[str] = None,
    baseline_content: Optional[str] = None,
    candidate_content: Optional[str] = None,
) -> Dict[str, Any]:
    base_recs = _load_records(jsonl_path=baseline_jsonl, jsonl_content=baseline_content)
    cand_recs = _load_records(jsonl_path=candidate_jsonl, jsonl_content=candidate_content)
    return sim.compare_builds(base_recs, cand_recs)


def inspect_moment(
    jsonl_path: Optional[str] = None,
    t_start: float = 0.0,
    t_end: float = 10.0,
    persona: str = "balanced",
    jsonl_content: Optional[str] = None,
) -> Dict[str, Any]:
    recs = _load_records(jsonl_path=jsonl_path, jsonl_content=jsonl_content)
    return sim.inspect_moment(recs, t_start=float(t_start), t_end=float(t_end), persona=persona)


def simulate_what_if(
    jsonl_path: Optional[str] = None,
    modifications: Optional[List[Dict[str, Any]]] = None,
    jsonl_content: Optional[str] = None,
) -> Dict[str, Any]:
    recs = _load_records(jsonl_path=jsonl_path, jsonl_content=jsonl_content)
    return sim.simulate_what_if(recs, modifications=modifications or [])


def run_invariant_suite() -> Dict[str, Any]:
    import contextlib
    import io
    import test_invariants as inv_mod  # noqa: E402

    buf = io.StringIO()
    passed = True
    error_msg: Optional[str] = None
    try:
        with contextlib.redirect_stdout(buf):
            inv_mod.run_all_tests()
    except Exception as exc:
        passed = False
        error_msg = str(exc)

    lines = [ln.strip() for ln in buf.getvalue().splitlines() if ln.strip().startswith("[PASS")]
    return {
        "passed": len(lines),
        "total": 20,
        "all_passed": passed and len(lines) == 20,
        "error": error_msg,
        "results": lines,
    }


def probe_sensory_asset(
    mode: str,
    wav_path: Optional[str] = None,
    pcm_samples: Optional[List[float]] = None,
    sample_rate: int = 44100,
    rgba: Optional[List[int]] = None,
    width: int = 0,
    height: int = 0,
) -> Dict[str, Any]:
    if mode == "wav":
        if not wav_path:
            raise ValueError("wav_path is required when mode='wav'.")
        p = Path(wav_path)
        if not p.exists() or not p.is_file():
            raise FileNotFoundError(f"WAV file not found: {wav_path}")
        if p.suffix.lower() != ".wav":
            raise ValueError("wav_path must point to a .wav file.")
        res = probe_wav_file(str(p))
        return {
            "mode": "wav",
            "result": res,
            "event_fields": {
                "audio_punch": res["audio_punch"],
            },
            "sample_fields": {
                "audio_clarity": res["audio_clarity"],
            },
        }
    if mode == "audio":
        if not isinstance(pcm_samples, list) or len(pcm_samples) < 16:
            raise ValueError("pcm_samples must be a list of at least 16 float PCM samples.")
        if len(pcm_samples) > 441000:
            raise ValueError("pcm_samples exceeds max limit of 441,000 samples (10s @ 44.1kHz).")
        sr = int(sample_rate)
        if sr < 8000 or sr > 192000:
            raise ValueError("sample_rate must be between 8000 and 192000 Hz.")
        res = probe_pcm_samples(pcm_samples, sample_rate=sr)
        return {
            "mode": "audio",
            "result": res,
            "event_fields": {
                "audio_punch": res["audio_punch"],
            },
            "sample_fields": {
                "audio_clarity": res["audio_clarity"],
            },
        }
    if mode == "frame":
        w = int(width)
        h = int(height)
        if w < 2 or h < 2 or w > 320 or h > 320:
            raise ValueError("Frame probe width and height must each be between 2 and 320 pixels.")
        if not isinstance(rgba, list) or len(rgba) != w * h * 4:
            raise ValueError("rgba must be an integer array of exact length width * height * 4.")
        res = probe_rgba_pixels(rgba, w, h)
        return {
            "mode": "frame",
            "result": res,
            "sample_fields": {
                "visual_clarity": res["visual_clarity"],
                "vfx_clutter": res["vfx_clutter"],
                "art_cohesion": res["art_cohesion"],
            },
        }
    raise ValueError("mode must be one of: 'wav', 'audio', 'frame'.")


def embody_replay_experience(
    jsonl_path: Optional[str] = None,
    primary_persona: str = "balanced",
    max_beats: int = 12,
    include_timeline: bool = False,
    jsonl_content: Optional[str] = None,
) -> Dict[str, Any]:
    recs = _load_records(jsonl_path=jsonl_path, jsonl_content=jsonl_content)
    exp = soma_engine.analyze_experience(recs, primary_persona=primary_persona, max_beats=int(max_beats))
    if not include_timeline:
        exp = {k: v for k, v in exp.items() if k != "affect_timeline"}
    return exp


def embody_session_start(session_id: str, persona: str = "balanced") -> Dict[str, Any]:
    if not _SAFE_ID_RE.match(session_id):
        raise ValueError(f"Invalid session_id '{session_id}'.")
    if len(_LIVE_EMBODIED_SESSIONS) >= 32 and session_id not in _LIVE_EMBODIED_SESSIONS:
        oldest = next(iter(_LIVE_EMBODIED_SESSIONS))
        del _LIVE_EMBODIED_SESSIONS[oldest]
    _LIVE_EMBODIED_SESSIONS[session_id] = EmbodiedPlayerSession(session_id=session_id, persona=persona)
    return {
        "started": True,
        "session_id": session_id,
        "persona": persona,
        "message": "Live interoceptive body online. Feed gameplay samples/events via embody_step.",
    }


def embody_step(session_id: str, record: Dict[str, Any]) -> Dict[str, Any]:
    if session_id not in _LIVE_EMBODIED_SESSIONS:
        raise KeyError(f"Embodied session '{session_id}' not started. Call embody_session_start first.")
    return _LIVE_EMBODIED_SESSIONS[session_id].step(record)


def record_loop_iteration(
    build_id: str,
    hypothesis: str,
    changes_made: List[str],
    verdict: str,
    scores_by_persona: Dict[str, float],
    parent_build_id: Optional[str] = None,
    pareto_deltas: Optional[Dict[str, float]] = None,
    root_cause_targeted: Optional[str] = None,
    what_if_verified: bool = False,
    telemetry_status: str = "VALID",
) -> Dict[str, Any]:
    if not _SAFE_ID_RE.match(build_id):
        raise ValueError(f"Invalid build_id '{build_id}'. Use [a-zA-Z0-9._-] up to 64 chars.")
    history_path = _sessions_dir() / "enhance_loop.json"
    history: List[Dict[str, Any]] = []
    if history_path.exists():
        try:
            loaded = json.loads(history_path.read_text(encoding="utf-8"))
            if isinstance(loaded, list):
                history = loaded
        except Exception:
            history = []

    entry = {
        "iteration": len(history) + 1,
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "build_id": build_id,
        "parent_build_id": parent_build_id,
        "hypothesis": hypothesis,
        "root_cause_targeted": root_cause_targeted,
        "changes_made": changes_made,
        "what_if_verified": bool(what_if_verified),
        "verdict": verdict,
        "telemetry_status": telemetry_status,
        "scores_by_persona": scores_by_persona,
        "pareto_deltas": pareto_deltas or {},
    }
    history.append(entry)
    history_path.write_text(json.dumps(history, indent=2), encoding="utf-8")
    return {"saved": True, "history_path": str(history_path), "entry": entry, "total_iterations": len(history)}


# ---------------------------------------------------------------------------
# Zero-Dependency JSON-RPC 2.0 MCP Server (stdio)
# ---------------------------------------------------------------------------
MCP_TOOLS: List[Dict[str, Any]] = [
    {
        "name": "analyze_fun_session",
        "description": (
            "Run FunSim v2.0 neuro-dynamical analysis on a gameplay telemetry JSONL file or inline content. "
            "Returns 4-persona Remembered Fun scores, Anti-Goodhart telemetry integrity, counterfactual "
            "root causes (exact ΔF per mechanic), pacing audit, top memorable moments, and lever hypotheses."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "jsonl_path": {"type": "string", "description": "Path to .jsonl file (or session ID inside sessions/)."},
                "jsonl_content": {"type": "string", "description": "Optional inline JSONL text instead of file path."},
                "primary_persona": {
                    "type": "string",
                    "enum": ["novice", "balanced", "hardcore", "explorer"],
                    "default": "balanced",
                },
            },
        },
    },
    {
        "name": "compare_game_builds",
        "description": (
            "Compare baseline vs candidate gameplay JSONL builds across all 4 player personas. "
            "Returns PARETO_IMPROVEMENT, TRADEOFF, REGRESSION, NEUTRAL, or INVALID_TELEMETRY plus per-persona deltas."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "baseline_jsonl": {"type": "string", "description": "Path or session ID for baseline build."},
                "candidate_jsonl": {"type": "string", "description": "Path or session ID for candidate build."},
                "baseline_content": {"type": "string", "description": "Optional inline JSONL for baseline."},
                "candidate_content": {"type": "string", "description": "Optional inline JSONL for candidate."},
            },
        },
    },
    {
        "name": "inspect_moment",
        "description": "Zoom into a specific [t_start, t_end] window to inspect G/V, ClutchTension, Tonic/Phasic NE, FlyBloom novelty, and Salience.",
        "inputSchema": {
            "type": "object",
            "required": ["t_start", "t_end"],
            "properties": {
                "jsonl_path": {"type": "string"},
                "jsonl_content": {"type": "string"},
                "t_start": {"type": "number"},
                "t_end": {"type": "number"},
                "persona": {"type": "string", "enum": ["novice", "balanced", "hardcore", "explorer"], "default": "balanced"},
            },
        },
    },
    {
        "name": "simulate_what_if",
        "description": (
            "Test counterfactual design edits cheaply before changing game code. Supported ops: "
            "remove_mechanic, tune_mechanic (outcome_mult, agency_set), insert_recovery_valley (t_start, t_end)."
        ),
        "inputSchema": {
            "type": "object",
            "required": ["modifications"],
            "properties": {
                "jsonl_path": {"type": "string"},
                "jsonl_content": {"type": "string"},
                "modifications": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "op": {
                                "type": "string",
                                "enum": ["remove_mechanic", "tune_mechanic", "insert_recovery_valley"],
                            },
                            "mechanic": {"type": "string"},
                            "outcome_mult": {"type": "number"},
                            "agency_set": {"type": "number"},
                            "t_start": {"type": "number"},
                            "t_end": {"type": "number"},
                        },
                        "required": ["op"],
                    },
                },
            },
        },
    },
    {
        "name": "run_invariant_suite",
        "description": "Execute all 20 neuro-dynamical, affective & Circuit #8 sensory craft validation invariants to verify FunSim v4.0 calibration.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "embody_replay_experience",
        "description": (
            "Relive a recorded game session chronologically through FunSim v4.0 SomaEngine (Circuits #6, #7 & #8). "
            "Returns first-person felt beats, 15-emotion dynamics (including visceral_crunch, aesthetic_immersion, sensory_friction), "
            "3D PAD, autonomic HR/HRV/gut-drop, Circuit #8 sensory_summary, Damasio somatic scars/anchors, rage-quit peaks, and an embodied review."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "jsonl_path": {"type": "string", "description": "Path or session ID inside sessions/."},
                "jsonl_content": {"type": "string", "description": "Optional inline JSONL text."},
                "primary_persona": {
                    "type": "string",
                    "enum": ["novice", "balanced", "hardcore", "explorer"],
                    "default": "balanced",
                },
                "max_beats": {"type": "integer", "default": 12},
                "include_timeline": {"type": "boolean", "default": False},
            },
        },
    },
    {
        "name": "embody_session_start",
        "description": "Spawn a live stateful interoceptive & multisensory player body so the AI agent can feel its game step-by-step during live playtesting.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "session_id": {"type": "string", "description": "Optional safe ID ([a-zA-Z0-9._-]); auto-generated if omitted."},
                "persona": {
                    "type": "string",
                    "enum": ["novice", "balanced", "hardcore", "explorer"],
                    "default": "balanced",
                },
            },
        },
    },
    {
        "name": "embody_step",
        "description": (
            "Feed a live gameplay sample or event (including optional Circuit #8 sensory craft fields) into an active embodied session "
            "and immediately receive live HR/HRV/gut-drop, 15 felt emotions, Circuit #8 sensory telemetry, Damasio somatic marker flashes, "
            "cognitive modulators, and a first-person felt_monologue."
        ),
        "inputSchema": {
            "type": "object",
            "required": ["session_id", "record"],
            "properties": {
                "session_id": {"type": "string"},
                "record": {"type": "object", "description": "Universal JSONL sample or event object."},
            },
        },
    },
    {
        "name": "probe_sensory_asset",
        "description": (
            "Analyze real game audio (.wav file or PCM float samples) or real rendered frames (RGBA pixel buffer) using zero-dependency "
            "psychophysical DSP & Sobel edge clutter math to produce Circuit #8 `audio_punch`, `audio_clarity`, `visual_clarity`, `vfx_clutter`, and `art_cohesion`."
        ),
        "inputSchema": {
            "type": "object",
            "required": ["mode"],
            "properties": {
                "mode": {"type": "string", "enum": ["wav", "audio", "frame"]},
                "wav_path": {"type": "string", "description": "Path to .wav file when mode='wav'."},
                "pcm_samples": {
                    "type": "array",
                    "items": {"type": "number"},
                    "description": "Mono PCM samples in [-1, 1] when mode='audio' (max 441,000).",
                },
                "sample_rate": {"type": "integer", "default": 44100},
                "rgba": {
                    "type": "array",
                    "items": {"type": "integer"},
                    "description": "Flat RGBA byte array (0..255) of length width*height*4 when mode='frame'.",
                },
                "width": {"type": "integer", "description": "Frame width (2..320) when mode='frame'."},
                "height": {"type": "integer", "description": "Frame height (2..320) when mode='frame'."},
            },
        },
    },
    {
        "name": "record_loop_iteration",
        "description": "Persist a closed-loop enhance iteration into sessions/enhance_loop.json for auditability and workbench visualization.",
        "inputSchema": {
            "type": "object",
            "required": ["build_id", "hypothesis", "changes_made", "verdict", "scores_by_persona"],
            "properties": {
                "build_id": {"type": "string"},
                "parent_build_id": {"type": "string"},
                "hypothesis": {"type": "string"},
                "root_cause_targeted": {"type": "string"},
                "changes_made": {"type": "array", "items": {"type": "string"}},
                "what_if_verified": {"type": "boolean"},
                "verdict": {"type": "string"},
                "telemetry_status": {"type": "string"},
                "scores_by_persona": {"type": "object"},
                "pareto_deltas": {"type": "object"},
            },
        },
    },
]

MCP_PROMPTS: List[Dict[str, Any]] = [
    {
        "name": "funsim_enhance_loop_contract",
        "description": "Closed-loop game-testing and Pareto enhancement contract with Anti-Goodhart safeguards.",
        "arguments": [],
    },
    {
        "name": "embody_and_feel_game",
        "description": "Interoceptive embodiment protocol so an AI coding model literally relives and feels its game's emotions before designing fixes.",
        "arguments": [],
    },
]


def _dispatch_tool(name: str, args: Dict[str, Any]) -> Any:
    if name == "analyze_fun_session":
        return analyze_fun_session(
            jsonl_path=args.get("jsonl_path"),
            primary_persona=str(args.get("primary_persona", "balanced")),
            jsonl_content=args.get("jsonl_content"),
            records=args.get("records"),
        )
    if name == "compare_game_builds":
        return compare_game_builds(
            baseline_jsonl=args.get("baseline_jsonl"),
            candidate_jsonl=args.get("candidate_jsonl"),
            baseline_content=args.get("baseline_content"),
            candidate_content=args.get("candidate_content"),
        )
    if name == "inspect_moment":
        return inspect_moment(
            jsonl_path=args.get("jsonl_path"),
            t_start=float(args.get("t_start", 0.0)),
            t_end=float(args.get("t_end", 10.0)),
            persona=str(args.get("persona", "balanced")),
            jsonl_content=args.get("jsonl_content"),
        )
    if name == "simulate_what_if":
        return simulate_what_if(
            jsonl_path=args.get("jsonl_path"),
            modifications=args.get("modifications", []),
            jsonl_content=args.get("jsonl_content"),
        )
    if name == "run_invariant_suite":
        return run_invariant_suite()
    if name == "embody_replay_experience":
        return embody_replay_experience(
            jsonl_path=args.get("jsonl_path") or args.get("session_path"),
            primary_persona=str(args.get("primary_persona") or args.get("persona") or "balanced"),
            max_beats=int(args.get("max_beats", 12)),
            include_timeline=bool(args.get("include_timeline", False)),
            jsonl_content=args.get("jsonl_content"),
        )
    if name == "embody_session_start":
        sid = str(args.get("session_id") or f"live_{int(time.time() * 1000)}")
        return embody_session_start(
            session_id=sid,
            persona=str(args.get("persona", "balanced")),
        )
    if name == "embody_step":
        return embody_step(
            session_id=str(args["session_id"]),
            record=dict(args["record"]),
        )
    if name == "probe_sensory_asset":
        return probe_sensory_asset(
            mode=str(args.get("mode", "")),
            wav_path=args.get("wav_path"),
            pcm_samples=args.get("pcm_samples"),
            sample_rate=int(args.get("sample_rate", 44100)),
            rgba=args.get("rgba"),
            width=int(args.get("width", 0)),
            height=int(args.get("height", 0)),
        )
    if name == "record_loop_iteration":
        return record_loop_iteration(
            build_id=str(args["build_id"]),
            hypothesis=str(args["hypothesis"]),
            changes_made=list(args.get("changes_made", [])),
            verdict=str(args["verdict"]),
            scores_by_persona=dict(args.get("scores_by_persona", {})),
            parent_build_id=args.get("parent_build_id"),
            pareto_deltas=args.get("pareto_deltas"),
            root_cause_targeted=args.get("root_cause_targeted"),
            what_if_verified=bool(args.get("what_if_verified", False)),
            telemetry_status=str(args.get("telemetry_status", "VALID")),
        )
    raise ValueError(f"Unknown MCP tool: {name}")


def _handle_jsonrpc(req: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    req_id = req.get("id")
    method = req.get("method", "")
    params = req.get("params") or {}

    # Notifications have no id and require no response
    if req_id is None and method.startswith("notifications/"):
        return None

    try:
        if method == "initialize":
            result = {
                "protocolVersion": params.get("protocolVersion", MCP_PROTOCOL_VERSION),
                "capabilities": {"tools": {}, "prompts": {}},
                "serverInfo": SERVER_INFO,
                "instructions": AI_DESIGN_CONTRACT + "\n\n" + EMBODY_FEEL_PROMPT,
            }
        elif method == "ping":
            result = {}
        elif method == "tools/list":
            result = {"tools": MCP_TOOLS}
        elif method == "tools/call":
            tool_name = params.get("name", "")
            tool_args = params.get("arguments") or {}
            payload = _dispatch_tool(tool_name, tool_args)
            result = {
                "content": [{"type": "text", "text": json.dumps(payload, indent=2)}],
                "structuredContent": payload,
                "isError": False,
            }
        elif method == "prompts/list":
            result = {"prompts": MCP_PROMPTS}
        elif method == "prompts/get":
            prompt_name = params.get("name", "")
            if prompt_name == "funsim_enhance_loop_contract":
                result = {
                    "description": MCP_PROMPTS[0]["description"],
                    "messages": [{"role": "user", "content": {"type": "text", "text": AI_DESIGN_CONTRACT}}],
                }
            elif prompt_name == "embody_and_feel_game":
                result = {
                    "description": MCP_PROMPTS[1]["description"],
                    "messages": [{"role": "user", "content": {"type": "text", "text": EMBODY_FEEL_PROMPT}}],
                }
            else:
                raise ValueError(f"Unknown prompt: {prompt_name}")
        else:
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "error": {"code": -32601, "message": f"Method not found: {method}"},
            }
        return {"jsonrpc": "2.0", "id": req_id, "result": result}
    except Exception as exc:
        if method == "tools/call":
            return {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [{"type": "text", "text": json.dumps({"error": str(exc)})}],
                    "isError": True,
                },
            }
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {"code": -32000, "message": str(exc)},
        }


def run_zero_dep_mcp_stdio() -> None:
    """Zero-dependency MCP stdio server supporting both NDJSON and Content-Length framing."""
    stdin = sys.stdin.buffer
    stdout = sys.stdout.buffer

    while True:
        line_bytes = stdin.readline()
        if not line_bytes:
            break
        stripped = line_bytes.strip()
        if not stripped:
            continue

        framed = False
        if stripped.lower().startswith(b"content-length:"):
            framed = True
            length = int(stripped.split(b":", 1)[1].strip())
            # Consume remaining headers until blank line
            while True:
                hdr = stdin.readline()
                if not hdr or hdr in (b"\r\n", b"\n"):
                    break
            body = stdin.read(length)
            raw_text = body.decode("utf-8")
        else:
            raw_text = stripped.decode("utf-8")

        try:
            msg = json.loads(raw_text)
        except json.JSONDecodeError as exc:
            err_resp = {
                "jsonrpc": "2.0",
                "id": None,
                "error": {"code": -32700, "message": f"Parse error: {exc}"},
            }
            _write_response(stdout, err_resp, framed)
            continue

        resp = _handle_jsonrpc(msg)
        if resp is not None:
            _write_response(stdout, resp, framed)


def _write_response(stdout: Any, payload: Dict[str, Any], framed: bool) -> None:
    encoded = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    if framed:
        header = f"Content-Length: {len(encoded)}\r\n\r\n".encode("ascii")
        stdout.write(header + encoded)
    else:
        stdout.write(encoded + b"\n")
    stdout.flush()


def main() -> None:
    parser = argparse.ArgumentParser(description="FunSim v2.0 Zero-Dep MCP Server & AI Agent CLI")
    sub = parser.add_subparsers(dest="cmd")

    p_an = sub.add_parser("analyze", help="Analyze a telemetry JSONL file")
    p_an.add_argument("path")
    p_an.add_argument("--persona", default="balanced")

    p_cmp = sub.add_parser("compare", help="Compare baseline vs candidate JSONL builds")
    p_cmp.add_argument("baseline")
    p_cmp.add_argument("candidate")
    p_cmp.add_argument(
        "--require-pareto",
        action="store_true",
        help="Exit non-zero (code 2) if verdict is not PARETO_IMPROVEMENT",
    )

    p_wi = sub.add_parser("whatif", help="Run counterfactual What-If simulation")
    p_wi.add_argument("path")
    p_wi.add_argument(
        "--mods",
        required=True,
        help='JSON array of modifications, e.g. \'[{"op":"remove_mechanic","mechanic":"toxic_spike"}]\'',
    )

    p_ins = sub.add_parser("inspect", help="Inspect a specific time window")
    p_ins.add_argument("path")
    p_ins.add_argument("t_start", type=float)
    p_ins.add_argument("t_end", type=float)
    p_ins.add_argument("--persona", default="balanced")

    sub.add_parser("invariants", help="Run all 20 neuro-affective & sensory craft invariant tests")

    p_emb = sub.add_parser("embody-replay", help="Relive a session through SomaEngine first-person emotions & Circuit #8 sensory craft")
    p_emb.add_argument("path")
    p_emb.add_argument("--persona", default="balanced")
    p_emb.add_argument("--max-beats", type=int, default=12)

    p_wav = sub.add_parser("probe-wav", help="Extract real Circuit #8 audio_punch & audio_clarity from a .wav file")
    p_wav.add_argument("path")

    p_demo = sub.add_parser("demo-loop", help="Run autonomous 3-build closed-loop game enhancement demo")
    p_demo.add_argument("--out-dir", default=str(_sessions_dir()))

    sub.add_parser("serve", help="Run zero-dependency JSON-RPC 2.0 MCP stdio server")

    args = parser.parse_args()
    if args.cmd == "analyze":
        print(json.dumps(analyze_fun_session(args.path, args.persona), indent=2))
    elif args.cmd == "embody-replay":
        print(json.dumps(embody_replay_experience(args.path, args.persona, args.max_beats), indent=2))
    elif args.cmd == "probe-wav":
        print(json.dumps(probe_sensory_asset(mode="wav", wav_path=args.path), indent=2))
    elif args.cmd == "compare":
        res = compare_game_builds(args.baseline, args.candidate)
        print(json.dumps(res, indent=2))
        if args.require_pareto and res.get("verdict") != "PARETO_IMPROVEMENT":
            sys.exit(2)
    elif args.cmd == "whatif":
        mods = json.loads(args.mods)
        print(json.dumps(simulate_what_if(args.path, mods), indent=2))
    elif args.cmd == "inspect":
        print(json.dumps(inspect_moment(args.path, args.t_start, args.t_end, args.persona), indent=2))
    elif args.cmd == "invariants":
        res = run_invariant_suite()
        print(json.dumps(res, indent=2))
        if not res["all_passed"]:
            sys.exit(1)
    elif args.cmd == "demo-loop":
        import demo_game_bot  # noqa: E402

        report = demo_game_bot.run_closed_loop_demo(Path(args.out_dir))
        print(json.dumps(report, indent=2))
    elif args.cmd == "serve" or args.cmd is None:
        run_zero_dep_mcp_stdio()


if __name__ == "__main__":
    main()
