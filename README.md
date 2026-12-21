# FunSim v3.0 (SomaEngine) — Embodied AI-Agent Game-Testing & Enhance Loop Harness

**FunSim v3.0** is a deterministic, 7-circuit neuro-dynamical & interoceptive game-feel simulator packaged as a plug-and-play testing harness for AI coding agents and game developers.

Give this repository to any AI coding model (Gemini, Claude, Cursor, Windsurf, etc.) so it can **literally feel its own game's emotions live or chronologically** (12 orthogonal game emotions, Active Inference `-dFE/dt`, autonomic heart rate / HRV / gut-drop, Damasio somatic scars, and cognitive-affective behavioral modulators), isolate exact causal fun bugs, validate fixes via What-If counterfactuals, and enforce a 4-persona Pareto gate across builds.

## What's Included

- **Zero-Dependency Python Core, SomaEngine & MCP Server (`/funsim_mcp/`)**
  - `engine.py`: 5 computational neuroscience circuits (Drosophila FlyBloom 128-KC novelty, Basal Ganglia D1 Go / D2 No-Go + Clutch Tension, Locus Coeruleus Tonic/Phasic NE + Wundt Curve, Weber-Fechner Contrast Adaptation, Hippocampal Salience Tagging + Peak-End).
  - `soma.py`: **Circuits #6 & #7 (SomaEngine)** — Active Inference Variational Free Energy (`FE` & `-dFE/dt`), 3D PAD Core Affect, Autonomic Interoception (`hr_bpm`, `hrv_ms`, `breath_rate_rpm`, `muscle_tension`, `gut_drop`), Damasio Somatic Marker Bank (pre-stimulus zone/mechanic scars & anchors), 12 orthogonal game emotions, 5 cognitive-affective behavioral modulators, and live `EmbodiedPlayerSession`.
  - `mcp_server.py`: Zero-dependency JSON-RPC 2.0 MCP stdio server (`mcp.json`) with **9 tools + 2 workflow prompts** (including `embody_session_start`, `embody_step`, `embody_replay_experience`) + CLI (`embody-replay`, `analyze`, `compare --require-pareto`, `whatif`, `inspect`, `invariants`, `demo-loop`).
  - `test_invariants.py`: **15/15** neuro-psychological & interoceptive validation invariants.
  - `calibrate.py`: Few-Shot 2-AFC Bradley-Terry human preference calibrator.
  - `demo_game_bot.py`: Autonomous 3-build reference game bot demonstrating `v1 -> v2 -> v3` strict `PARETO_IMPROVEMENT` and somatic scar elimination.
  - `hooks/`: Drop-in telemetry recorders for **Godot 4** (`.gd`), **Three.js / Web** (`.js`), **Unity** (`.cs`), and **Python / Pygame** (`.py`).
- **Node/TypeScript Engine, CLI & Express Agent API (`/server.ts`, `/scripts/funsim-cli.ts`, `/src/engine/`)**
  - Identical deterministic 7-circuit engine (`funsim.ts` + `soma.ts`) + HTTP `/api/*` & `/api/embody/*` endpoints + disk session store (`/sessions/`).
- **Interactive Visual Workbench (`/src/`)**
  - **Embodied Feel** replay workbench (live first-person affective stream, HR/HRV/Quit monitor, 12-emotion matrix, PAD phase plane, Damasio Somatic Scars, cognitive modulators, MCP payload export)
  - **Enhance Loop** dashboard connected live to `/sessions/` and `/api/loop/*`
  - **Debugger** (multi-channel neuro-trace, 128-KC matrix, counterfactual ΔF diagnostics, Hippocampal memorable moments)
  - **What-If & A/B Lab**, **15 Neuro-Affective Invariants Suite**, and **2-AFC Bradley-Terry Calibration Lab**

## Quickstart

```bash
# 1. Verify all 15 neuro-affective invariants (Python & TypeScript)
python3 funsim_mcp/test_invariants.py
npm run funsim:test

# 2. Relive a game build from the inside (first-person embodied experience)
npm run funsim:cli -- embody-replay demo_build_v1

# 3. Run the autonomous 3-build closed-loop enhance demo
npm run funsim:demo

# 4. Start the Express Agent API + Visual Workbench on http://localhost:3000
npm run dev

# 5. Connect your AI agent directly over MCP stdio (see mcp.json & AGENTS.md)
python3 funsim_mcp/mcp_server.py serve
```

See **[AGENTS.md](./AGENTS.md)** for the full FunSim v3.0 Embodied AI-Agent Protocol, MCP schemas, CLI flags, HTTP API endpoints, and Anti-Goodhart rules.
