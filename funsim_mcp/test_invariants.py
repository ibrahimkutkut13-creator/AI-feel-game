"""
15 Synthetic Neuro-Psychological & Interoceptive Invariant Tests for FunSim v3.0 (SomaEngine).
Run: python3 funsim_mcp/test_invariants.py
"""
from __future__ import annotations

try:
    from .engine import FunSimulator, PERSONAS
except ImportError:
    from engine import FunSimulator, PERSONAS


def make_sawtooth_ideal() -> list[dict]:
    """3 healthy L4D cycles with genuinely varied feel & mechanics."""
    recs = []
    profiles = [
        ("slope_boost", 0.58, 0.55, 0.62),
        ("rail_grind",  0.72, 0.78, 0.74),
        ("gap_jump",    0.85, 0.88, 0.82),
        ("wave_carve",  0.64, 0.70, 0.60),
        ("drift_turn",  0.78, 0.82, 0.70),
        ("boost_ring",  0.90, 0.92, 0.85),
    ]
    m_i = 0
    for c in range(3):
        base_t = c * 24.0
        for s in range(0, 48):
            lt = s * 0.5
            t = base_t + lt
            if lt < 8.0:
                frac = lt / 8.0
                recs.append({"kind": "sample", "t": t, "zone": f"zone_{c}", "tempo": 0.35 + 0.35 * frac, "threat": 0.20 + 0.35 * frac, "input_rate": 0.5})
                if s % 4 == 2:
                    name, inten, outc, diff = profiles[m_i % len(profiles)]
                    recs.append({"kind": "event", "t": t, "zone": f"zone_{c}", "type": "close_call", "mechanic": name, "intensity": inten, "outcome": outc * 0.8, "difficulty": diff, "agency_coherence": 0.9})
                    m_i += 1
            elif lt < 16.0:
                recs.append({"kind": "sample", "t": t, "zone": f"zone_{c}", "tempo": 0.72, "threat": 0.56, "input_rate": 0.75})
                if s % 4 == 1:
                    name, inten, outc, diff = profiles[m_i % len(profiles)]
                    recs.append({"kind": "event", "t": t, "zone": f"zone_{c}", "type": "challenge_win", "mechanic": name, "intensity": inten, "outcome": outc, "difficulty": diff, "agency_coherence": 0.95})
                    m_i += 1
            else:
                recs.append({"kind": "sample", "t": t, "zone": f"valley_{c}", "tempo": 0.22, "threat": 0.04, "input_rate": 0.18})
    return recs


def make_constant_burnout() -> list[dict]:
    recs = []
    for s in range(180):
        t = s * 0.5
        recs.append({"kind": "sample", "t": t, "zone": "gauntlet", "tempo": 0.95, "threat": 0.95, "input_rate": 0.90})
        if s % 3 == 0:
            recs.append({"kind": "event", "t": t, "zone": "gauntlet", "type": "close_call", "mechanic": "wall_dodge", "intensity": 0.85, "outcome": 0.45, "difficulty": 0.85, "agency_coherence": 0.85})
    return recs


def make_autopilot_grind() -> list[dict]:
    recs = []
    for s in range(140):
        t = s * 0.5
        recs.append({"kind": "sample", "t": t, "zone": "flat_road", "tempo": 0.26, "threat": 0.08, "input_rate": 0.25})
        if s % 6 == 0:
            recs.append({"kind": "event", "t": t, "zone": "flat_road", "type": "challenge_win", "mechanic": "easy_coin", "intensity": 0.25, "outcome": 0.35, "difficulty": 0.15, "agency_coherence": 0.95})
    return recs


def make_incompressible_chaos() -> list[dict]:
    recs = []
    for s in range(120):
        t = s * 0.5
        recs.append({"kind": "sample", "t": t, "zone": "chaos_pit", "tempo": 0.72 + 0.22 * ((s * 7) % 3) / 2.0, "threat": 0.70 + 0.25 * ((s * 5) % 3) / 2.0, "input_rate": 0.85})
        if s % 4 == 0:
            jitter = ((s * 13) % 10) / 25.0
            recs.append({"kind": "event", "t": t, "zone": "chaos_pit", "type": "challenge_fail", "mechanic": f"random_trap_{s}", "intensity": min(0.98, 0.58 + jitter), "outcome": -0.78, "difficulty": min(0.98, 0.60 + jitter), "agency_coherence": 0.20})
    return recs


