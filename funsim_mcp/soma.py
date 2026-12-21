"""
FunSim v4.0 SomaEngine — Computational Affective, Interoceptive & Multisensory
Neuroscience Core (Circuits #6, #7 & #8).

Extends FunSim v2.0's 5 neuro-dynamical circuits with:
  Circuit #6: Active Inference Affect (Joffily & Coricelli 2013; Hesp et al. 2021),
              3D PAD Core Affect (Mehrabian & Russell), Scherer Appraisal,
              Autonomic Interoception (HR, HRV, Breath, Muscle Tension, Gut-Drop),
              15 Orthogonal Game Emotions, and Cognitive-Affective Modulators.
  Circuit #7: Damasio Somatic Marker Bank — persistent zone & mechanic emotional
              memory tags that fire pre-stimulus anticipatory flinch or eager pull.
  Circuit #8: Multisensory Craft & Kinesthetic Juice Core — Stein-Stanford A/V
              superadditivity & Temporal Binding Window, Pelli-Rosenholtz visual
              crowding vs. figure-ground clarity, Claypool input latency & frame
              fluency, Reber aesthetic processing fluency, Pichlmair-Johansen
              hitstop/camera-kick juice, and Juslin-Vastfjall music resonance.

Provides:
  - SomaEngine.analyze_experience(records, persona): Full chronological felt
    timeline, 15-emotion dynamics, sensory craft & juice diagnostics, somatic
    scars/anchors, first-person beat stream, and embodied design empathy review.
  - EmbodiedPlayerSession: Stateful tick-by-tick live interoceptive body so an
    external AI coding model can literally feel each gameplay step in real time
    and have its attention, risk appetite, exploration drive, and quit urge
    modulated by its live emotional and sensory state.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple

try:
    from .engine import FunSimulator, PERSONAS, PersonaConfig
except ImportError:
    from engine import FunSimulator, PERSONAS, PersonaConfig

SCIENTIFIC_CITATIONS: List[Dict[str, Any]] = [
    {"circuit": "Circuit #1 · FlyBloom Novelty", "citation": "Dasgupta, Sheehan, Stevens & Navlakha (2018), PNAS 115(51), 13093-13098"},
    {"circuit": "Circuit #2 · Basal Ganglia D1/D2 & Negativity Bias", "citation": "Frank, Seeberger & O'Reilly (2004), Science 306(5703), 1940-1943; Baumeister et al. (2001), Rev. Gen. Psychol. 5(4), 323-370"},
    {"circuit": "Circuit #3 · LC-NE Tonic/Phasic & Wundt Curve", "citation": "Aston-Jones & Cohen (2005), Annu. Rev. Neurosci. 28, 403-450; Berlyne (1970), Percept. Psychophys. 8(5), 279-286"},
    {"circuit": "Circuit #4 · Weber-Fechner Contrast Adaptation", "citation": "Fairhall, Lewen, Bialek & de Ruyter van Steveninck (2001), Nature 412, 787-792; Fechner (1860)"},
    {"circuit": "Circuit #5 · Hippocampal Salience & Peak-End", "citation": "Kahneman et al. (1993), Psychol. Sci. 4(6), 401-405; Frey & Morris (1997), Nature 385, 533-536"},
    {"circuit": "Circuit #6 · Active Inference Affect (-dFE/dt)", "citation": "Joffily & Coricelli (2013), PLoS Comput. Biol. 9(6), e1003094; Hesp et al. (2021), Neural Comput. 33(2), 398-446"},
    {"circuit": "Circuit #6 · Appraisal, 3D PAD, Flow & Neurovisceral HRV", "citation": "Scherer (2009), Cogn. Emot. 23(7); Russell (1980), JPSP 39(6); Thayer & Lane (2000), J. Affect. Disord. 61(3); Easterbrook (1959), Psychol. Rev. 66(3); Csikszentmihalyi (1990)"},
    {"circuit": "Circuit #7 · Damasio Somatic Markers", "citation": "Damasio (1994), Descartes' Error; Bechara, Damasio, Tranel & Damasio (1997), Science 275(5304), 1293-1295"},
    {"circuit": "Circuit #8 · Multisensory Superadditivity & Temporal Binding", "citation": "Stein & Stanford (2008), Nat. Rev. Neurosci. 9(4), 255-266; Meredith, Nemitz & Stein (1987), J. Neurosci. 7(10), 3215-3229"},
    {"circuit": "Circuit #8 · Visual Crowding & Feature Clutter", "citation": "Pelli & Tillman (2008), Nat. Neurosci. 11(10), 1129-1135; Rosenholtz, Li & Nakano (2007), J. Vision 7(2):17"},
    {"circuit": "Circuit #8 · Aesthetic Processing Fluency", "citation": "Reber, Schwarz & Winkielman (2004), Pers. Soc. Psychol. Rev. 8(4), 364-382"},
    {"circuit": "Circuit #8 · Input Latency & Frame Pacing", "citation": "Claypool & Claypool (2006), Commun. ACM 49(11), 40-45"},
    {"circuit": "Circuit #8 · Game Feel, Hitstop & Musical Emotion", "citation": "Pichlmair & Johansen (2021), IEEE Trans. Games 14(2), 138-152; Swink (2009); Juslin & Vastfjall (2008), Behav. Brain Sci. 31(5), 559-575"},
    {"circuit": "Calibration & Pacing", "citation": "Bradley & Terry (1952), Biometrika 39(3/4), 324-345; Booth (2009), Valve L4D AI Director"},
]

SAMPLE_SENSORY_KEYS: Tuple[str, ...] = (
    "fps",
    "frame_jitter_ms",
    "input_latency_ms",
    "anim_smoothness",
    "visual_clarity",
    "vfx_clutter",
    "art_cohesion",
    "music_energy",
    "audio_clarity",
)

EVENT_SENSORY_KEYS: Tuple[str, ...] = (
    "hitstop_ms",
    "camera_impulse",
    "vfx_intensity",
    "audio_punch",
    "av_sync_ms",
    "haptic_kick",
)

EMOTION_KEYS: Tuple[str, ...] = (
    "flow_locked_in",
    "clutch_electric",
    "triumph_catharsis",
    "awe_wonder",
    "curiosity_pull",
    "dread_suspense",
    "warm_relief",
    "unfair_betrayal",
    "panic_overwhelm",
    "burnout_exhaustion",
    "hollow_deja_vu",
    "dead_boredom",
    "visceral_crunch",
    "aesthetic_immersion",
    "sensory_friction",
)

POSITIVE_DRAMATIC_EMOTIONS = {
    "flow_locked_in",
    "clutch_electric",
    "triumph_catharsis",
    "awe_wonder",
    "curiosity_pull",
    "dread_suspense",
    "warm_relief",
    "visceral_crunch",
    "aesthetic_immersion",
}

EMOTION_LABELS: Dict[str, str] = {
    "flow_locked_in": "Flow (Locked-In)",
    "clutch_electric": "Clutch (Electric Edge)",
    "triumph_catharsis": "Triumph & Catharsis",
    "awe_wonder": "Awe & Wonder",
    "curiosity_pull": "Curiosity Pull",
    "dread_suspense": "Suspenseful Dread",
    "warm_relief": "Warm Relief",
    "unfair_betrayal": "Unfair Betrayal (Tilt)",
    "panic_overwhelm": "Chaotic Panic",
    "burnout_exhaustion": "Sensory Burnout",
    "hollow_deja_vu": "Hollow Deja Vu",
    "dead_boredom": "Dead Boredom",
    "visceral_crunch": "Visceral Impact (Juice)",
    "aesthetic_immersion": "Aesthetic Immersion",
    "sensory_friction": "Sensory Friction (Lag/Soup)",
}


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


@dataclass
class SomaState:
    fe: float = 0.20
    hr_bpm: float = 72.0
    hrv_ms: float = 68.0
    resolution_surge: float = 0.0
    betrayal_shock: float = 0.0
    fair_setback_pulse: float = 0.0
    discovery_pulse: float = 0.0
    quit_urge: float = 0.0
    # Circuit #8 Multisensory Craft & Juice state
    impact_juice_pulse: float = 0.0
    desync_jolt: float = 0.0
    shake_nausea: float = 0.0
    sensory_seen: bool = False
    sample_sensory_seen: bool = False
    event_sensory_seen: bool = False
    last_av_sync_ms: float = 18.0
    max_av_sync_ms: float = 0.0
    peak_shake_nausea: float = 0.0
    zone_markers: Dict[str, float] = field(default_factory=dict)
    zone_marker_time: Dict[str, float] = field(default_factory=dict)
    mech_markers: Dict[str, float] = field(default_factory=dict)
    mech_marker_time: Dict[str, float] = field(default_factory=dict)
    seen_mechanics: Dict[str, int] = field(default_factory=dict)
    last_zone: str = ""
    last_threat: float = 0.10


class SomaEngine:
    """Deterministic Circuits #6, #7 & #8 affective, interoceptive & sensory processor."""

    def __init__(self, dt: float = 0.2, sim: Optional[FunSimulator] = None) -> None:
        self.dt = dt
        self.sim = sim or FunSimulator(dt=dt)

    def _step_soma(
        self,
        soma: SomaState,
        pt: Dict[str, Any],
        step_events: List[Dict[str, Any]],
        sample: Optional[Dict[str, Any]],
    ) -> Dict[str, Any]:
        dt = self.dt
        threat = float(sample.get("threat", 0.1)) if sample else 0.1
        t = float(pt["t"])
        zone = str(pt["zone"])
        A = float(pt["A"])
        A_tonic = float(pt["A_tonic"])
        A_phasic = float(pt["A_phasic"])
        G = float(pt["G"])
        V = float(pt["V"])
        M = float(pt["M"])
        clutch = float(pt["clutch"])
        N = float(pt["N"])
        E = float(pt["E"])
        C = float(pt["C"])
        salience = float(pt["salience"])
        F = float(pt["F"])
        agency_mem = float(pt["agency_mem"])
        a_rate = float(pt["a_rate"])

        # Decay acute affective & sensory impulses smoothly
        soma.resolution_surge *= math.exp(-dt / 2.2)
        soma.betrayal_shock *= math.exp(-dt / 3.4)
        soma.fair_setback_pulse *= math.exp(-dt / 2.6)
        soma.discovery_pulse *= math.exp(-dt / 3.2)
        soma.impact_juice_pulse *= math.exp(-dt / 1.8)
        soma.desync_jolt *= math.exp(-dt / 2.6)
        soma.shake_nausea *= math.exp(-dt / 2.2)

        # Circuit #8A: Continuous Sensory Craft, Kinesthetic Fluency & Visual Crowding
        sample_has_sensory = sample is not None and any(
            sample.get(k) is not None for k in SAMPLE_SENSORY_KEYS
        )
        if sample_has_sensory:
            soma.sensory_seen = True
            soma.sample_sensory_seen = True

        fps = float(sample["fps"]) if (sample and sample.get("fps") is not None) else 60.0
        jitter = float(sample["frame_jitter_ms"]) if (sample and sample.get("frame_jitter_ms") is not None) else 1.5
        latency = float(sample["input_latency_ms"]) if (sample and sample.get("input_latency_ms") is not None) else 28.0
        anim = _clamp(float(sample["anim_smoothness"]), 0.0, 1.0) if (sample and sample.get("anim_smoothness") is not None) else 0.80
        vis_clarity = _clamp(float(sample["visual_clarity"]), 0.0, 1.0) if (sample and sample.get("visual_clarity") is not None) else 0.78
        vfx_clutter = _clamp(float(sample["vfx_clutter"]), 0.0, 1.0) if (sample and sample.get("vfx_clutter") is not None) else 0.15
        art_cohesion = _clamp(float(sample["art_cohesion"]), 0.0, 1.0) if (sample and sample.get("art_cohesion") is not None) else 0.75
        audio_clarity = _clamp(float(sample["audio_clarity"]), 0.0, 1.0) if (sample and sample.get("audio_clarity") is not None) else 0.80
        has_music = sample is not None and sample.get("music_energy") is not None
        music_energy = _clamp(float(sample["music_energy"]), 0.0, 1.0) if has_music else 0.0

        fps_score = _clamp((fps - 18.0) / 42.0, 0.0, 1.0)
        jitter_score = _clamp(1.0 - max(0.0, jitter - 1.5) / 16.0, 0.0, 1.0)
        latency_score = _clamp(1.0 - max(0.0, latency - 32.0) / 110.0, 0.0, 1.0)
        kinesthetic_fluency = _clamp(
            0.28 * fps_score + 0.24 * jitter_score + 0.28 * latency_score + 0.20 * anim,
            0.0,
            1.0,
        )
        motor_mud = _clamp(1.0 - kinesthetic_fluency, 0.0, 1.0)
        visual_crowding = _clamp(
            _clamp((vfx_clutter - 0.42) / 0.46, 0.0, 1.0) * (1.0 - 0.55 * vis_clarity)
            + _clamp((0.45 - vis_clarity) / 0.35, 0.0, 1.0) * 0.55,
            0.0,
            1.0,
        )
        if has_music:
            music_sync = _clamp(1.0 - abs(music_energy - A) / 0.75, 0.0, 1.0) * (
                0.45 if (music_energy <= 0.05 and A >= 0.45) else 1.0
            )
        else:
            music_sync = 0.65
        audiovisual_cohesion = _clamp(
            (0.34 * art_cohesion + 0.30 * vis_clarity + 0.20 * music_sync + 0.16 * audio_clarity)
            * (1.0 - 0.78 * visual_crowding),
            0.0,
            1.0,
        )

        # Pre-stimulus Damasio Somatic Marker anticipation BEFORE new events overwrite memory
        somatic_anticipation = 0.0
        somatic_flash: Optional[str] = None
        if zone in soma.zone_markers:
            age = t - soma.zone_marker_time.get(zone, t)
            if age >= 1.2:
                zm = soma.zone_markers[zone]
                somatic_anticipation = zm
                if zm <= -0.30 and soma.last_zone != zone:
                    somatic_flash = (
                        f"Somatic flinch upon re-entering '{zone}' "
                        f"(amygdala scar {zm:+.2f} from earlier unfair pain)"
                    )
                elif zm >= 0.35 and soma.last_zone != zone:
                    somatic_flash = (
                        f"Warm anticipatory pull entering '{zone}' "
                        f"(positive somatic anchor {zm:+.2f})"
                    )

        # Process discrete events at this tick for appraisal pulses, somatic markers & Circuit #8B Impact Juice
        active_mech: Optional[str] = None
        active_event_type: Optional[str] = None
        for ev in step_events:
            mech = str(ev.get("mechanic", "action"))
            ev_type = str(ev.get("type", "event"))
            outcome = float(ev.get("outcome", 0.0))
            agency = float(ev.get("agency_coherence", 0.85))
            active_mech = mech
            active_event_type = ev_type
            soma.seen_mechanics[mech] = soma.seen_mechanics.get(mech, 0) + 1

            # Check existing mechanic somatic marker before update
            if mech in soma.mech_markers and (t - soma.mech_marker_time.get(mech, t)) >= 1.2:
                mm = soma.mech_markers[mech]
                if abs(mm) > abs(somatic_anticipation):
                    somatic_anticipation = mm
                if mm <= -0.35 and somatic_flash is None:
                    somatic_flash = f"Pre-impact dread on '{mech}' (learned scar {mm:+.2f})"

            # Appraisal impulses
            if outcome < -0.20:
                if agency < 0.58:
                    soma.betrayal_shock = _clamp(
                        soma.betrayal_shock + 1.10 * abs(outcome) * (1.0 - agency), 0.0, 1.4
                    )
                else:
                    soma.fair_setback_pulse = _clamp(
                        soma.fair_setback_pulse + 0.78 * abs(outcome) * agency, 0.0, 1.2
                    )
            elif outcome > 0.35:
                struggle_context = _clamp(V + 0.65 * soma.fe + (0.30 if ev_type == "milestone" else 0.0), 0.0, 1.3)
                if ev_type in ("milestone", "challenge_win") and (V > 0.14 or soma.fe > 0.24 or outcome >= 0.85):
                    soma.resolution_surge = _clamp(
                        soma.resolution_surge + 0.78 * outcome * max(0.45, struggle_context), 0.0, 1.4
                    )
                if ev_type == "discovery" or (N >= 0.52 and soma.seen_mechanics[mech] == 1):
                    soma.discovery_pulse = _clamp(
                        soma.discovery_pulse + 0.88 * max(0.45, N) * max(0.4, outcome), 0.0, 1.3
                    )

            # Circuit #8B: Stein-Stanford Multisensory Impact Juice & Temporal Binding Window
            ev_has_sensory = any(ev.get(k) is not None for k in EVENT_SENSORY_KEYS)
            if ev_has_sensory:
                soma.sensory_seen = True
                soma.event_sensory_seen = True
                hitstop_ms = max(0.0, float(ev["hitstop_ms"])) if ev.get("hitstop_ms") is not None else 0.0
                cam = _clamp(float(ev["camera_impulse"]), 0.0, 1.0) if ev.get("camera_impulse") is not None else 0.0
                vfx = _clamp(float(ev["vfx_intensity"]), 0.0, 1.0) if ev.get("vfx_intensity") is not None else 0.0
                sfx = _clamp(float(ev["audio_punch"]), 0.0, 1.0) if ev.get("audio_punch") is not None else 0.0
                av_sync_ms = max(0.0, float(ev["av_sync_ms"])) if ev.get("av_sync_ms") is not None else 18.0
                haptic = _clamp(float(ev["haptic_kick"]), 0.0, 1.0) if ev.get("haptic_kick") is not None else 0.0

                soma.last_av_sync_ms = av_sync_ms
                if av_sync_ms > soma.max_av_sync_ms:
                    soma.max_av_sync_ms = av_sync_ms

                if hitstop_ms <= 0.0:
                    hitstop_q = 0.0
                elif hitstop_ms <= 65.0:
                    hitstop_q = _clamp(hitstop_ms / 50.0, 0.0, 1.0)
                else:
                    hitstop_q = _clamp(math.exp(-(((hitstop_ms - 65.0) / 68.0) ** 2)), 0.0, 1.0)
                hitstop_freeze_pen = _clamp((hitstop_ms - 150.0) / 140.0, 0.0, 1.0)
                cam_q = _clamp(cam / 0.45, 0.0, 1.0) * (1.0 - 0.65 * _clamp((cam - 0.80) / 0.20, 0.0, 1.0))
                shake_pen = _clamp((cam - 0.84) / 0.16, 0.0, 1.0)
                tbw_binding = math.exp(-((av_sync_ms / 88.0) ** 2))

                unimodal = 0.30 * vfx + 0.34 * sfx + 0.22 * hitstop_q + 0.14 * cam_q + 0.08 * haptic
                superadditive = 0.48 * math.sqrt(vfx * sfx) * (0.45 + 0.55 * max(hitstop_q, cam_q))
                raw_juice = _clamp(
                    (unimodal + superadditive)
                    * tbw_binding
                    * (1.0 - 0.65 * visual_crowding)
                    * (0.45 + 0.55 * kinesthetic_fluency),
                    0.0,
                    1.2,
                )
                soma.impact_juice_pulse = _clamp(soma.impact_juice_pulse + 0.92 * raw_juice, 0.0, 1.25)

                if av_sync_ms > 95.0 and (vfx > 0.25 or sfx > 0.25):
                    soma.desync_jolt = _clamp(
                        soma.desync_jolt + 0.95 * _clamp((av_sync_ms - 85.0) / 110.0, 0.0, 1.0),
                        0.0,
                        1.2,
                    )
                if shake_pen > 0.0 or hitstop_freeze_pen > 0.0:
                    soma.shake_nausea = _clamp(
                        soma.shake_nausea + 0.75 * max(shake_pen, hitstop_freeze_pen),
                        0.0,
                        1.2,
                    )
                    if soma.shake_nausea > soma.peak_shake_nausea:
                        soma.peak_shake_nausea = soma.shake_nausea

            # Write Damasio Somatic Marker (salience-weighted amygdala/insula memory)
            if outcome < 0:
                ev_val = _clamp(outcome * (1.50 - 0.95 * agency), -1.0, 0.0)
            else:
                ev_val = _clamp(outcome * (0.40 + 0.60 * N), 0.0, 1.0)
            lr = _clamp(0.32 + 0.32 * salience, 0.28, 0.74)
            prev_m = soma.mech_markers.get(mech, 0.0)
            soma.mech_markers[mech] = _clamp(prev_m + lr * (ev_val - prev_m), -1.0, 1.0)
            soma.mech_marker_time[mech] = t

            prev_z = soma.zone_markers.get(zone, 0.0)
            soma.zone_markers[zone] = _clamp(prev_z + 0.72 * lr * (ev_val - prev_z), -1.0, 1.0)
            soma.zone_marker_time[zone] = t

        soma.last_zone = zone
        soma.last_threat = threat

        # Circuit #6A: Active Inference Free Energy FE(t) & Error Velocity (-dFE/dt)
        fe_inst = _clamp(
            0.34 * C
            + 0.36 * V
            + 0.26 * (1.0 - agency_mem) * _clamp(V + 0.20, 0.0, 1.0)
            + 0.18 * E
            + 0.14 * max(0.0, threat - G)
            + 0.24 * soma.betrayal_shock
            - 0.22 * soma.resolution_surge,
            0.0,
            1.2,
        )
        fe_prev = soma.fe
        soma.fe = soma.fe + (fe_inst - soma.fe) * (dt / 1.2)
        fe_velocity = _clamp(-(soma.fe - fe_prev) / dt + 0.55 * soma.resolution_surge, -1.5, 1.5)

        # Circuit #8C: 3 Sensory-Affective Emotions (strictly 0 when sensory telemetry absent)
        if soma.sensory_seen:
            visceral_crunch = _clamp(
                soma.impact_juice_pulse
                * (0.55 + 0.45 * kinesthetic_fluency)
                * (1.0 - 0.72 * visual_crowding)
                * (1.0 - 0.70 * soma.desync_jolt),
                0.0,
                1.0,
            )
            aesthetic_immersion = (
                _clamp(
                    audiovisual_cohesion
                    * (0.45 + 0.55 * kinesthetic_fluency)
                    * (0.55 + 0.45 * _clamp(1.0 - E, 0.0, 1.0))
                    * (1.0 - 0.68 * soma.betrayal_shock)
                    * (1.0 - 0.75 * visual_crowding)
                    * 1.12,
                    0.0,
                    1.0,
                )
                if soma.sample_sensory_seen
                else 0.0
            )
            sensory_friction = _clamp(
                0.88 * visual_crowding
                + 0.82 * _clamp((motor_mud - 0.22) / 0.58, 0.0, 1.0)
                + 0.78 * soma.desync_jolt
                + 0.65 * soma.shake_nausea,
                0.0,
                1.0,
            )
        else:
            visceral_crunch = 0.0
            aesthetic_immersion = 0.0
            sensory_friction = 0.0

        # Circuit #6B: 3D PAD Core Affect (Pleasure, Arousal, Dominance)
        pleasure = _clamp(
            (F - 50.0) / 40.0
            + 0.35 * math.tanh(fe_velocity)
            + 0.34 * soma.resolution_surge
            - 0.55 * soma.betrayal_shock
            + 0.18 * somatic_anticipation,
            -1.0,
            1.0,
        )
        arousal = _clamp(
            0.68 * A
            + 0.26 * A_phasic
            + 0.14 * max(0.0, -somatic_anticipation)
            + 0.12 * soma.betrayal_shock,
            0.0,
            1.0,
        )
        g_ratio = (G + 0.08) / (G + V + 0.16)
        dominance = _clamp(
            (agency_mem - 0.50) * 1.45
            + (g_ratio - 0.50) * 0.95
            - 0.78 * C
            - 0.44 * E
            - 0.48 * soma.betrayal_shock,
            -1.0,
            1.0,
        )

        if soma.sensory_seen:
            pleasure = _clamp(
                pleasure + 0.26 * visceral_crunch + 0.20 * aesthetic_immersion - 0.42 * sensory_friction,
                -1.0,
                1.0,
            )
            dominance = _clamp(
                dominance + 0.14 * visceral_crunch - 0.44 * sensory_friction,
                -1.0,
                1.0,
            )

        # Circuit #6C: 15 Orthogonal Felt Game Emotions
        wundt_sweet = math.exp(-(((A - 0.60) / 0.24) ** 2))
        flow_locked_in = _clamp(
            wundt_sweet
            * _clamp((M + 0.16) / 0.62, 0.0, 1.0)
            * _clamp((agency_mem - 0.45) / 0.42, 0.0, 1.0)
            * _clamp(N / 0.38, 0.20, 1.0)
            * (1.0 - 0.68 * E)
            * (1.0 - 0.82 * C)
            * (1.0 - 0.75 * soma.betrayal_shock)
            * 1.18,
            0.0,
            1.0,
        )
        if soma.sensory_seen:
            flow_locked_in = _clamp(
                flow_locked_in * (1.0 - 0.55 * sensory_friction) * (1.0 + 0.14 * visceral_crunch),
                0.0,
                1.0,
            )

        clutch_electric = _clamp(
            _clamp(clutch / 0.34, 0.0, 1.0)
            * _clamp((A - 0.30) / 0.38, 0.0, 1.0)
            * _clamp((agency_mem - 0.50) / 0.35, 0.0, 1.0)
            * (1.0 - 0.75 * C)
            * (1.0 - 0.70 * soma.betrayal_shock)
            * 1.18,
            0.0,
            1.0,
        )
        triumph_catharsis = _clamp(
            (
                0.88 * soma.resolution_surge
                + 0.52 * _clamp(-a_rate / 0.32, 0.0, 1.0) * _clamp(M / 0.38, 0.0, 1.0)
                + 0.32 * _clamp(fe_velocity, 0.0, 1.0)
            )
            * _clamp((agency_mem - 0.38) / 0.42, 0.0, 1.0)
            * (1.0 - 0.70 * soma.betrayal_shock),
            0.0,
            1.0,
        )
        awe_wonder = _clamp(
            (
                0.72 * soma.discovery_pulse
                + 0.48 * _clamp((N - 0.46) / 0.42, 0.0, 1.0) * _clamp((pleasure + 0.25) / 1.0, 0.0, 1.0)
            )
            * (1.0 - 0.75 * C)
            * (1.0 - 0.65 * soma.betrayal_shock),
            0.0,
            1.0,
        )
        curiosity_pull = _clamp(
            _clamp((N - 0.34) / 0.52, 0.0, 1.0)
            * _clamp(agency_mem, 0.0, 1.0)
            * (1.0 - 0.80 * C)
            * (1.0 - 0.60 * E)
            * (0.62 + 0.38 * soma.discovery_pulse),
            0.0,
            1.0,
        )
        dread_suspense = _clamp(
            (
                0.52 * threat
                + 0.45 * _clamp(V / 0.52, 0.0, 1.0)
                + 0.38 * soma.fair_setback_pulse
                + 0.28 * max(0.0, -somatic_anticipation)
            )
            * _clamp((agency_mem - 0.54) / 0.30, 0.0, 1.0)
            * (1.0 - 0.85 * C)
            * (1.0 - 0.85 * soma.betrayal_shock),
            0.0,
            1.0,
        )
        warm_relief = _clamp(
            _clamp((0.48 - A) / 0.28, 0.0, 1.0)
            * _clamp((A_tonic - A + 0.14) / 0.30, 0.0, 1.0)
            * (0.55 + 0.45 * _clamp(M + 0.25, 0.0, 1.0))
            * (1.0 - 0.80 * soma.betrayal_shock)
            + 0.42 * soma.resolution_surge * _clamp((0.58 - A) / 0.35, 0.0, 1.0),
            0.0,
            1.0,
        )
        unfair_betrayal = _clamp(
            0.88 * soma.betrayal_shock
            + 0.78 * _clamp((0.62 - agency_mem) / 0.40, 0.0, 1.0) * _clamp(V / 0.42, 0.0, 1.0)
            + 0.36 * max(0.0, -somatic_anticipation) * _clamp((0.68 - agency_mem) / 0.38, 0.0, 1.0),
            0.0,
            1.0,
        )
        panic_overwhelm = _clamp(
            0.92 * _clamp((C - 0.18) / 0.44, 0.0, 1.0)
            + 0.42 * _clamp(-dominance, 0.0, 1.0) * _clamp((A - 0.54) / 0.35, 0.0, 1.0),
            0.0,
            1.0,
        )
        burnout_exhaustion = _clamp(
            0.86 * _clamp((E - 0.20) / 0.54, 0.0, 1.0)
            + 0.40 * _clamp((A_tonic - 0.60) / 0.30, 0.0, 1.0) * _clamp(E / 0.38, 0.0, 1.0),
            0.0,
            1.0,
        )
        hollow_deja_vu = _clamp(
            _clamp((0.36 - N) / 0.25, 0.0, 1.0)
            * _clamp((A - 0.16) / 0.30, 0.25, 1.0)
            * (1.0 - 0.60 * soma.betrayal_shock)
            * (1.0 - 0.60 * C),
            0.0,
            1.0,
        )
        dead_boredom = _clamp(
            _clamp((0.30 - A) / 0.24, 0.0, 1.0)
            * _clamp((0.46 - N) / 0.35, 0.30, 1.0)
            * (1.0 - 0.75 * warm_relief)
            * (1.0 - 0.60 * soma.resolution_surge),
            0.0,
            1.0,
        )

        emotions = {
            "flow_locked_in": round(flow_locked_in, 3),
            "clutch_electric": round(clutch_electric, 3),
            "triumph_catharsis": round(triumph_catharsis, 3),
            "awe_wonder": round(awe_wonder, 3),
            "curiosity_pull": round(curiosity_pull, 3),
            "dread_suspense": round(dread_suspense, 3),
            "warm_relief": round(warm_relief, 3),
            "unfair_betrayal": round(unfair_betrayal, 3),
            "panic_overwhelm": round(panic_overwhelm, 3),
            "burnout_exhaustion": round(burnout_exhaustion, 3),
            "hollow_deja_vu": round(hollow_deja_vu, 3),
            "dead_boredom": round(dead_boredom, 3),
            "visceral_crunch": round(visceral_crunch, 3),
            "aesthetic_immersion": round(aesthetic_immersion, 3),
            "sensory_friction": round(sensory_friction, 3),
        }
        sorted_em = sorted(emotions.items(), key=lambda kv: kv[1], reverse=True)
        dominant_emotion, dominant_intensity = sorted_em[0]
        secondary_emotion, secondary_intensity = sorted_em[1]

        # Autonomic Interoception (Virtual Physiology)
        target_hr = _clamp(
            64.0
            + 76.0 * arousal
            + 18.0 * clutch
            + 16.0 * unfair_betrayal
            + 12.0 * max(0.0, -somatic_anticipation)
            - 10.0 * warm_relief,
            60.0,
            174.0,
        )
        soma.hr_bpm = soma.hr_bpm + (target_hr - soma.hr_bpm) * (dt / 1.5)

        target_hrv = _clamp(
            76.0
            - 42.0 * A_tonic
            - 26.0 * E
            - 24.0 * unfair_betrayal
            - 20.0 * C
            + 26.0 * warm_relief
            + 18.0 * triumph_catharsis,
            14.0,
            96.0,
        )
        soma.hrv_ms = soma.hrv_ms + (target_hrv - soma.hrv_ms) * (dt / 1.8)

        breath_rate_rpm = round(_clamp(12.0 + 16.0 * arousal + 6.0 * C + 4.0 * E - 3.0 * warm_relief, 10.0, 36.0), 1)
        muscle_tension = _clamp(
            0.42 * A
            + 0.34 * V
            + 0.28 * clutch
            + 0.42 * unfair_betrayal
            + 0.24 * E
            + 0.24 * max(0.0, -somatic_anticipation)
            - 0.28 * warm_relief,
            0.0,
            1.0,
        )
        gut_drop = _clamp(
            0.60 * math.tanh(fe_velocity)
            + 0.52 * triumph_catharsis
            - 0.85 * unfair_betrayal
            - 0.32 * soma.fair_setback_pulse
            + 0.32 * somatic_anticipation,
            -1.0,
            1.0,
        )
        cognitive_tunneling = _clamp(
            0.52 * _clamp((A_tonic - 0.44) / 0.52, 0.0, 1.0)
            + 0.44 * C
            + 0.38 * unfair_betrayal
            + 0.28 * E,
            0.0,
            1.0,
        )

        # Cognitive-Affective Behavioral Modulators (real functional effect on AI player)
        quit_drive = (
            0.82 * unfair_betrayal
            + 0.56 * panic_overwhelm
            + 0.46 * burnout_exhaustion
            + 0.26 * dead_boredom
            + 0.22 * hollow_deja_vu
        )
        quit_relief = (
            0.45 * flow_locked_in
            + 0.72 * triumph_catharsis
            + 0.38 * clutch_electric
            + 0.35 * awe_wonder
            + 0.24 * warm_relief
        )
        if soma.sensory_seen:
            quit_drive += 0.48 * sensory_friction
            quit_relief += 0.26 * visceral_crunch + 0.18 * aesthetic_immersion

        soma.quit_urge = _clamp(
            soma.quit_urge
            + (quit_drive * (1.0 - soma.quit_urge) * 0.48 - quit_relief * soma.quit_urge * 0.72 - 0.03 * soma.quit_urge) * dt,
            0.0,
            1.0,
        )

        attention_aperture = _clamp(
            0.84 - 0.54 * cognitive_tunneling - 0.24 * panic_overwhelm + 0.16 * awe_wonder + 0.12 * warm_relief,
            0.15,
            1.0,
        )
        if soma.sensory_seen:
            attention_aperture = _clamp(attention_aperture - 0.34 * sensory_friction, 0.15, 1.0)

        risk_appetite = _clamp(
            0.46
            + 0.32 * flow_locked_in
            + 0.24 * clutch_electric
            + 0.20 * triumph_catharsis
            - 0.30 * dread_suspense
            - 0.36 * panic_overwhelm
            + 0.18 * unfair_betrayal,
            0.05,
            1.0,
        )
        exploration_drive = _clamp(
            0.24
            + 0.54 * curiosity_pull
            + 0.46 * awe_wonder
            + 0.18 * warm_relief
            - 0.44 * hollow_deja_vu
            - 0.38 * burnout_exhaustion
            - 0.34 * panic_overwhelm,
            0.02,
            1.0,
        )
        base_jitter = (
            12.0 + 38.0 * burnout_exhaustion + 36.0 * panic_overwhelm + 24.0 * unfair_betrayal - 6.0 * flow_locked_in
        )
        if soma.sensory_seen:
            reaction_jitter_ms = round(_clamp(base_jitter + 42.0 * motor_mud + 24.0 * visual_crowding, 6.0, 140.0), 1)
        else:
            reaction_jitter_ms = round(_clamp(base_jitter, 6.0, 98.0), 1)

        av_sync_binding = math.exp(-((soma.last_av_sync_ms / 88.0) ** 2)) if soma.event_sensory_seen else 1.0
        sensory_pleasure_multiplier = (
            _clamp(1.0 + 0.18 * visceral_crunch + 0.14 * aesthetic_immersion - 0.34 * sensory_friction, 0.55, 1.35)
            if soma.sensory_seen
            else 1.0
        )

        return {
            "t": round(t, 2),
            "zone": zone,
            "F": F,
            "pad": {
                "pleasure": round(pleasure, 3),
                "arousal": round(arousal, 3),
                "dominance": round(dominance, 3),
            },
            "active_inference": {
                "free_energy": round(soma.fe, 3),
                "error_reduction_velocity": round(fe_velocity, 3),
            },
            "somatic": {
                "hr_bpm": round(soma.hr_bpm, 1),
                "hrv_ms": round(soma.hrv_ms, 1),
                "breath_rate_rpm": breath_rate_rpm,
                "muscle_tension": round(muscle_tension, 3),
                "gut_drop": round(gut_drop, 3),
                "cognitive_tunneling": round(cognitive_tunneling, 3),
                "somatic_anticipation": round(somatic_anticipation, 3),
                "somatic_flash": somatic_flash,
            },
            "sensory": {
                "sensory_active": soma.sensory_seen,
                "kinesthetic_fluency": round(kinesthetic_fluency if soma.sensory_seen else 1.0, 3),
                "impact_juice": round(_clamp(soma.impact_juice_pulse, 0.0, 1.0) if soma.sensory_seen else 0.0, 3),
                "audiovisual_cohesion": round(audiovisual_cohesion if soma.sample_sensory_seen else 0.0, 3),
                "visual_crowding": round(visual_crowding if soma.sensory_seen else 0.0, 3),
                "av_sync_binding": round(av_sync_binding, 3),
                "music_resonance": round(music_sync if soma.sample_sensory_seen else 0.0, 3),
                "sensory_pleasure_multiplier": round(sensory_pleasure_multiplier, 3),
                "fps": round(fps, 1),
                "input_latency_ms": round(latency, 1),
                "vfx_clutter": round(vfx_clutter, 3),
                "visual_clarity": round(vis_clarity, 3),
            },
            "emotions": emotions,
            "dominant_emotion": dominant_emotion,
            "dominant_intensity": round(dominant_intensity, 3),
            "secondary_emotion": secondary_emotion,
            "secondary_intensity": round(secondary_intensity, 3),
            "cognitive_modulators": {
                "attention_aperture": round(attention_aperture, 3),
                "impatience_quit_urge": round(soma.quit_urge, 3),
                "risk_appetite": round(risk_appetite, 3),
                "exploration_drive": round(exploration_drive, 3),
                "reaction_jitter_ms": reaction_jitter_ms,
            },
            "active_mechanic": active_mech,
            "active_event_type": active_event_type,
        }

    def synthesize_first_person_beat(self, pt: Dict[str, Any]) -> str:
        """
        Generates a grounded first-person interoceptive feeling statement directly
        from live somatic, PAD, active-inference, somatic-marker, and sensory signals.
        """
        t = pt["t"]
        zone = pt["zone"]
        dom = pt["dominant_emotion"]
        dom_val = pt["dominant_intensity"]
        sec = pt["secondary_emotion"]
        som = pt["somatic"]
        sen = pt["sensory"]
        cog = pt["cognitive_modulators"]
        mech = pt.get("active_mechanic")
        hr = int(round(som["hr_bpm"]))
        hrv = int(round(som["hrv_ms"]))
        quit_pct = int(round(cog["impatience_quit_urge"] * 100))

        mech_ctx = f" on '{mech}'" if mech else ""
        flash_ctx = f" {som['somatic_flash']}." if som.get("somatic_flash") else ""

        if dom == "unfair_betrayal":
            body = (
                f"My chest tightens (HR {hr} bpm, HRV {hrv} ms) and my stomach drops ({som['gut_drop']:+.2f}). "
                f"I feel blindsided{mech_ctx} in {zone} — zero fair agency to prevent it. "
                f"Tilt is taking over (quit urge {quit_pct}%)."
            )
        elif dom == "panic_overwhelm":
            body = (
                f"Pulse hammering ({hr} bpm), vision tunneling ({int(som['cognitive_tunneling']*100)}%). "
                f"Too much chaotic noise{mech_ctx} in {zone} — I can't read the pattern or regain control "
                f"(quit urge {quit_pct}%)."
            )
        elif dom == "burnout_exhaustion":
            body = (
                f"My hands feel heavy and jittery ({cog['reaction_jitter_ms']} ms jitter, HRV drained to {hrv} ms). "
                f"Non-stop pressure in {zone} with no exhale has numbed my senses — I need a breather valley."
            )
        elif dom == "hollow_deja_vu":
            body = (
                f"My brain just went on autopilot{mech_ctx} in {zone}. Even if the label changed, "
                f"my body recognizes the exact same rhythm (exploration drive down to {int(cog['exploration_drive']*100)}%)."
            )
        elif dom == "dead_boredom":
            body = (
                f"Pulse flat at {hr} bpm in {zone}. Nothing is asking anything of me — attention is drifting "
                f"away from the screen."
            )
        elif dom == "visceral_crunch":
            body = (
                f"Every strike lands with unmistakable physical weight{mech_ctx} in {zone}! "
                f"Hitstop, transient punch, and camera kick fuse into crisp visceral crunch "
                f"(impact juice {int(round(sen['impact_juice']*100))}%, fluency {int(round(sen['kinesthetic_fluency']*100))}%)."
            )
        elif dom == "aesthetic_immersion":
            body = (
                f"The world feels effortless to read and alive in {zone} — art cohesion, animation flow, "
                f"and music energy lock right into my pulse ({hr} bpm, visual clarity {int(round(sen['visual_clarity']*100))}%)."
            )
        elif dom == "sensory_friction":
            body = (
                f"Sensory drag is breaking immersion{mech_ctx} in {zone} ({int(round(sen['fps']))} fps, "
                f"{int(round(sen['input_latency_ms']))} ms latency, crowding {int(round(sen['visual_crowding']*100))}%). "
                f"Controls or visual soup are fighting my eyes and hands (quit urge {quit_pct}%)."
            )
        elif dom == "clutch_electric":
            body = (
                f"Heart pounding in my throat ({hr} bpm) yet hands are steady — pure electric edge{mech_ctx} in {zone}! "
                f"Hope and danger are razor-balanced; every millisecond matters."
            )
        elif dom == "triumph_catharsis":
            body = (
                f"Huge rush of relief and triumph{mech_ctx} in {zone}! Tension snaps into exhilaration "
                f"(error velocity {pt['active_inference']['error_reduction_velocity']:+.2f}, HRV rebounding to {hrv} ms)."
            )
        elif dom == "awe_wonder":
            body = (
                f"Wide-eyed pull{mech_ctx} in {zone} (attention aperture {int(cog['attention_aperture']*100)}%, "
                f"exploration {int(cog['exploration_drive']*100)}%) — genuine discovery that makes me want to see what's next."
            )
        elif dom == "dread_suspense":
            body = (
                f"Good, tense dread{mech_ctx} in {zone} (HR {hr} bpm, muscle tension {int(som['muscle_tension']*100)}%). "
                f"It feels dangerous, yet fair — I respect the threat and lean forward cautiously."
            )
        elif dom == "warm_relief":
            body = (
                f"Deep exhale in {zone} (HR settling to {hr} bpm, HRV recovering to {hrv} ms). "
                f"My shoulders drop and I savor the contrast before the next peak."
            )
        elif dom == "curiosity_pull":
            body = (
                f"Leaning in{mech_ctx} in {zone} — fresh pattern with clear learnability "
                f"(exploration drive {int(cog['exploration_drive']*100)}%)."
            )
        else:
            body = (
                f"Locked right into the zone{mech_ctx} in {zone} (HR {hr} bpm, jitter {cog['reaction_jitter_ms']} ms). "
                f"Challenge and mastery are humming in sync."
            )

        return (
            f"[t={t:.1f}s | {EMOTION_LABELS[dom]} ({dom_val:.2f}) + {EMOTION_LABELS[sec]}] "
            f"{body}{flash_ctx}"
        )

    def analyze_experience(
        self,
        records: List[Dict[str, Any]],
        primary_persona: str = "balanced",
        max_beats: int = 12,
    ) -> Dict[str, Any]:
        persona_cfg = PERSONAS.get(primary_persona, PERSONAS["balanced"])
        sim_res = self.sim.simulate(records, persona_cfg)
        timeline = sim_res["timeline"]

        # Index samples and events by time for O(N) alignment
        samples = sorted([r for r in records if r.get("kind") == "sample"], key=lambda x: x["t"])
        events = sorted([r for r in records if r.get("kind") == "event"], key=lambda x: x["t"])
        ev_idx = 0
        s_idx = 0

        soma = SomaState()
        affect_timeline: List[Dict[str, Any]] = []

        for pt in timeline:
            t = float(pt["t"])
            while s_idx + 1 < len(samples) and float(samples[s_idx + 1]["t"]) <= t:
                s_idx += 1
            active_sample = samples[s_idx] if samples else None

            step_events: List[Dict[str, Any]] = []
            while ev_idx < len(events) and float(events[ev_idx]["t"]) <= t + 1e-6:
                step_events.append(events[ev_idx])
                ev_idx += 1

            affect_timeline.append(self._step_soma(soma, pt, step_events, active_sample))

        # Select salient chronological beats (regime changes, flashes, extremes, opening, closing)
        beats = self._extract_felt_beats(affect_timeline, max_beats=max_beats)

        # Emotional palette richness & averages
        n = max(1, len(affect_timeline))
        emotion_peaks = {
            k: round(max(p["emotions"][k] for p in affect_timeline), 3) for k in EMOTION_KEYS
        }
        emotion_means = {
            k: round(sum(p["emotions"][k] for p in affect_timeline) / n, 3) for k in EMOTION_KEYS
        }
        rich_positive_emotions = [
            k for k in EMOTION_KEYS if k in POSITIVE_DRAMATIC_EMOTIONS and emotion_peaks[k] >= 0.35
        ]

        peak_quit_pt = max(affect_timeline, key=lambda p: p["cognitive_modulators"]["impatience_quit_urge"])
        peak_quit = peak_quit_pt["cognitive_modulators"]["impatience_quit_urge"]
        peak_hr_pt = max(affect_timeline, key=lambda p: p["somatic"]["hr_bpm"])
        min_hrv_pt = min(affect_timeline, key=lambda p: p["somatic"]["hrv_ms"])

        # Circuit #8 Session Sensory Craft Summary
        mean_fluency = round(sum(p["sensory"]["kinesthetic_fluency"] for p in affect_timeline) / n, 3)
        peak_juice = round(max(p["sensory"]["impact_juice"] for p in affect_timeline), 3)
        mean_vis_clarity = round(sum(p["sensory"]["visual_clarity"] for p in affect_timeline) / n, 3)
        peak_vfx_clutter = round(max(p["sensory"]["vfx_clutter"] for p in affect_timeline), 3)
        peak_crowding = round(max(p["sensory"]["visual_crowding"] for p in affect_timeline), 3)
        mean_music_res = round(sum(p["sensory"]["music_resonance"] for p in affect_timeline) / n, 3)
        mean_sen_mult = round(sum(p["sensory"]["sensory_pleasure_multiplier"] for p in affect_timeline) / n, 3)
        rem_fun = sim_res["scores"]["remembered_fun_peak_end"]
        sensory_adjusted_fun = round(_clamp(rem_fun * mean_sen_mult, 0.0, 100.0), 1)

        if not soma.sensory_seen:
            sensory_verdict = "NOT_INSTRUMENTED"
            sensory_recs = [
                "No sensory craft fields (hitstop_ms, audio_punch, vfx_intensity, fps, visual_clarity, vfx_clutter) were logged. Add optional Circuit #8 fields to feel kinesthetic juice and visual readability."
            ]
        else:
            if emotion_means["sensory_friction"] >= 0.32 or emotion_peaks["sensory_friction"] >= 0.62:
                sensory_verdict = "SENSORY_FRICTION"
            elif emotion_peaks["visceral_crunch"] >= 0.48 and mean_fluency >= 0.72 and peak_crowding < 0.38:
                sensory_verdict = "AAA_JUICE"
            elif emotion_means["aesthetic_immersion"] >= 0.45 and mean_fluency >= 0.72 and peak_crowding < 0.35:
                sensory_verdict = "CLEAN_CRAFT"
            else:
                sensory_verdict = "FLAT_DRY"

            sensory_recs = []
            if peak_crowding >= 0.38 or peak_vfx_clutter >= 0.62:
                sensory_recs.append(
                    "Reduce overlapping VFX/particle clutter and boost figure-ground luminance contrast around the player silhouette (Pelli visual crowding threshold exceeded)."
                )
            if mean_fluency < 0.68:
                sensory_recs.append(
                    "Tighten frame pacing and input-to-photon latency (<45 ms, stable 60+ fps, low frame jitter) to remove motor sluggishness."
                )
            if soma.max_av_sync_ms > 95.0:
                sensory_recs.append(
                    "Align impact SFX transients within +/-60 ms of visual hit frames to stay inside the Stein-Stanford Temporal Binding Window."
                )
            if soma.event_sensory_seen and emotion_peaks["visceral_crunch"] < 0.30:
                sensory_recs.append(
                    "Combat/action impacts feel dry — pair crisp transient SFX (audio_punch >= 0.7) with brief hitstop (35-65 ms), micro camera impulse (0.25-0.45), and clean hit-flash VFX."
                )
            if soma.sample_sensory_seen and mean_music_res < 0.52:
                sensory_recs.append(
                    "Link music stem energy to live gameplay arousal so high-threat peaks swell and safe valleys exhale musically."
                )
            if soma.peak_shake_nausea >= 0.30:
                sensory_recs.append(
                    "Cap camera impulse below 0.75 and hitstop below 120 ms — excessive shake/freeze triggers sensory nausea."
                )
            if not sensory_recs:
                sensory_recs.append(
                    "Sensory craft is cohesive: responsive kinesthetic fluency, well-bound A/V impact juice, and clean figure-ground readability."
                )

        sensory_summary = {
            "sensory_telemetry_present": soma.sensory_seen,
            "sensory_verdict": sensory_verdict,
            "sensory_adjusted_fun": sensory_adjusted_fun,
            "mean_kinesthetic_fluency": mean_fluency,
            "peak_impact_juice": peak_juice,
            "mean_visual_clarity": mean_vis_clarity,
            "peak_vfx_clutter": peak_vfx_clutter,
            "peak_visual_crowding": peak_crowding,
            "mean_music_resonance": mean_music_res,
            "max_av_sync_ms": round(soma.max_av_sync_ms, 1),
            "mean_sensory_multiplier": mean_sen_mult,
            "sensory_recommendations": sensory_recs,
        }

        somatic_scars = sorted(
            [
                {"target": f"mechanic:{k}", "marker": round(v, 3)}
                for k, v in soma.mech_markers.items()
                if v <= -0.25
            ]
            + [
                {"target": f"zone:{k}", "marker": round(v, 3)}
                for k, v in soma.zone_markers.items()
                if v <= -0.25
            ],
            key=lambda x: x["marker"],
        )
        somatic_anchors = sorted(
            [
                {"target": f"mechanic:{k}", "marker": round(v, 3)}
                for k, v in soma.mech_markers.items()
                if v >= 0.30
            ]
            + [
                {"target": f"zone:{k}", "marker": round(v, 3)}
                for k, v in soma.zone_markers.items()
                if v >= 0.30
            ],
            key=lambda x: x["marker"],
            reverse=True,
        )

        dom_overall = max(emotion_means.items(), key=lambda kv: kv[1])[0]
        first_person_review = self._compose_first_person_review(
            persona_cfg.name,
            rem_fun,
            dom_overall,
            emotion_peaks,
            rich_positive_emotions,
            peak_quit,
            peak_quit_pt["t"],
            somatic_scars,
            somatic_anchors,
            peak_hr_pt["somatic"]["hr_bpm"],
            sensory_summary,
        )

        return {
            "persona": persona_cfg.name,
            "remembered_fun_peak_end": rem_fun,
            "emotional_summary": {
                "dominant_emotion_overall": dom_overall,
                "dominant_emotion_label": EMOTION_LABELS[dom_overall],
                "emotional_palette_count": len(rich_positive_emotions),
                "emotional_palette": sorted(rich_positive_emotions),
                "emotion_peaks": emotion_peaks,
                "emotion_means": emotion_means,
                "peak_hr_bpm": peak_hr_pt["somatic"]["hr_bpm"],
                "min_hrv_ms": min_hrv_pt["somatic"]["hrv_ms"],
                "peak_quit_urge": peak_quit,
                "would_rage_quit": peak_quit >= 0.70,
                "quit_risk_timestamp": peak_quit_pt["t"] if peak_quit >= 0.35 else None,
            },
            "sensory_summary": sensory_summary,
            "somatic_memory": {
                "scars": somatic_scars[:6],
                "anchors": somatic_anchors[:6],
                "zone_markers": {k: round(v, 3) for k, v in soma.zone_markers.items()},
                "mechanic_markers": {k: round(v, 3) for k, v in soma.mech_markers.items()},
            },
            "first_person_review": first_person_review,
            "felt_beats": beats,
            "affect_timeline": affect_timeline,
        }

    def _extract_felt_beats(
        self, affect_timeline: List[Dict[str, Any]], max_beats: int = 12
    ) -> List[Dict[str, Any]]:
        if not affect_timeline:
            return []
        candidates: List[Tuple[float, int]] = []
        last_dom = ""
        for i, pt in enumerate(affect_timeline):
            score = 0.0
            if i == 0 or i == len(affect_timeline) - 1:
                score += 1.4
            if pt["dominant_emotion"] != last_dom:
                score += 0.75 + pt["dominant_intensity"] * 0.6
                last_dom = pt["dominant_emotion"]
            if pt["somatic"].get("somatic_flash"):
                score += 1.5
            if pt.get("active_mechanic"):
                score += 0.45 + abs(pt["somatic"]["gut_drop"]) * 0.8
            if pt["cognitive_modulators"]["impatience_quit_urge"] >= 0.65:
                score += 0.9
            if pt["emotions"]["triumph_catharsis"] >= 0.50 or pt["emotions"]["clutch_electric"] >= 0.50:
                score += 0.85
            if pt["emotions"]["unfair_betrayal"] >= 0.55:
                score += 1.0
            if pt["emotions"]["visceral_crunch"] >= 0.50:
                score += 0.85
            if pt["emotions"]["sensory_friction"] >= 0.55:
                score += 1.0
            if score > 0.35:
                candidates.append((score, i))

        candidates.sort(key=lambda x: x[0], reverse=True)
        picked_indices: List[int] = []
        min_gap_s = max(2.5, (affect_timeline[-1]["t"] - affect_timeline[0]["t"]) / max(4, max_beats * 1.4))
        for _, idx in candidates:
            t_cand = affect_timeline[idx]["t"]
            if all(abs(t_cand - affect_timeline[j]["t"]) >= min_gap_s for j in picked_indices):
                picked_indices.append(idx)
                if len(picked_indices) >= max_beats:
                    break

        picked_indices.sort()
        return [
            {
                "t": affect_timeline[idx]["t"],
                "zone": affect_timeline[idx]["zone"],
                "dominant_emotion": affect_timeline[idx]["dominant_emotion"],
                "dominant_label": EMOTION_LABELS[affect_timeline[idx]["dominant_emotion"]],
                "dominant_intensity": affect_timeline[idx]["dominant_intensity"],
                "pad": affect_timeline[idx]["pad"],
                "hr_bpm": affect_timeline[idx]["somatic"]["hr_bpm"],
                "hrv_ms": affect_timeline[idx]["somatic"]["hrv_ms"],
                "gut_drop": affect_timeline[idx]["somatic"]["gut_drop"],
                "quit_urge": affect_timeline[idx]["cognitive_modulators"]["impatience_quit_urge"],
                "somatic_flash": affect_timeline[idx]["somatic"]["somatic_flash"],
                "felt_monologue": self.synthesize_first_person_beat(affect_timeline[idx]),
            }
            for idx in picked_indices
        ]

    def _compose_first_person_review(
        self,
        persona: str,
        rem_fun: float,
        dom_overall: str,
        peaks: Dict[str, float],
        palette: List[str],
        peak_quit: float,
        quit_t: float,
        scars: List[Dict[str, Any]],
        anchors: List[Dict[str, Any]],
        peak_hr: float,
        sensory_summary: Dict[str, Any],
    ) -> str:
        parts = [
            f"Playing as '{persona}' (Remembered Fun {rem_fun:.1f}/100, peak pulse {peak_hr:.0f} bpm), "
            f"the session left me mostly feeling {EMOTION_LABELS[dom_overall]} across {len(palette)} positive/dramatic emotional registers."
        ]
        if peak_quit >= 0.70:
            parts.append(
                f"I genuinely wanted to quit around t={quit_t:.1f}s (quit urge peaked at {int(peak_quit*100)}%)."
            )
        if scars:
            scar_names = ", ".join(f"{s['target']} ({s['marker']:+.2f})" for s in scars[:2])
            parts.append(f"My body still carries negative somatic scars from: {scar_names}.")
        if peaks["hollow_deja_vu"] >= 0.45:
            parts.append(
                "Mid-session my brain went numb with deja vu — reskinned patterns stopped feeling new."
            )
        if peaks["burnout_exhaustion"] >= 0.50:
            parts.append(
                "Sustained tension without breathing valleys drained my vagal recovery and made my hands jittery."
            )
        if peaks["clutch_electric"] >= 0.40 or peaks["triumph_catharsis"] >= 0.45:
            parts.append(
                "The highlight was the electric clutch tension breaking into earned triumph — my gut wants more of that arc."
            )
        if sensory_summary.get("sensory_telemetry_present"):
            if peaks["sensory_friction"] >= 0.50:
                parts.append(
                    "Sensory friction (input lag, stutter, A/V desync, or visual VFX soup) actively disrupted my control and readability."
                )
            elif peaks["visceral_crunch"] >= 0.48:
                parts.append(
                    "Impacts felt genuinely juicy — synchronized hitstop, punchy transient audio, and clean hit VFX gave actions real physical weight."
                )
            elif sensory_summary.get("sensory_verdict") == "FLAT_DRY":
                parts.append(
                    "Mechanically functional, yet presentation felt flat and dry — impacts lacked multisensory crunch and juice."
                )
            if peaks["aesthetic_immersion"] >= 0.50 and peaks["sensory_friction"] < 0.45:
                parts.append(
                    "Clean figure-ground clarity, smooth motion, and adaptive music energy pulled me deeper into the world."
                )
        if anchors:
            anc_names = ", ".join(f"{a['target']} ({a['marker']:+.2f})" for a in anchors[:2])
            parts.append(f"Strongest positive emotional anchors: {anc_names}.")
        return " ".join(parts)


