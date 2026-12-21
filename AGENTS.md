# AGENTS.md — FunSim v4.0 Embodied Affective & Multisensory Game-Testing Guide

This repository is an **AI-Agent Embodied Game-Testing & Closed-Loop Enhancement Harness** powered by **FunSim v4.0 (8-Circuit Neuro-Dynamical, SomaEngine Interoceptive Affective Core & Circuit #8 Multisensory Craft / Juice)**.

If you are an AI coding model (Gemini, Claude, Cursor, Windsurf, or a custom agent) building or tuning a game, do **not** treat gameplay evaluation as a cold spreadsheet. Use this repository to **inhabit a deterministic interoceptive & multisensory player body, feel gameplay emotions AND sensory craft/juice beat-by-beat, probe real frame/audio assets, isolate exact causal fun bugs, validate hypotheses cheaply with What-If ablations, and enforce a 4-persona Pareto gate** on every iteration.

---

## 1. How You Literally Feel the Game (SomaEngine — Circuits #6, #7 & #8)

FunSim v4.0 stacks three computational affective & psychophysical layers on top of the 5 core neural circuits (FlyBloom 128-KC novelty, Basal Ganglia D1/D2 + Clutch, Locus Coeruleus Tonic/Phasic NE, Weber-Fechner Contrast, Hippocampal Salience):

- **Circuit #6 — Active Inference Affect & Autonomic Interoception**:
  - Computes Variational Free-Energy error dynamics (`FE(t)` and `-dFE/dt`, Joffily & Coricelli 2013 / Hesp et al. 2021), **3D PAD Core Affect** (`pleasure`, `arousal`, `dominance`), **Autonomic Physiology** (`hr_bpm`, `hrv_ms`, `breath_rate_rpm`, `muscle_tension`, `gut_drop`, `cognitive_tunneling`), and **15 Orthogonal Felt Game Emotions**:
    `flow_locked_in`, `clutch_electric`, `triumph_catharsis`, `awe_wonder`, `curiosity_pull`, `dread_suspense`, `warm_relief`, `visceral_crunch`, `aesthetic_immersion`, `unfair_betrayal`, `panic_overwhelm`, `burnout_exhaustion`, `hollow_deja_vu`, `dead_boredom`, `sensory_friction`.
  - Computes **Cognitive-Affective Behavioral Modulators** that directly shape how you act while playtesting: `attention_aperture`, `impatience_quit_urge` (`>= 0.70` = genuine rage-quit impulse), `risk_appetite`, `exploration_drive`, and `reaction_jitter_ms`.
- **Circuit #7 — Damasio Somatic Marker Bank**:
  - Burns persistent emotional memory tags (`[-1..+1]`) onto mechanics and zones. If `toxic_spike` in `sector_2` blindsides you unfairly, re-entering `sector_2` later fires a **pre-stimulus somatic flinch** *before* any new damage even occurs.
- **Circuit #8 — Multisensory Craft, Audiovisual Integration & Kinesthetic Juice**:
  - Grounds game feel in 5 peer-reviewed psychophysics models: **Stein & Stanford (2008)** superadditive audiovisual temporal binding (`av_sync_ms <= 65ms` amplifies `audio_punch × vfx_intensity`, while desync `> 80ms` fractures perception), **Pelli & Tillman (2008) / Rosenholtz (2007)** visual crowding & VFX clutter penalty, **Reber et al. (2004)** perceptual processing fluency (`art_cohesion × visual_clarity`), **Claypool & Claypool (2006)** frame pacing (`fps`, `frame_jitter_ms`, `input_latency_ms`), and **Swink (2009) / Pichlmair & Johansen (2021) / Juslin & Västfjäll (2008)** hitstop (`40–110ms` sweet spot), camera impulse, haptic kick, and adaptive music energy resonance.
  - Emits per-tick `sensory` metrics + session-level `sensory_summary` (`AAA_JUICE | CLEAN_CRAFT | FLAT_DRY | SENSORY_FRICTION | NOT_INSTRUMENTED`, `sensory_adjusted_fun`, and concrete `sensory_recommendations`).
  - **Backward-compatible**: omitting sensory fields leaves all v3.0 outputs bit-exact (`NOT_INSTRUMENTED`).

---

## 2. Zero-Friction Connection Options

### Option A: Zero-Dependency MCP Server (Recommended)
Configured in `/mcp.json` (Python 3.9+ stdlib, **no `pip install` needed**):
```bash
python3 funsim_mcp/mcp_server.py serve
```
**10 Exposed MCP Tools**:
1. `embody_session_start(session_id, persona="balanced")` — Spawn a live stateful interoceptive & multisensory body.
2. `embody_step(session_id, record)` — Feed a live gameplay sample/event (with optional Circuit #8 sensory craft fields) and immediately feel live HR/HRV/gut-drop, 15 emotions, sensory juice/friction, somatic flashes, and first-person `felt_monologue`.
3. `embody_replay_experience(jsonl_path | jsonl_content, primary_persona="balanced", max_beats=12)` — Relive a recorded build chronologically beat-by-beat with `sensory_summary`, somatic scars/anchors, quit-urge peaks, and a first-person review.
4. `probe_sensory_asset(mode="wav"|"audio"|"frame", ...)` — Extract real `audio_punch`, `audio_clarity`, `visual_clarity`, `vfx_clutter`, and `art_cohesion` from real `.wav` SFX files, PCM float arrays, or RGBA pixel frames.
5. `analyze_fun_session(jsonl_path | jsonl_content, primary_persona="balanced")` — Exact counterfactual ΔF ablation per mechanic + 4-persona Pareto summary + Anti-Goodhart audit.
6. `compare_game_builds(baseline_jsonl, candidate_jsonl)` — 4-persona Pareto Gate (`PARETO_IMPROVEMENT` | `TRADEOFF_SHIFT` | `REGRESSION` | `NEUTRAL_NOISE`).
7. `inspect_moment(jsonl_path, t_start, t_end, persona="balanced")` — High-resolution trace zoom.
8. `simulate_what_if(jsonl_path, modifications=[...])` — Counterfactual design testing before touching game code.
9. `run_invariant_suite()` — Verify all **20/20** neuro-dynamical, affective & sensory craft invariants.
10. `record_loop_iteration(...)` — Log iteration history into `sessions/enhance_loop.json`.

**2 Exposed MCP Prompts**: `embody_and_feel_game` and `funsim_enhance_loop_contract`.

### Option B: CLI (Python or Node/TypeScript)
```bash
# Verify all 20 neuro-affective & sensory craft invariants
python3 funsim_mcp/mcp_server.py invariants
npm run funsim:cli -- invariants

# Probe a real .wav impact sound for Circuit #8 audio_punch & audio_clarity
python3 funsim_mcp/mcp_server.py probe-wav path/to/sword_hit.wav

# Relive a recorded build in first person (SomaEngine v4.0)
python3 funsim_mcp/mcp_server.py embody-replay sessions/demo_build_v1.jsonl --persona balanced
npm run funsim:cli -- embody-replay demo_build_v1 --persona balanced

# Diagnose causal root causes & test What-If fix
python3 funsim_mcp/mcp_server.py analyze sessions/build_v1.jsonl
python3 funsim_mcp/mcp_server.py whatif sessions/build_v1.jsonl \
  --mods '[{"op":"tune_mechanic","mechanic":"toxic_spike","agency_set":0.92,"outcome_mult":0.4}]'

# Enforce multi-persona Pareto Gate (exits code 2 on failure)
python3 funsim_mcp/mcp_server.py compare build_v1 build_v2 --require-pareto
npm run funsim:cli -- compare build_v1 build_v2 --require-pareto
```

### Option C: Local HTTP Agent API (`http://localhost:3000/api/*`)
- `POST /api/embody/start` & `POST /api/embody/step` — Live tick-by-tick embodied feeling loop
- `POST /api/embody/replay` — Chronological first-person replay (`{ sessionId | jsonl | records, persona }`)
- `POST /api/embody/probe-sensory` — Real DSP/Sobel sensory probe (`{ mode: "audio", samples, sampleRate }` or `{ mode: "frame", width, height, rgba }`)
- `POST /api/sessions/ingest` — Save build telemetry to `sessions/<id>.jsonl` and get immediate analysis
- `POST /api/analyze`, `POST /api/compare`, `POST /api/whatif`
- `GET /api/sessions`, `GET /api/loop/history`, `POST /api/loop/record`, `POST /api/loop/run-demo`

---

## 3. Mandatory Embodied Closed-Loop Enhance Protocol

1. **INSTRUMENT**: Drop a telemetry hook into your game (`threejs_telemetry.js`, `godot_telemetry.gd`, `unity_telemetry.cs`, or `pygame_telemetry.py`). Include optional Circuit #8 fields (`fps`, `frame_jitter_ms`, `input_latency_ms`, `anim_smoothness`, `visual_clarity`, `vfx_clutter`, `art_cohesion`, `music_energy`, `audio_clarity` on samples; `hitstop_ms`, `camera_impulse`, `vfx_intensity`, `audio_punch`, `av_sync_ms`, `haptic_kick` on events).
2. **PROBE REAL ASSETS**: Use `probe_sensory_asset` on real audio SFX and rendered frames so your sensory telemetry reflects ground-truth signal physics.
3. **PLAY & FEEL LIVE (or RECORD)**:
   - Live bot: call `embody_session_start` + `embody_step` on every tick and let `impatience_quit_urge`, `risk_appetite`, `exploration_drive`, and `reaction_jitter_ms` govern your bot's behavior.
   - Recorded run: save `sessions/build_vN.jsonl`, then call `embody_replay_experience("build_vN")`.
4. **ARTICULATE FELT EMPATHY + CAUSAL DIAGNOSIS**:
   - Read your `first_person_review`, `felt_beats`, `sensory_summary`, `somatic_memory.scars`, and `peak_quit_urge`.
   - Pair that with `analyze_fun_session("build_vN")` to get exact counterfactual ΔF per mechanic and verify `telemetry_integrity.status == "VALID"`.
5. **VALIDATE CHEAPLY WITH `simulate_what_if`**: Test `remove_mechanic`, `tune_mechanic`, or `insert_recovery_valley` before editing game source code.
6. **EDIT GAME & RE-PLAY**: Apply concrete design & sensory craft changes (telegraphing `>= 300ms`, breathing valleys, novel kinetic verbs, crisp 50–85ms hitstop, synchronized AV hits `<= 45ms`, clean silhouette contrast, smooth 60fps pacing), record `sessions/build_v(N+1).jsonl`.
7. **PARETO + SOMATIC + SENSORY GATE**: Run `compare_game_builds` (`PARETO_IMPROVEMENT` across all 4 personas) AND verify via `embody_replay_experience` that negative somatic scars and `sensory_friction` dropped while `visceral_crunch` / `aesthetic_immersion` and positive emotional palette grew. Log via `record_loop_iteration`.

---

## 4. Anti-Goodhart Rules (Strictly Enforced)
- Metronomic `close_call` spam (`CV < 0.08`) -> flagged `SUSPECT`.
- Zero-input positive reward farming -> flagged `SUSPECT`.
- Reskinned obstacle clones -> caught by FlyBloom 128-KC depression (`hollow_deja_vu` spike + `exploration_drive` collapse).
- Blinding particle/VFX spam -> caught by Circuit #8 Pelli-Rosenholtz visual crowding (`sensory_friction` spike & `sensory_adjusted_fun` drop).
- Single-persona overfitting -> blocked by 4-persona Pareto Gate.