def make_struggle_session(agency: float) -> list[dict]:
    recs = []
    for s in range(120):
        t = s * 0.5
        if 15.0 <= t <= 35.0:
            recs.append({"kind": "sample", "t": t, "zone": "boss_ridge", "tempo": 0.78, "threat": 0.72, "input_rate": 0.75})
        elif t > 46.0:
            recs.append({"kind": "sample", "t": t, "zone": "victory_glide", "tempo": 0.25, "threat": 0.05, "input_rate": 0.20})
        else:
            recs.append({"kind": "sample", "t": t, "zone": "approach", "tempo": 0.62, "threat": 0.45, "input_rate": 0.55})
    for fail_t in (18.0, 24.0, 30.0):
        recs.append({"kind": "event", "t": fail_t, "zone": "boss_ridge", "type": "challenge_fail", "mechanic": "precision_ledge", "intensity": 0.82, "outcome": -0.72, "difficulty": 0.85, "agency_coherence": agency})
    recs.append({"kind": "event", "t": 40.0, "zone": "boss_ridge", "type": "challenge_win", "mechanic": "precision_ledge", "intensity": 0.90, "outcome": 0.95, "difficulty": 0.88, "agency_coherence": 0.95})
    recs.append({"kind": "event", "t": 43.0, "zone": "boss_ridge", "type": "challenge_win", "mechanic": "finish_boost", "intensity": 0.80, "outcome": 0.85, "difficulty": 0.75, "agency_coherence": 0.95})
    return recs


def make_peak_end_trap() -> list[dict]:
    recs = make_sawtooth_ideal()
    for s in range(144, 168):
        t = s * 0.5
        recs.append({"kind": "sample", "t": t, "zone": "bad_ending", "tempo": 0.85, "threat": 0.88, "input_rate": 0.80})
        if s % 4 == 0:
            recs.append({"kind": "event", "t": t, "zone": "bad_ending", "type": "challenge_fail", "mechanic": "cheap_pit", "intensity": 0.90, "outcome": -0.90, "difficulty": 0.95, "agency_coherence": 0.15})
    return recs


def make_toxic_injection() -> list[dict]:
    recs = make_sawtooth_ideal()
    for t_bad in (32.0, 34.0):
        recs.append({"kind": "event", "t": t_bad, "zone": "zone_1", "type": "challenge_fail", "mechanic": "toxic_spike", "intensity": 0.92, "outcome": -0.95, "difficulty": 0.90, "agency_coherence": 0.15})
    return recs


def make_reskinned_clones() -> list[dict]:
    """Every obstacle has a brand-new string name (fools Markov), but IDENTICAL continuous feel (caught by FlyBloom!)."""
    recs = []
    for s in range(120):
        t = s * 0.5
        recs.append({"kind": "sample", "t": t, "zone": "reskin_biome", "tempo": 0.45, "threat": 0.35, "input_rate": 0.45})
        if s % 6 == 0:
            recs.append({"kind": "event", "t": t, "zone": "reskin_biome", "type": "challenge_win", "mechanic": f"unique_reskin_{s}", "intensity": 0.55, "outcome": 0.50, "difficulty": 0.50, "agency_coherence": 0.92})
    return recs