class EmbodiedPlayerSession:
    """
    Live stateful interoceptive body for an external AI agent playing a game
    step-by-step (via MCP `embody_session_start` / `embody_step` or HTTP API).
    """

    def __init__(self, session_id: str, persona: str = "balanced", dt: float = 0.2) -> None:
        self.session_id = session_id
        self.persona = persona if persona in PERSONAS else "balanced"
        self.dt = dt
        self.records: List[Dict[str, Any]] = []
        self.soma_engine = SomaEngine(dt=dt)

    def step(self, record: Dict[str, Any]) -> Dict[str, Any]:
        self.records.append(dict(record))
        # Ensure we always have at least one sample for simulation stability
        recs = self.records
        if not any(r.get("kind") == "sample" for r in recs):
            recs = [
                {
                    "kind": "sample",
                    "t": float(record.get("t", 0.0)),
                    "zone": str(record.get("zone", "sector_1")),
                    "tempo": 0.35,
                    "threat": 0.20,
                    "input_rate": 0.40,
                },
                *recs,
            ]
        exp = self.soma_engine.analyze_experience(recs, primary_persona=self.persona, max_beats=6)
        latest = exp["affect_timeline"][-1]
        return {
            "session_id": self.session_id,
            "persona": self.persona,
            "records_so_far": len(self.records),
            "current_felt_state": latest,
            "felt_monologue": self.soma_engine.synthesize_first_person_beat(latest),
            "sensory_summary": exp["sensory_summary"],
            "somatic_memory": exp["somatic_memory"],
            "remembered_fun_so_far": exp["remembered_fun_peak_end"],
        }