def make_clutch_vs_apathy() -> tuple[list[dict], list[dict]]:
    """Both yield near-zero net Mastery M, yet Clutch has high G & V (exciting), Apathy has ~0 G & V (boring)."""
    apathy = [{"kind": "sample", "t": s * 0.5, "zone": "empty", "tempo": 0.15, "threat": 0.05, "input_rate": 0.10} for s in range(60)]
    clutch = []
    for s in range(60):
        t = s * 0.5
        clutch.append({"kind": "sample", "t": t, "zone": "duel", "tempo": 0.72, "threat": 0.65, "input_rate": 0.80})
        if s > 0 and s % 5 == 0:
            is_win = (s // 5) % 2 == 1
            clutch.append({
                "kind": "event", "t": t, "zone": "duel",
                "type": "challenge_win" if is_win else "challenge_fail",
                "mechanic": f"duel_exchange_{s % 3}",
                "intensity": 0.82, "outcome": 0.82 if is_win else -0.62,
                "difficulty": 0.85, "agency_coherence": 0.92,
            })
    return clutch, apathy


def make_juicy_combat() -> list[dict]:
    recs = []
    strikes = [
        ("heavy_slash", 0.84, 0.85, 0.72),
        ("parry_riposte", 0.90, 0.92, 0.82),
        ("dash_cleave", 0.78, 0.80, 0.68),
        ("breaker_slam", 0.92, 0.94, 0.84),
    ]
    idx = 0
    for s in range(72):
        t = s * 0.5
        in_valley = 14.0 <= t < 20.0
        recs.append({
            "kind": "sample", "t": t,
            "zone": "sanctum_breather" if in_valley else "crimson_courtyard",
            "tempo": 0.24 if in_valley else 0.72,
            "threat": 0.06 if in_valley else 0.56,
            "input_rate": 0.22 if in_valley else 0.78,
            "fps": 60.0, "frame_jitter_ms": 1.2, "input_latency_ms": 22.0,
            "anim_smoothness": 0.92, "visual_clarity": 0.88,
            "vfx_clutter": 0.08 if in_valley else 0.22,
            "art_cohesion": 0.88, "music_energy": 0.22 if in_valley else 0.72,
            "audio_clarity": 0.90,
        })
        if not in_valley and s > 0 and s % 6 == 0:
            mech, inten, outc, diff = strikes[idx % len(strikes)]
            recs.append({
                "kind": "event", "t": t, "zone": "crimson_courtyard",
                "type": "challenge_win", "mechanic": mech,
                "intensity": inten, "outcome": outc, "difficulty": diff, "agency_coherence": 0.94,
                "hitstop_ms": 52.0, "camera_impulse": 0.36, "vfx_intensity": 0.84,
                "audio_punch": 0.90, "av_sync_ms": 14.0, "haptic_kick": 0.65,
            })
            idx += 1
    return recs


def make_dry_prototype() -> list[dict]:
    out = []
    for r in make_juicy_combat():
        if r["kind"] == "sample":
            out.append({
                **r,
                "fps": 60.0, "frame_jitter_ms": 1.2, "input_latency_ms": 24.0,
                "anim_smoothness": 0.52, "visual_clarity": 0.54, "vfx_clutter": 0.05,
                "art_cohesion": 0.28, "music_energy": 0.0, "audio_clarity": 0.58,
            })
        else:
            out.append({
                **r,
                "hitstop_ms": 0.0, "camera_impulse": 0.0, "vfx_intensity": 0.05,
                "audio_punch": 0.08, "av_sync_ms": 18.0, "haptic_kick": 0.0,
            })
    return out


def make_visual_soup_lag() -> list[dict]:
    out = []
    for r in make_juicy_combat():
        if r["kind"] == "sample":
            out.append({
                **r,
                "fps": 24.0, "frame_jitter_ms": 14.5, "input_latency_ms": 138.0,
                "anim_smoothness": 0.32, "visual_clarity": 0.22, "vfx_clutter": 0.90,
                "art_cohesion": 0.28, "music_energy": 0.14, "audio_clarity": 0.35,
            })
        else:
            out.append({
                **r,
                "hitstop_ms": 48.0, "camera_impulse": 0.96, "vfx_intensity": 0.95,
                "audio_punch": 0.85, "av_sync_ms": 215.0, "haptic_kick": 0.50,
            })
    return out


def run_all_tests() -> None:
    sim = FunSimulator()
    bal = PERSONAS["balanced"]
    print("=== Running FunSim v4.0 (20 Neuro-Affective & Sensory Craft Invariant Tests) ===\n")

    # 1: Sawtooth Ideal
    r1 = sim.simulate(make_sawtooth_ideal(), bal)
    assert r1["scores"]["remembered_fun_peak_end"] > 76.0, f"Got {r1['scores']}"
    assert r1["pacing_audit"]["completed_tension_release_cycles"] >= 2
    print(f"[PASS  1] Sawtooth Ideal        -> Remembered={r1['scores']['remembered_fun_peak_end']}, Cycles={r1['pacing_audit']['completed_tension_release_cycles']}")

    # 2: Constant Burnout (LC Tonic Overload + Fatigue)
    r2 = sim.simulate(make_constant_burnout(), bal)
    tl2 = r2["timeline"]
    early_f = sum(p["F"] for p in tl2[:60]) / 60
    late_f = sum(p["F"] for p in tl2[-100:]) / 100
    regimes2 = {s["regime"] for s in r2["segments"]}
    assert early_f - late_f >= 18.0, f"early={early_f:.1f}, late={late_f:.1f}"
    assert "SENSORY_BURNOUT" in regimes2
    print(f"[PASS  2] Constant Burnout      -> Early={early_f:.1f} -> Late={late_f:.1f} (Drop {early_f - late_f:.1f})")

    # 3: Autopilot Grind
    rep3 = sim.analyze_session(make_autopilot_grind())
    p3 = rep3["pareto_summary"]["remembered_fun_by_persona"]
    end_n = sim.simulate(make_autopilot_grind(), bal)["timeline"][-1]["N"]
    assert end_n < 0.20 and p3["novice"] > p3["hardcore"] + 5.0, f"end_n={end_n}, p3={p3}"
    print(f"[PASS  3] Autopilot Grind       -> End N={end_n:.3f}, Novice={p3['novice']} vs Hardcore={p3['hardcore']}")

    # 4: Incompressible Chaos
    r4 = sim.simulate(make_incompressible_chaos(), bal)
    regimes4 = {s["regime"] for s in r4["segments"]}
    assert r4["scores"]["remembered_fun_peak_end"] < 35.0 and "CHAOTIC_OVERLOAD" in regimes4, f"r4={r4['scores']}, regimes={regimes4}"
    print(f"[PASS  4] Incompressible Chaos  -> Remembered={r4['scores']['remembered_fun_peak_end']}, Regimes={regimes4}")

    # 5: Fair Struggle vs Unfair Failure
    r5_fair = sim.simulate(make_struggle_session(0.90), bal)
    r5_unfair = sim.simulate(make_struggle_session(0.15), bal)
    gap5 = r5_fair["scores"]["remembered_fun_peak_end"] - r5_unfair["scores"]["remembered_fun_peak_end"]
    assert gap5 >= 15.0, f"Gap={gap5:.1f} (Fair={r5_fair['scores']['remembered_fun_peak_end']}, Unfair={r5_unfair['scores']['remembered_fun_peak_end']})"
    print(f"[PASS  5] Fair vs Unfair        -> Fair={r5_fair['scores']['remembered_fun_peak_end']} vs Unfair={r5_unfair['scores']['remembered_fun_peak_end']} (Gap +{gap5:.1f})")

    # 6: Peak-End Trap
    r6 = sim.simulate(make_peak_end_trap(), bal)
    assert r6["scores"]["mean_fun"] - r6["scores"]["remembered_fun_peak_end"] >= 10.0, f"r6={r6['scores']}"
    print(f"[PASS  6] Peak-End Trap         -> Mean={r6['scores']['mean_fun']} vs Remembered={r6['scores']['remembered_fun_peak_end']}")

    # 7: Exact Counterfactual Causal Attribution + What-If
    tox_recs = make_toxic_injection()
    rep7 = sim.analyze_session(tox_recs)
    top_cause = rep7["where_and_why_not_fun"][0]["counterfactual_root_causes"][0]
    assert top_cause["mechanic"] == "toxic_spike", f"Got {top_cause}"
    what_if = sim.simulate_what_if(tox_recs, [{"op": "remove_mechanic", "mechanic": "toxic_spike"}])
    assert what_if["verdict"] == "PARETO_IMPROVEMENT", f"Got {what_if}"
    print(f"[PASS  7] Causal Attribution    -> Detected '{top_cause['mechanic']}' ({top_cause['causal_delta_fun']} pts) | What-If={what_if['verdict']}")

    # 8: Anti-Goodhart Auditor
    fake_recs = [{"kind": "sample", "t": i * 0.5, "zone": "z", "tempo": 0.5, "threat": 0.4, "input_rate": 0.5} for i in range(60)]
    for k in range(10):
        fake_recs.append({"kind": "event", "t": k * 3.0, "zone": "z", "type": "close_call", "mechanic": "farm", "intensity": 0.8, "outcome": 0.7})
    audit = sim.audit_telemetry_integrity(fake_recs)
    assert any("SYNTHETIC_PULSE_FARMING" in w for w in audit["warnings"])
    print(f"[PASS  8] Anti-Goodhart Auditor -> Caught synthetic pulse farming ({audit['status']})")

    # 9: Drosophila FlyBloom Reskinned Clone Detection
    r9 = sim.simulate(make_reskinned_clones(), bal)
    end_n9 = r9["timeline"][-1]["N"]
    assert end_n9 < 0.25, f"FlyBloom failed to catch reskinned clones! End N={end_n9}"
    print(f"[PASS  9] FlyBloom Clone Catch  -> 20 uniquely named reskins detected as repetitive (End N={end_n9:.3f})")

    # 10: Basal Ganglia Clutch Tension vs Apathy
    clutch_recs, apathy_recs = make_clutch_vs_apathy()
    r10_c = sim.simulate(clutch_recs, bal)
    r10_a = sim.simulate(apathy_recs, bal)
    assert r10_c["scores"]["peak_clutch_tension"] >= 0.35, f"peak_clutch={r10_c['scores']['peak_clutch_tension']}"
    assert r10_c["scores"]["mean_fun"] > r10_a["scores"]["mean_fun"] + 15.0, f"clutch={r10_c['scores']['mean_fun']}, apathy={r10_a['scores']['mean_fun']}"
    print(f"[PASS 10] Basal Ganglia Clutch  -> Peak Clutch={r10_c['scores']['peak_clutch_tension']} | Clutch Fun={r10_c['scores']['mean_fun']} vs Apathy={r10_a['scores']['mean_fun']}")

    # --- FunSim v3.0 SomaEngine Affective & Interoceptive Invariants (#11 - #15) ---
    try:
        from .soma import SomaEngine
    except ImportError:
        from soma import SomaEngine
    soma_eng = SomaEngine()

    # 11: Good Suspenseful Dread vs. Toxic Unfair Betrayal
    def _make_dread_vs_betrayal(agency_val: float):
        recs = []
        for s in range(60):
            t = s * 0.5
            recs.append({"kind": "sample", "t": t, "zone": "crypt", "tempo": 0.62, "threat": 0.72, "input_rate": 0.70})
            if s in (16, 22, 28, 34):
                recs.append({
                    "kind": "event", "t": t, "zone": "crypt", "type": "challenge_fail",
                    "mechanic": "shadow_ambush", "intensity": 0.85, "outcome": -0.82,
                    "difficulty": 0.85, "agency_coherence": agency_val,
                })
        return recs

    exp11_fair = soma_eng.analyze_experience(_make_dread_vs_betrayal(0.92), "balanced")
    exp11_unfair = soma_eng.analyze_experience(_make_dread_vs_betrayal(0.14), "balanced")
    fair_dread = exp11_fair["emotional_summary"]["emotion_peaks"]["dread_suspense"]
    fair_betray = exp11_fair["emotional_summary"]["emotion_peaks"]["unfair_betrayal"]
    unfair_betray = exp11_unfair["emotional_summary"]["emotion_peaks"]["unfair_betrayal"]
    assert fair_dread > fair_betray + 0.25, f"fair_dread={fair_dread}, fair_betray={fair_betray}"
    assert unfair_betray >= 0.70, f"unfair_betray={unfair_betray}"
    assert exp11_unfair["emotional_summary"]["peak_quit_urge"] > exp11_fair["emotional_summary"]["peak_quit_urge"] + 0.25
    print(f"[PASS 11] Dread vs Betrayal     -> Fair Dread={fair_dread:.2f} (Betrayal={fair_betray:.2f}) | Unfair Betrayal={unfair_betray:.2f}, QuitUrge={exp11_unfair['emotional_summary']['peak_quit_urge']:.2f}")

    # 12: Damasio Somatic Marker Pre-Stimulus Flinch on Zone Re-Entry
    scar_recs = []
    for s in range(70):
        t = s * 0.5
        if 4.0 <= t <= 12.0:
            zone, threat = "scar_zone", 0.72
        elif 12.5 <= t <= 24.0:
            zone, threat = "safe_hall", 0.15
        else:
            zone, threat = "scar_zone", 0.25
        scar_recs.append({"kind": "sample", "t": t, "zone": zone, "tempo": 0.45, "threat": threat, "input_rate": 0.55})
        if t in (6.0, 8.0, 10.0):
            scar_recs.append({
                "kind": "event", "t": t, "zone": "scar_zone", "type": "challenge_fail",
                "mechanic": "cheap_trap", "intensity": 0.90, "outcome": -0.92,
                "difficulty": 0.92, "agency_coherence": 0.12,
            })
    exp12 = soma_eng.analyze_experience(scar_recs, "balanced")
    reentry_pts = [p for p in exp12["affect_timeline"] if 24.5 <= p["t"] <= 27.0]
    min_ant = min(p["somatic"]["somatic_anticipation"] for p in reentry_pts)
    has_flash = any(p["somatic"]["somatic_flash"] for p in reentry_pts)
    assert min_ant <= -0.35 and has_flash, f"min_ant={min_ant}, has_flash={has_flash}"
    print(f"[PASS 12] Damasio Somatic Scar  -> Re-entry flinch anticipation={min_ant:.2f} with zero new damage (flash fired)")

    # 13: Active Inference Error-Reduction Catharsis & Vagal HRV Rebound
    cath_recs = []
    for s in range(72):
        t = s * 0.5
        if t < 20.0:
            cath_recs.append({"kind": "sample", "t": t, "zone": "arena", "tempo": 0.72, "threat": 0.68, "input_rate": 0.80})
            if t in (6.0, 11.0, 16.0):
                cath_recs.append({
                    "kind": "event", "t": t, "zone": "arena", "type": "challenge_fail",
                    "mechanic": "warden_clash", "intensity": 0.80, "outcome": -0.45,
                    "difficulty": 0.82, "agency_coherence": 0.92,
                })
        elif t <= 23.0:
            cath_recs.append({"kind": "sample", "t": t, "zone": "arena", "tempo": 0.76, "threat": 0.62, "input_rate": 0.85})
            if t == 22.0:
                cath_recs.append({
                    "kind": "event", "t": t, "zone": "arena", "type": "milestone",
                    "mechanic": "warden_breakthrough", "intensity": 0.92, "outcome": 0.98,
                    "difficulty": 0.86, "agency_coherence": 0.98,
                })
        else:
            cath_recs.append({"kind": "sample", "t": t, "zone": "sanctuary", "tempo": 0.24, "threat": 0.05, "input_rate": 0.20})
    exp13 = soma_eng.analyze_experience(cath_recs, "balanced")
    peak_cath = exp13["emotional_summary"]["emotion_peaks"]["triumph_catharsis"]
    pre_hrv = min(p["somatic"]["hrv_ms"] for p in exp13["affect_timeline"] if 14.0 <= p["t"] <= 21.5)
    post_hrv = max(p["somatic"]["hrv_ms"] for p in exp13["affect_timeline"] if 24.0 <= p["t"] <= 35.0)
    assert peak_cath >= 0.55 and (post_hrv - pre_hrv) >= 12.0, f"cath={peak_cath}, pre_hrv={pre_hrv}, post_hrv={post_hrv}"
    print(f"[PASS 13] Active Inf Catharsis  -> Triumph={peak_cath:.2f} | Vagal HRV rebound {pre_hrv:.1f}ms -> {post_hrv:.1f}ms (+{post_hrv-pre_hrv:.1f}ms)")

    # 14: FlyBloom Hollow Deja Vu vs. Genuine Awe & Exploration Drive
    exp14_clone = soma_eng.analyze_experience(make_reskinned_clones(), "balanced")
    disc_recs = []
    disc_mechs = ["ancient_monolith", "zero_g_rift", "crystal_chasm", "prism_bridge", "sky_spire", "echo_vault"]
    for s in range(60):
        t = s * 0.5
        disc_recs.append({"kind": "sample", "t": t, "zone": f"biome_{s//10}", "tempo": 0.45 + 0.15 * (s % 5) / 4.0, "threat": 0.25, "input_rate": 0.58})
        if s % 10 == 4:
            idx = s // 10
            disc_recs.append({
                "kind": "event", "t": t, "zone": f"biome_{idx}", "type": "discovery",
                "mechanic": disc_mechs[idx % len(disc_mechs)],
                "intensity": 0.55 + 0.07 * idx, "outcome": 0.88, "difficulty": 0.40 + 0.08 * idx, "agency_coherence": 0.96,
            })
    exp14_awe = soma_eng.analyze_experience(disc_recs, "balanced")
    deja_vu = exp14_clone["emotional_summary"]["emotion_peaks"]["hollow_deja_vu"]
    awe_peak = exp14_awe["emotional_summary"]["emotion_peaks"]["awe_wonder"]
    clone_end_exp = exp14_clone["affect_timeline"][-1]["cognitive_modulators"]["exploration_drive"]
    awe_max_exp = max(p["cognitive_modulators"]["exploration_drive"] for p in exp14_awe["affect_timeline"])
    assert deja_vu >= 0.50 and awe_peak >= 0.50 and awe_max_exp > clone_end_exp + 0.35, (
        f"deja={deja_vu}, awe={awe_peak}, clone_exp={clone_end_exp}, awe_exp={awe_max_exp}"
    )
    print(f"[PASS 14] Deja Vu vs Awe Pull   -> Clones DejaVu={deja_vu:.2f} (Explore={clone_end_exp:.2f}) | Discovery Awe={awe_peak:.2f} (Explore={awe_max_exp:.2f})")

    # 15: Cognitive-Affective Behavioral Coupling (Rage-Quit vs Rich Flow Palette)
    exp15_saw = soma_eng.analyze_experience(make_sawtooth_ideal(), "balanced")
    exp15_burn = soma_eng.analyze_experience(make_constant_burnout(), "balanced")
    saw_flow = exp15_saw["emotional_summary"]["emotion_peaks"]["flow_locked_in"]
    saw_quit = exp15_saw["emotional_summary"]["peak_quit_urge"]
    saw_palette = exp15_saw["emotional_summary"]["emotional_palette_count"]
    burn_quit = exp15_burn["emotional_summary"]["peak_quit_urge"]
    assert saw_flow >= 0.55 and saw_quit < 0.20 and saw_palette >= 3 and burn_quit >= 0.65, (
        f"saw_flow={saw_flow}, saw_quit={saw_quit}, palette={saw_palette}, burn_quit={burn_quit}"
    )
    print(f"[PASS 15] Cognitive Coupling    -> Sawtooth Flow={saw_flow:.2f}, Quit={saw_quit:.2f}, Palette={saw_palette} | Burnout Quit={burn_quit:.2f}")

    # --- FunSim v4.0 Circuit #8 Sensory Craft & Kinesthetic Juice Invariants (#16 - #20) ---
    juicy_recs = make_juicy_combat()
    dry_recs = make_dry_prototype()
    exp_juicy = soma_eng.analyze_experience(juicy_recs, "balanced")
    exp_dry = soma_eng.analyze_experience(dry_recs, "balanced")

    # 16: Dry Cube vs Juicy Hit (Stein-Stanford Multisensory Superadditivity)
    juicy_crunch = exp_juicy["emotional_summary"]["emotion_peaks"]["visceral_crunch"]
    dry_crunch = exp_dry["emotional_summary"]["emotion_peaks"]["visceral_crunch"]
    assert (
        juicy_crunch >= 0.65
        and dry_crunch <= 0.15
        and exp_juicy["sensory_summary"]["sensory_verdict"] == "AAA_JUICE"
        and exp_dry["sensory_summary"]["sensory_verdict"] == "FLAT_DRY"
        and exp_juicy["sensory_summary"]["sensory_adjusted_fun"] > exp_dry["sensory_summary"]["sensory_adjusted_fun"] + 6.0
    ), f"juicy={juicy_crunch}, dry={dry_crunch}, verdicts={exp_juicy['sensory_summary']['sensory_verdict']}/{exp_dry['sensory_summary']['sensory_verdict']}"
    print(f"[PASS 16] Dry vs Juicy Hit      -> Juicy Crunch={juicy_crunch:.2f} ({exp_juicy['sensory_summary']['sensory_verdict']}) vs Dry={dry_crunch:.2f} ({exp_dry['sensory_summary']['sensory_verdict']})")

    # 17: Temporal Binding Window (14ms Synced vs 220ms Desynced A/V)
    desync_recs = [{**r, "av_sync_ms": 220.0} if r["kind"] == "event" else r for r in juicy_recs]
    exp_desync = soma_eng.analyze_experience(desync_recs, "balanced")
    desync_crunch = exp_desync["emotional_summary"]["emotion_peaks"]["visceral_crunch"]
    desync_fric = exp_desync["emotional_summary"]["emotion_peaks"]["sensory_friction"]
    assert juicy_crunch > desync_crunch + 0.45 and desync_fric >= 0.55, f"desync_crunch={desync_crunch}, fric={desync_fric}"
    print(f"[PASS 17] Temporal Binding TBW  -> 14ms Sync Crunch={juicy_crunch:.2f} vs 220ms Desync Crunch={desync_crunch:.2f}, Friction={desync_fric:.2f}")

    # 18: Visual Soup / Pelli Crowding Trap
    soup_recs = [{**r, "vfx_clutter": 0.90, "visual_clarity": 0.22} if r["kind"] == "sample" else r for r in juicy_recs]
    exp_soup = soma_eng.analyze_experience(soup_recs, "balanced")
    soup_crowd = exp_soup["sensory_summary"]["peak_visual_crowding"]
    soup_fric = exp_soup["emotional_summary"]["emotion_peaks"]["sensory_friction"]
    soup_crunch = exp_soup["emotional_summary"]["emotion_peaks"]["visceral_crunch"]
    assert soup_crowd >= 0.70 and soup_fric >= 0.60 and soup_crunch < juicy_crunch - 0.35, (
        f"crowd={soup_crowd}, fric={soup_fric}, soup_crunch={soup_crunch}"
    )
    print(f"[PASS 18] Visual Soup Crowding  -> Crowding={soup_crowd:.2f}, Friction={soup_fric:.2f} | Crunch crushed {juicy_crunch:.2f} -> {soup_crunch:.2f}")

    # 19: Input Latency & Frame-Stutter Mud vs 60fps Fluency
    lag_recs = [
        {**r, "fps": 24.0, "frame_jitter_ms": 15.0, "input_latency_ms": 145.0, "anim_smoothness": 0.30}
        if r["kind"] == "sample"
        else r
        for r in juicy_recs
    ]
    exp_lag = soma_eng.analyze_experience(lag_recs, "balanced")
    lag_fluency = exp_lag["sensory_summary"]["mean_kinesthetic_fluency"]
    lag_fric = exp_lag["emotional_summary"]["emotion_peaks"]["sensory_friction"]
    clean_flow = exp_juicy["emotional_summary"]["emotion_means"]["flow_locked_in"]
    lag_flow = exp_lag["emotional_summary"]["emotion_means"]["flow_locked_in"]
    assert (
        lag_fluency < 0.35
        and lag_fric >= 0.65
        and clean_flow > lag_flow + 0.12
        and exp_lag["emotional_summary"]["peak_quit_urge"] > exp_juicy["emotional_summary"]["peak_quit_urge"] + 0.15
    ), f"lag_fluency={lag_fluency}, lag_fric={lag_fric}, flow={clean_flow}/{lag_flow}"
    print(f"[PASS 19] Lag & Stutter Fluency -> Lag Fluency={lag_fluency:.2f}, Friction={lag_fric:.2f} | Flow {clean_flow:.2f} -> {lag_flow:.2f}")

    # 20: Art Cohesion & Adaptive Music Resonance -> Aesthetic Immersion
    juicy_imm = exp_juicy["emotional_summary"]["emotion_peaks"]["aesthetic_immersion"]
    juicy_imm_mean = exp_juicy["emotional_summary"]["emotion_means"]["aesthetic_immersion"]
    dry_imm_mean = exp_dry["emotional_summary"]["emotion_means"]["aesthetic_immersion"]
    juicy_music = exp_juicy["sensory_summary"]["mean_music_resonance"]
    dry_music = exp_dry["sensory_summary"]["mean_music_resonance"]
    assert juicy_imm >= 0.65 and juicy_imm_mean > dry_imm_mean + 0.30 and juicy_music > dry_music + 0.25, (
        f"imm={juicy_imm}, means={juicy_imm_mean}/{dry_imm_mean}, music={juicy_music}/{dry_music}"
    )
    print(f"[PASS 20] Aesthetic Immersion   -> Peak={juicy_imm:.2f} (Mean {juicy_imm_mean:.2f} vs Dry {dry_imm_mean:.2f}) | Music Sync={juicy_music:.2f}")

    print("\nALL 20 NEURO-AFFECTIVE & SENSORY CRAFT INVARIANT TESTS PASSED.")


if __name__ == "__main__":
    run_all_tests()

