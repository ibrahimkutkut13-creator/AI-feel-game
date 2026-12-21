"""
FunSim Core Engine v2.0 (Neuro-Dynamical Architecture)
Integrates 5 computational neuroscience circuits into a transparent, causal simulator:
1. Drosophila Mushroom Body (FlyBloom: 128 Kenyon Cells + WTA + MBON-a'3 depression)
   paired with Online 2nd-Order Markov for hybrid structural + sequential novelty.
2. Basal Ganglia Opponent Channels: Go (D1) vs. No-Go (D2) separating Apathy from Clutch Tension.
3. Locus Coeruleus (LC-NE) Tonic vs. Phasic Arousal decomposition + Dual-Sigmoid Wundt Curve.
4. Weber-Fechner Sensory Contrast Adaptation (hedonic/speed treadmill modeling).
5. Hippocampal Salience Tagging for Remembered Utility & Top Memorable Moments extraction.
+ Exact Counterfactual Event Ablation, Multi-Persona Sweep, Anti-Goodhart Auditor, & What-If.
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass
from typing import Dict, List, Tuple, Optional, Any
from collections import defaultdict, deque


@dataclass
class PersonaConfig:
    name: str
    c1: float = 0.28          # Wundt approach midpoint
    k1: float = 8.5           # Wundt approach steepness
    c2: float = 0.88          # Wundt aversion midpoint
    k2: float = 14.0          # Wundt aversion steepness
    rho: float = 1.45         # Aversion weight
    frust_mult: float = 1.0   # Sensitivity to negative mastery
    hab_mult: float = 1.0     # Speed of habituation/boredom
    fatigue_thresh: float = 0.78
    rest_thresh: float = 0.42


PERSONAS: Dict[str, PersonaConfig] = {
    "novice":   PersonaConfig("novice",   c1=0.20, c2=0.72, frust_mult=1.35, hab_mult=0.65, fatigue_thresh=0.68, rest_thresh=0.44),
    "balanced": PersonaConfig("balanced", c1=0.28, c2=0.88, frust_mult=1.00, hab_mult=1.00, fatigue_thresh=0.78, rest_thresh=0.42),
    "hardcore": PersonaConfig("hardcore", c1=0.42, c2=0.98, frust_mult=0.65, hab_mult=1.55, fatigue_thresh=0.86, rest_thresh=0.40),
    "explorer": PersonaConfig("explorer", c1=0.25, c2=0.84, frust_mult=0.90, hab_mult=1.70, fatigue_thresh=0.76, rest_thresh=0.42),
}


@dataclass
class EngineWeights:
    w_flow: float = 0.58
    w_nov: float = 0.28
    w_phasic: float = 0.16
    w_clutch: float = 0.30
    w_relief: float = 0.24
    w_frust: float = 0.72
    w_overload: float = 1.05
    w_dead: float = 0.65
    fun_bias: float = 47.0
    fun_scale: float = 62.0


DEFAULT_WEIGHTS = EngineWeights()


class _Mulberry32:
    """Exact 32-bit Mulberry32 PRNG matching TypeScript SeededRNG for cross-language parity."""

    def __init__(self, seed: int) -> None:
        self.state = seed & 0xFFFFFFFF

    def next(self) -> float:
        self.state = (self.state + 0x6D2B79F5) & 0xFFFFFFFF
        t = ((self.state ^ (self.state >> 15)) * (self.state | 1)) & 0xFFFFFFFF
        m = (((t ^ (t >> 7)) & 0xFFFFFFFF) * ((61 | t) & 0xFFFFFFFF)) & 0xFFFFFFFF
        t = (((t + m) & 0xFFFFFFFF) ^ t) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296.0

    def sample_indices(self, n: int, k: int) -> List[int]:
        pool = list(range(n))
        out: List[int] = []
        for _ in range(k):
            idx = int(self.next() * len(pool))
            out.append(pool.pop(idx))
        return out

    def choice(self, seq: List[float]) -> float:
        return seq[int(self.next() * len(seq))]

    def uniform(self, lo: float, hi: float) -> float:
        return lo + self.next() * (hi - lo)


class FlyBloomNovelty:
    """
    Bio-inspired Drosophila Mushroom Body circuit (Dasgupta et al., 2018, PNAS).
    Projects continuous gameplay feel vectors into sparse Kenyon Cells (WTA)
    and tracks synaptic depression (MBON-a'3) with slow dishabituation recovery.
    Catches reskinned/cloned mechanics even when event names are completely different.
    """

    def __init__(
        self,
        n_features: int = 6,
        n_kc: int = 128,
        fan_in: int = 3,
        k_active: int = 8,
        depress_factor: float = 0.60,
        recovery_rate: float = 0.012,
        seed: int = 42,
    ):
        self.n_kc = n_kc
        self.k_active = k_active
        self.depress_factor = depress_factor
        self.recovery_rate = recovery_rate
        self.weights: List[float] = [1.0] * n_kc

        # Deterministic sparse random projection (PN -> KC), identical to TypeScript port
        rng = _Mulberry32(seed)
        self.connections: List[Tuple[List[Tuple[int, float]], float]] = []
        for _ in range(n_kc):
            idxs = rng.sample_indices(n_features + 1, fan_in)
            pairs = [(idx, rng.choice([-1.0, 1.0])) for idx in idxs]
            bias = rng.uniform(-0.06, 0.06)
            self.connections.append((pairs, bias))

    def recover(self, dt: float) -> None:
        """Slow biological dishabituation: old patterns feel fresh again after a long break."""
        step = self.recovery_rate * dt
        for i in range(self.n_kc):
            if self.weights[i] < 1.0:
                self.weights[i] = min(1.0, self.weights[i] + step * (1.0 - self.weights[i]))

    def observe(self, features: List[float]) -> float:
        """
        features: [tempo, threat, intensity, difficulty, outcome_01, input_rate] in [0..1].
        Returns structural_novelty in [0..1] (1.0 = completely novel feel, ~0.0 = exact/fuzzy clone).
        """
        centered = [f - 0.5 for f in features]
        centered.append((sum(features) / len(features)) - 0.5)

        activations = []
        for kc_idx, (pairs, bias) in enumerate(self.connections):
            val = bias
            for f_idx, sign in pairs:
                val += sign * centered[f_idx]
            activations.append((val, kc_idx))

        # Winner-Take-All (APL global inhibition keeps top ~6% active)
        activations.sort(key=lambda x: x[0], reverse=True)
        active_kcs = [kc_idx for _, kc_idx in activations[: self.k_active]]

        novelty = sum(self.weights[i] for i in active_kcs) / self.k_active

        # Synaptic depression on active Kenyon Cells (MBON-a'3 familiarity encoding)
        for i in active_kcs:
            self.weights[i] *= self.depress_factor

        return max(0.0, min(1.0, novelty))


class OnlineMarkovNovelty:
    """Computes Sequential Bayesian Surprisal & Compression Progress in O(1)."""

    def __init__(self, forget_rate: float = 0.008, alpha_smooth: float = 0.25):
        self.counts: Dict[Tuple[str, ...], Dict[str, float]] = defaultdict(lambda: defaultdict(float))
        self.vocab: set[str] = set()
        self.history: deque[str] = deque(maxlen=2)
        self.forget_rate = forget_rate
        self.alpha = alpha_smooth

    def decay(self, dt: float) -> None:
        factor = math.exp(-self.forget_rate * dt)
        for ctx in list(self.counts.keys()):
            for tok in list(self.counts[ctx].keys()):
                self.counts[ctx][tok] *= factor
                if self.counts[ctx][tok] < 1e-4:
                    del self.counts[ctx][tok]

    def observe(self, token: str) -> Tuple[float, float]:
        self.vocab.add(token)
        ctx = tuple(self.history) if len(self.history) > 0 else ("__START__",)
        v_size = max(4, len(self.vocab))

        def surprisal() -> float:
            total = sum(self.counts[ctx].values())
            p = (self.counts[ctx][token] + self.alpha) / (total + v_size * self.alpha)
            return -math.log2(max(p, 1e-6))

        i_pre = surprisal()
        self.counts[ctx][token] += 1.0
        i_post = surprisal()
        self.history.append(token)

        i_max = math.log2(v_size + 4.0)
        norm_surprisal = min(1.0, i_pre / max(i_max, 1.0))
        comp_gain = min(1.0, max(0.0, i_pre - i_post) / 1.5)
        return norm_surprisal, comp_gain


@dataclass
class SimState:
    A: float = 0.25          # Instantaneous Arousal [0, 1]
    A_tonic: float = 0.25    # Locus Coeruleus slow baseline arousal [0, 1]
    I_adapt: float = 0.35    # Weber-Fechner sensory adaptation baseline
    G: float = 0.10          # Basal Ganglia Go (D1 Approach/Competence) [0, 1]
    V: float = 0.05          # Basal Ganglia No-Go (D2 Avoidance/Frustration) [0, 1]
    N: float = 0.55          # Compressible + Structural Novelty [0, 1]
    E: float = 0.0           # Cognitive Fatigue [0, 1]
    S: float = 0.0           # Fair Struggle Buffer [0, 1]
    C: float = 0.0           # Smoothed Incompressible Chaos [0, 1]
    R_hat: float = 0.0       # Adaptive Expected Outcome EMA [-1, 1]


def sigmoid(x: float) -> float:
    x = max(-30.0, min(30.0, x))
    return 1.0 / (1.0 + math.exp(-x))


def wundt_curve(x: float, p: PersonaConfig) -> float:
    approach = sigmoid(p.k1 * (x - p.c1))
    aversion = sigmoid(p.k2 * (x - p.c2))
    return approach - p.rho * aversion


class FunSimulator:
    def __init__(self, dt: float = 0.2, weights: Optional[EngineWeights] = None):
        self.dt = dt
        self.w = weights or EngineWeights()

    def audit_telemetry_integrity(self, records: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Anti-Goodhart Sanity Auditor: detects synthetic pulse farming, decoupled rewards, and gaps."""
        warnings: List[str] = []
        confidence = 1.0
        samples = sorted([r for r in records if r.get("kind") == "sample"], key=lambda x: x["t"])
        events = sorted([r for r in records if r.get("kind") == "event"], key=lambda x: x["t"])

        if len(samples) < 5:
            warnings.append("SAMPLE_STARVATION: Fewer than 5 continuous samples; arousal estimation is rough.")
            confidence -= 0.35
        else:
            gaps = [samples[i]["t"] - samples[i - 1]["t"] for i in range(1, len(samples))]
            max_gap = max(gaps)
            if max_gap > 2.5:
                warnings.append(f"SAMPLE_GAP: Max gap between samples is {max_gap:.1f}s (>2.5s).")
                confidence -= 0.15

        close_calls = [e["t"] for e in events if e.get("type") == "close_call"]
        if len(close_calls) >= 8:
            intervals = [close_calls[i] - close_calls[i - 1] for i in range(1, len(close_calls))]
            mean_iv = sum(intervals) / len(intervals)
            if mean_iv > 0:
                std_iv = math.sqrt(sum((x - mean_iv) ** 2 for x in intervals) / len(intervals))
                cv = std_iv / mean_iv
                if cv < 0.08:
                    warnings.append(
                        f"SYNTHETIC_PULSE_FARMING: close_call intervals are suspiciously metronomic (CV={cv:.3f})."
                    )
                    confidence -= 0.30

        if samples and events:
            wins = [e for e in events if float(e.get("outcome", 0)) > 0.4]
            zero_input_wins = 0
            for w_ev in wins:
                nearest = min(samples, key=lambda s: abs(s["t"] - w_ev["t"]))
                if float(nearest.get("input_rate", 0.5)) < 0.03:
                    zero_input_wins += 1
            if len(wins) >= 5 and (zero_input_wins / len(wins)) > 0.6:
                warnings.append("ACTION_OUTCOME_DECOUPLING: Majority of positive outcomes occur with ~0 player input.")
                confidence -= 0.25

        confidence = max(0.1, round(confidence, 2))
        status = "VALID" if not warnings else ("SUSPECT" if confidence < 0.7 else "VALID_WITH_WARNINGS")
        return {"status": status, "confidence": confidence, "warnings": warnings}

    def simulate(
        self,
        records: List[Dict[str, Any]],
        persona: PersonaConfig,
        exclude_pair: Optional[Tuple[str, str]] = None,
        initial_state: Optional[SimState] = None,
        t_start: Optional[float] = None,
        t_end: Optional[float] = None,
    ) -> Dict[str, Any]:
        if not records:
            raise ValueError("Telemetry records cannot be empty.")

        records_sorted = sorted(records, key=lambda r: r["t"])
        start_time = records_sorted[0]["t"] if t_start is None else t_start
        end_time = records_sorted[-1]["t"] if t_end is None else t_end

        st = SimState(**vars(initial_state)) if initial_state else SimState()
        markov = OnlineMarkovNovelty()
        fly_bloom = FlyBloomNovelty()

        n_steps = max(1, int(math.ceil((end_time - start_time) / self.dt)) + 1)
        idx = 0
        while idx < len(records_sorted) and records_sorted[idx]["t"] < start_time:
            idx += 1

        last_sample = {"tempo": 0.2, "threat": 0.1, "input_rate": 0.2, "zone": "unknown"}
        a_window: deque[float] = deque(maxlen=int(15.0 / self.dt))
        a_peak_window: deque[float] = deque(maxlen=int(10.0 / self.dt))
        timeline: List[Dict[str, Any]] = []
        unfair_streak = 0.0
        catharsis_pulse = 0.0
        recent_agencies: deque[float] = deque(maxlen=4)

        for step in range(n_steps):
            t = start_time + step * self.dt
            step_events = []

            while idx < len(records_sorted) and records_sorted[idx]["t"] <= t + 1e-9:
                rec = records_sorted[idx]
                idx += 1
                if rec.get("kind") == "sample":
                    last_sample = rec
                elif rec.get("kind") == "event":
                    pair = (rec.get("type", ""), rec.get("mechanic", ""))
                    if exclude_pair is not None and pair == exclude_pair:
                        continue
                    step_events.append(rec)

            tempo = float(last_sample.get("tempo", 0.2))
            threat = float(last_sample.get("threat", 0.1))
            in_rate = float(last_sample.get("input_rate", 0.2))

            # 1) Weber-Fechner Sensory Contrast Adaptation + LC-NE Arousal ODE
            # Calibrated headroom: Apathy (~0.14) < Sawtooth/Clutch (~1.05-1.15) < Burnout Gauntlet (~1.50+)
            raw_drive = 0.60 * tempo + 0.80 * threat + 0.22 * in_rate
            contrast_boost = max(0.0, raw_drive - st.I_adapt)
            eff_drive = 0.80 * raw_drive + 0.48 * contrast_boost
            st.I_adapt += ((raw_drive - st.I_adapt) / 18.0) * self.dt

            i_drive = (max(0.0, eff_drive) ** 1.32)
            for ev in step_events:
                i_drive += 0.82 * float(ev.get("intensity", 0.5))

            prev_A = st.A
            dA = (1.85 * i_drive * (1.0 - st.A) - 0.64 * st.A) * self.dt
            st.A = max(0.0, min(1.0, st.A + dA))
            a_rate = (st.A - prev_A) / self.dt

            # Locus Coeruleus Tonic vs. Phasic decomposition
            st.A_tonic += ((st.A - st.A_tonic) / 10.0) * self.dt
            a_phasic = max(0.0, st.A - st.A_tonic)

            a_window.append(st.A)
            a_peak_window.append(st.A)

            # 2) Basal Ganglia Go (D1) / No-Go (D2) + Hybrid FlyBloom & Markov Novelty
            markov.decay(self.dt)
            fly_bloom.recover(self.dt)
            chaos_pulse = 0.0
            low_surprisal_hits = 0
            r_signal = 0.0
            step_rpe_mag = 0.0
            prev_N = st.N

            for ev in step_events:
                r = float(ev.get("outcome", 0.0))
                inten = float(ev.get("intensity", 0.5))
                diff = float(ev.get("difficulty", st.A))
                agency = float(ev.get("agency_coherence", 0.85))
                if r < 0:
                    recent_agencies.append(agency)
                r_signal += r

                if r > 0:
                    stakes = 0.25 + 0.75 * max(st.A, diff)
                    breakthrough = 1.0 + 1.25 * st.S
                    pos_rpe = max(0.0, r * stakes * breakthrough - 0.35 * max(0.0, st.R_hat))
                    st.G = min(1.0, st.G + 0.62 * pos_rpe * (1.0 - st.G))
                    step_rpe_mag += pos_rpe
                    if r >= 0.45 and st.S > 0.15:
                        # Breakthrough victory converts accumulated Fair Struggle S into cathartic relief & stress flush
                        catharsis_pulse = min(1.0, catharsis_pulse + 0.85 * st.S)
                        st.E *= 0.55
                        st.S = 0.0
                        st.V *= 0.42
                    else:
                        st.V *= 0.88  # Normal win gently eases avoidance while preserving clutch stakes
                    unfair_streak = max(0.0, unfair_streak - 0.6)
                elif r < 0:
                    unfair_mult = 0.78 + 1.45 * (1.0 - agency)
                    neg_rpe = abs(r) * unfair_mult + 0.25 * max(0.0, st.R_hat)
                    st.V = min(1.0, st.V + 0.62 * neg_rpe * (1.0 - st.V))
                    step_rpe_mag += neg_rpe
                    if agency >= 0.65:
                        # Fair failure builds Struggle Buffer and preserves most Go confidence (enables Clutch Tension)
                        st.S = min(1.0, st.S + 0.34 * abs(r))
                        st.G *= 0.90
                    else:
                        # Unfair failure shatters agency/Go confidence
                        st.G *= 0.50
                        unfair_streak = min(3.0, unfair_streak + 1.15 * (1.0 - agency))

                # Hybrid Novelty: Drosophila FlyBloom (continuous feel) x Markov (sequence)
                feel_vec = [
                    max(0.0, min(1.0, tempo)),
                    max(0.0, min(1.0, threat)),
                    max(0.0, min(1.0, inten)),
                    max(0.0, min(1.0, diff)),
                    max(0.0, min(1.0, 0.5 * (r + 1.0))),
                    max(0.0, min(1.0, in_rate)),
                ]
                fly_nov = fly_bloom.observe(feel_vec)

                ibin = int(min(2, inten * 3))
                token = f"{ev.get('type')}:{ev.get('mechanic')}:{ibin}"
                seq_surp, comp_gain = markov.observe(token)

                # Reskinning changes token name (high seq_surp), but FlyBloom catches identical feel (low fly_nov)
                effective_surp = fly_nov * (0.45 + 0.55 * seq_surp)

                cur_M = st.G - st.V
                learn_gate = sigmoid(6.0 * (cur_M + 0.28))

                if effective_surp < 0.26:
                    low_surprisal_hits += 1
                else:
                    novelty_push = learn_gate * (0.62 * effective_surp + 0.38 * comp_gain)
                    st.N = min(1.0, st.N + 0.58 * novelty_push * (1.0 - st.N))
                    chaos_pulse += effective_surp * (1.0 - learn_gate)

            # Biological asymmetric decay: Go (D1) decays ~2.5x faster than No-Go (D2)
            st.G = max(0.0, st.G - 0.15 * st.G * self.dt)
            st.V = max(0.0, st.V - 0.06 * st.V * self.dt)
            st.S = max(0.0, st.S - 0.025 * st.S * self.dt)
            catharsis_pulse = max(0.0, catharsis_pulse - 0.14 * catharsis_pulse * self.dt)
            st.C = max(0.0, min(1.0, st.C + 0.62 * chaos_pulse * (1.0 - st.C) - 0.20 * st.C * self.dt))
            st.R_hat += ((r_signal - st.R_hat) / 14.0) * self.dt

            M_net = st.G - st.V
            clutch_tension = min(st.G, st.V)

            # Arousal variance rewards dynamic breathing rhythm
            if len(a_window) > 5:
                mean_a = sum(a_window) / len(a_window)
                std_a = math.sqrt(sum((x - mean_a) ** 2 for x in a_window) / len(a_window))
            else:
                std_a = 0.0

            hab_rate = (0.048 + 0.11 * low_surprisal_hits) * persona.hab_mult
            st.N = max(0.0, min(1.0, st.N + (0.24 * std_a - hab_rate * st.N) * self.dt))
            n_jump = max(0.0, st.N - prev_N)

            # 3) Cognitive Fatigue ODE (accelerated by chronic LC Tonic Overload + Chaos)
            tonic_stress = max(0.0, st.A_tonic - persona.fatigue_thresh)
            dE_up = (
                0.34 * (max(0.0, st.A - persona.fatigue_thresh) ** 1.1)
                + 0.28 * tonic_stress
                + 0.32 * chaos_pulse
            )
            dE_down = 0.68 * max(0.0, persona.rest_thresh - st.A)
            st.E = max(0.0, min(1.0, st.E + (dE_up - dE_down) * self.dt))

            # 4) Dual-Sigmoid Wundt + LC Phasic + Clutch Tension -> Instantaneous Fun F(t)
            a_eff = st.A + 0.42 * st.E
            w_val = wundt_curve(a_eff, persona)
            a_peak_recent = max(a_peak_window) if a_peak_window else st.A
            agency_mem = sum(recent_agencies) / len(recent_agencies) if recent_agencies else 1.0

            h_flow = self.w.w_flow * max(0.0, w_val) * (0.35 + 0.65 * max(0.0, M_net))
            h_nov = self.w.w_nov * st.N * (0.35 + 0.65 * st.A)
            h_phasic = (
                self.w.w_phasic * min(1.0, a_phasic * 3.0)
                if (0.24 <= st.A_tonic <= persona.fatigue_thresh and M_net > -0.15)
                else 0.0
            )
            h_clutch = self.w.w_clutch * clutch_tension * max(0.0, w_val)
            h_relief = (
                (self.w.w_relief * max(0.0, -a_rate) if (a_peak_recent > 0.62 and M_net > 0.05) else 0.0)
                + self.w.w_relief * 1.35 * catharsis_pulse
            )

            # Fair agency buffers frustration penalty (good struggle feels tense, unfair failure feels toxic)
            fair_buffer = 0.62 if (agency_mem >= 0.70 and st.S > 0.08) else 1.0
            p_frust = (
                self.w.w_frust * persona.frust_mult * fair_buffer * (max(0.0, -M_net) ** 1.5) * (1.0 + 0.42 * unfair_streak)
                + self.w.w_overload * max(0.0, -w_val)
                + 0.45 * st.C
            )
            p_dead = self.w.w_dead * (max(0.0, persona.c1 - st.A) / max(0.20, persona.c1)) * (1.0 - st.N)

            fun_score = max(
                0.0,
                min(
                    100.0,
                    self.w.fun_bias
                    + self.w.fun_scale * (h_flow + h_nov + h_phasic + h_clutch + h_relief - p_frust - p_dead),
                ),
            )

            # 5) Hippocampal Memory Salience Tagging
            salience = 0.15 + 0.45 * min(1.0, a_phasic * 2.5) + 0.50 * min(1.0, step_rpe_mag) + 0.35 * min(1.0, n_jump * 3.0) + 0.30 * catharsis_pulse

            timeline.append({
                "t": round(t, 2),
                "zone": last_sample.get("zone", "unknown"),
                "A": round(st.A, 3),
                "A_tonic": round(st.A_tonic, 3),
                "A_phasic": round(a_phasic, 3),
                "I_adapt": round(st.I_adapt, 3),
                "G": round(st.G, 3),
                "V": round(st.V, 3),
                "M": round(M_net, 3),
                "clutch": round(clutch_tension, 3),
                "N": round(st.N, 3),
                "E": round(st.E, 3),
                "S": round(st.S, 3),
                "C": round(st.C, 3),
                "R_hat": round(st.R_hat, 3),
                "salience": round(salience, 3),
                "F": round(fun_score, 2),
                "agency_mem": round(agency_mem, 2),
                "a_rate": round(a_rate, 3),
            })

        return self._summarize_session(timeline, persona)

    def _classify_step(self, pt: Dict[str, Any], p: PersonaConfig) -> str:
        A, M, N, E, C = pt["A"], pt["M"], pt["N"], pt["E"], pt["C"]
        if C > 0.32 and M < -0.20:
            return "CHAOTIC_OVERLOAD"
        if E > 0.46 and A > p.fatigue_thresh:
            return "SENSORY_BURNOUT"
        if M < -0.30:
            return "UNFAIR_FRUSTRATION" if pt["agency_mem"] < 0.62 else "GOOD_STRUGGLE"
        if pt["clutch"] >= 0.32 and A >= 0.55 and E < 0.50:
            return "CLUTCH_TENSION"
        if A < min(0.24, p.c1) and N < 0.35:
            return "DEAD_BOREDOM"
        if N < 0.24 and A < 0.55 and M > 0.02:
            return "AUTOPILOT_GRIND"
        if pt["a_rate"] < -0.18 and M > 0.22 and pt["F"] > 70:
            return "BREAKTHROUGH_RELIEF"
        if 0.48 <= A <= p.c2 and M >= 0.18 and N >= 0.26:
            return "FLOW_PEAK"
        return "TRANSITION_ENGAGED"

    def _extract_memorable_moments(self, timeline: List[Dict[str, Any]], top_k: int = 3) -> List[Dict[str, Any]]:
        """Extracts top non-overlapping moments tagged by Hippocampal Salience."""
        ranked = sorted(timeline, key=lambda p: p["salience"], reverse=True)
        chosen: List[Dict[str, Any]] = []
        for pt in ranked:
            if all(abs(pt["t"] - c["t"]) >= 8.0 for c in chosen):
                chosen.append({
                    "t": pt["t"],
                    "zone": pt["zone"],
                    "fun_at_moment": pt["F"],
                    "salience": pt["salience"],
                    "valence": "POSITIVE_PEAK" if pt["F"] >= 60 else ("NEGATIVE_SCAR" if pt["F"] <= 40 else "TENSE_HOOK"),
                })
                if len(chosen) >= top_k:
                    break
        return sorted(chosen, key=lambda x: x["t"])

    def _summarize_session(self, timeline: List[Dict[str, Any]], persona: PersonaConfig) -> Dict[str, Any]:
        f_vals = [p["F"] for p in timeline]
        s_vals = [p["salience"] for p in timeline]
        n = len(f_vals)
        mean_f = sum(f_vals) / n
        salient_f = sum(f * s for f, s in zip(f_vals, s_vals)) / max(1e-6, sum(s_vals))
        sorted_f = sorted(f_vals)
        f_p95 = sorted_f[int(0.95 * (n - 1))]
        f_p05 = sorted_f[int(0.05 * (n - 1))]
        end_slice = f_vals[int(0.85 * n):] or f_vals
        f_end = sum(end_slice) / len(end_slice)
        dynamic_gradient = (
            sum(abs(f_vals[i] - f_vals[i - 1]) / self.dt for i in range(1, n)) / (n - 1) if n > 1 else 0.0
        )

        # Resolved Struggle Discount
        min_idx = f_vals.index(min(f_vals))
        post_window = f_vals[min_idx: min(n, min_idx + int(25.0 / self.dt))]
        resolved_discount = 0.55 if (post_window and max(post_window) > 78.0) else 1.0
        trough_penalty = 0.85 * resolved_discount * max(0.0, 50.0 - f_p05)

        remembered_fun = max(
            0.0,
            min(100.0, 0.25 * mean_f + 0.15 * salient_f + 0.30 * (f_p95 - trough_penalty) + 0.30 * f_end),
        )

        # L4D Pacing Cycle Auditor
        high_steps = sum(1 for p in timeline if p["A"] >= 0.60)
        rest_steps = sum(1 for p in timeline if 0.20 <= p["A"] <= 0.46)
        max_drought, cur_drought = 0.0, 0.0
        cycles_completed = 0
        in_peak = False
        for p in timeline:
            if p["A"] > 0.64:
                cur_drought += self.dt
                max_drought = max(max_drought, cur_drought)
                in_peak = True
            elif p["A"] < 0.45:
                if in_peak:
                    cycles_completed += 1
                    in_peak = False
                cur_drought = 0.0

        rhythm_verdict = "HEALTHY_SAWTOOTH"
        if max_drought > 35.0:
            rhythm_verdict = "RECOVERY_DROUGHT_BURNOUT_RISK"
        elif high_steps / n < 0.15:
            rhythm_verdict = "FLAT_UNDERSTIMULATED"
        elif cycles_completed == 0 and (n * self.dt) > 35.0:
            rhythm_verdict = "MISSING_TENSION_RELEASE_CYCLES"

        # Hysteresis Regime Segmentation (preserve acute pain spikes >= 1.4s so unfair traps aren't hidden)
        raw_labels = [self._classify_step(p, persona) for p in timeline]
        acute_pain = {"UNFAIR_FRUSTRATION", "CHAOTIC_OVERLOAD", "SENSORY_BURNOUT"}
        segments = []
        s_i = 0
        for i in range(1, n + 1):
            if i == n or raw_labels[i] != raw_labels[s_i]:
                dur = (i - s_i) * self.dt
                seg_pts = timeline[s_i:i]
                min_dur = 1.4 if raw_labels[s_i] in acute_pain else 2.4
                if dur >= min_dur or not segments:
                    segments.append({
                        "regime": raw_labels[s_i],
                        "window": [seg_pts[0]["t"], seg_pts[-1]["t"]],
                        "duration_sec": round(dur, 1),
                        "avg_fun": round(sum(x["F"] for x in seg_pts) / len(seg_pts), 1),
                        "zones": sorted(set(x["zone"] for x in seg_pts)),
                        "state_avg": {
                            "A": round(sum(x["A"] for x in seg_pts) / len(seg_pts), 2),
                            "M": round(sum(x["M"] for x in seg_pts) / len(seg_pts), 2),
                            "N": round(sum(x["N"] for x in seg_pts) / len(seg_pts), 2),
                            "E": round(sum(x["E"] for x in seg_pts) / len(seg_pts), 2),
                            "clutch": round(sum(x["clutch"] for x in seg_pts) / len(seg_pts), 2),
                        },
                    })
                else:
                    prev = segments[-1]
                    prev["window"][1] = seg_pts[-1]["t"]
                    prev["duration_sec"] = round(prev["window"][1] - prev["window"][0], 1)
                s_i = i

        return {
            "persona": persona.name,
            "scores": {
                "remembered_fun_peak_end": round(remembered_fun, 1),
                "mean_fun": round(mean_f, 1),
                "salience_weighted_fun": round(salient_f, 1),
                "peak_p95": round(f_p95, 1),
                "trough_p05": round(f_p05, 1),
                "end_window_fun": round(f_end, 1),
                "dynamic_gradient": round(dynamic_gradient, 2),
                "peak_clutch_tension": round(max(p["clutch"] for p in timeline), 2),
            },
            "pacing_audit": {
                "rhythm_verdict": rhythm_verdict,
                "completed_tension_release_cycles": cycles_completed,
                "max_recovery_drought_sec": round(max_drought, 1),
                "breathing_rest_ratio": round(rest_steps / n, 2),
                "high_action_ratio": round(high_steps / n, 2),
            },
            "memorable_moments": self._extract_memorable_moments(timeline),
            "segments": segments,
            "timeline": timeline,
        }

    def counterfactual_attribution(
        self,
        records: List[Dict[str, Any]],
        base_result: Dict[str, Any],
        window: Tuple[float, float],
        persona: PersonaConfig,
    ) -> List[Dict[str, Any]]:
        """Exact Counterfactual Ablation on [t1-6s, t2] using matched local baseline to eliminate drift."""
        t1, t2 = window
        t0 = max(records[0]["t"], t1 - 6.0)
        tl = base_result["timeline"]
        init_pt = min(tl, key=lambda p: abs(p["t"] - t0))
        init_state = SimState(
            A=init_pt["A"], A_tonic=init_pt["A_tonic"], I_adapt=init_pt["I_adapt"],
            G=init_pt["G"], V=init_pt["V"], N=init_pt["N"],
            E=init_pt["E"], S=init_pt["S"], C=init_pt["C"], R_hat=init_pt["R_hat"],
        )

        # Matched local baseline ensures zero Markov/FlyBloom cold-start drift
        local_base = self.simulate(records, persona, exclude_pair=None, initial_state=init_state, t_start=t0, t_end=t2)
        base_pts = [p for p in local_base["timeline"] if t1 <= p["t"] <= t2]
        if not base_pts:
            return []
        base_avg = sum(p["F"] for p in base_pts) / len(base_pts)

        candidates = sorted(set(
            (r["type"], r["mechanic"])
            for r in records
            if r.get("kind") == "event" and t0 <= r["t"] <= t2
        ))

        attributions = []
        for pair in candidates:
            cf = self.simulate(records, persona, exclude_pair=pair, initial_state=init_state, t_start=t0, t_end=t2)
            cf_pts = [p for p in cf["timeline"] if t1 <= p["t"] <= t2]
            cf_avg = sum(p["F"] for p in cf_pts) / max(1, len(cf_pts))
            impact = round(base_avg - cf_avg, 2)
            if abs(impact) >= 1.2:
                attributions.append({
                    "event_type": pair[0],
                    "mechanic": pair[1],
                    "causal_delta_fun": impact,
                })

        if init_state.E > 0.25:
            no_fat_state = SimState(**{**vars(init_state), "E": 0.0})
            cf_fat = self.simulate(records, persona, initial_state=no_fat_state, t_start=t0, t_end=t2)
            cf_pts = [p for p in cf_fat["timeline"] if t1 <= p["t"] <= t2]
            cf_avg = sum(p["F"] for p in cf_pts) / max(1, len(cf_pts))
            fat_impact = round(base_avg - cf_avg, 2)
            if fat_impact <= -2.0:
                attributions.append({
                    "event_type": "CARRYOVER_FATIGUE",
                    "mechanic": "missing_prior_recovery_valley",
                    "causal_delta_fun": fat_impact,
                })

        return sorted(attributions, key=lambda x: abs(x["causal_delta_fun"]), reverse=True)

    def _suggest_levers(self, seg: Dict[str, Any], causes: List[Dict[str, Any]]) -> List[str]:
        regime = seg["regime"]
        levers = []
        top_mech = causes[0]["mechanic"] if causes else "current_section"
        if regime == "UNFAIR_FRUSTRATION":
            levers.append(f"Increase telegraphing/sightline warning (>=300ms) or collision forgiveness on '{top_mech}'.")
            levers.append("Reduce momentum/progress penalty on first failure so player retains Go (D1) agency.")
        elif regime == "SENSORY_BURNOUT":
            levers.append(f"Insert a 4-6s low-threat recovery glide valley before t={seg['window'][0]}s to reset LC tonic arousal and fatigue E(t).")
        elif regime == "CHAOTIC_OVERLOAD":
            levers.append("Introduce mechanics sequentially (1 new pattern per cycle) before combining them under speed.")
        elif regime == "AUTOPILOT_GRIND":
            levers.append("Break structural repetition (FlyBloom flagged identical feel): vary tempo/difficulty profile or add an optional high-risk route.")
        elif regime == "DEAD_BOREDOM":
            levers.append("Compress empty transit space or add micro-decisions / skill-based speed boosts.")
        if any(c["event_type"] == "CARRYOVER_FATIGUE" for c in causes):
            levers.append("Prior section drained player stamina: add a breathing valley 10-15s earlier.")
        return levers or ["Review pacing balance and skill feedback in this window."]

    def analyze_session(self, records: List[Dict[str, Any]], primary_persona: str = "balanced") -> Dict[str, Any]:
        integrity = self.audit_telemetry_integrity(records)
        all_runs = {name: self.simulate(records, cfg) for name, cfg in PERSONAS.items()}
        main = all_runs[primary_persona]
        p_cfg = PERSONAS[primary_persona]

        pain_regimes = {"UNFAIR_FRUSTRATION", "SENSORY_BURNOUT", "CHAOTIC_OVERLOAD", "AUTOPILOT_GRIND", "DEAD_BOREDOM"}
        pain_segs = sorted(
            [s for s in main["segments"] if s["regime"] in pain_regimes or s["avg_fun"] < 48.0],
            key=lambda s: s["avg_fun"],
        )[:3]
        peak_segs = sorted(
            [s for s in main["segments"] if s["regime"] in {"FLOW_PEAK", "BREAKTHROUGH_RELIEF", "CLUTCH_TENSION"} or s["avg_fun"] >= 72.0],
            key=lambda s: s["avg_fun"],
            reverse=True,
        )[:3]

        where_not_fun = []
        for rank, seg in enumerate(pain_segs, 1):
            causes = self.counterfactual_attribution(records, main, tuple(seg["window"]), p_cfg)
            where_not_fun.append({
                "rank": rank,
                "window_sec": seg["window"],
                "zones": seg["zones"],
                "regime": seg["regime"],
                "avg_fun": seg["avg_fun"],
                "state_avg": seg["state_avg"],
                "counterfactual_root_causes": causes[:4],
                "lever_hypotheses": self._suggest_levers(seg, causes),
            })

        where_fun = []
        for rank, seg in enumerate(peak_segs, 1):
            causes = self.counterfactual_attribution(records, main, tuple(seg["window"]), p_cfg)
            where_fun.append({
                "rank": rank,
                "window_sec": seg["window"],
                "zones": seg["zones"],
                "regime": seg["regime"],
                "avg_fun": seg["avg_fun"],
                "state_avg": seg["state_avg"],
                "counterfactual_root_causes": [c for c in causes if c["causal_delta_fun"] > 0][:4],
            })

        step_2s = max(1, int(round(2.0 / self.dt)))
        sparkline = [round(main["timeline"][i]["F"]) for i in range(0, len(main["timeline"]), step_2s)]

        return {
            "telemetry_integrity": integrity,
            "pareto_summary": {
                "remembered_fun_by_persona": {k: v["scores"]["remembered_fun_peak_end"] for k, v in all_runs.items()},
                "mean_fun_by_persona": {k: v["scores"]["mean_fun"] for k, v in all_runs.items()},
                "primary_scores": main["scores"],
                "pacing_audit": main["pacing_audit"],
            },
            "top_memorable_moments": main["memorable_moments"],
            "where_and_why_not_fun": where_not_fun,
            "where_and_why_fun": where_fun,
            "curve_sparkline_2s": sparkline,
        }

    def compare_builds(self, baseline_records: List[Dict[str, Any]], candidate_records: List[Dict[str, Any]]) -> Dict[str, Any]:
        base = self.analyze_session(baseline_records)
        cand = self.analyze_session(candidate_records)
        b_p = base["pareto_summary"]["remembered_fun_by_persona"]
        c_p = cand["pareto_summary"]["remembered_fun_by_persona"]
        deltas = {k: round(c_p[k] - b_p[k], 1) for k in PERSONAS}
        improved = [k for k, d in deltas.items() if d >= 2.0]
        regressed = [k for k, d in deltas.items() if d <= -2.0]

        if improved and not regressed:
            verdict = "PARETO_IMPROVEMENT"
        elif regressed and not improved:
            verdict = "REGRESSION"
        elif improved and regressed:
            verdict = "TRADEOFF_SHIFT"
        else:
            verdict = "NEUTRAL_NOISE"

        return {
            "verdict": verdict,
            "remembered_fun_delta_by_persona": deltas,
            "baseline_pacing": base["pareto_summary"]["pacing_audit"]["rhythm_verdict"],
            "candidate_pacing": cand["pareto_summary"]["pacing_audit"]["rhythm_verdict"],
            "pain_zone_count_delta": len(cand["where_and_why_not_fun"]) - len(base["where_and_why_not_fun"]),
            "candidate_remaining_top_pain": cand["where_and_why_not_fun"][:1],
        }

    def inspect_moment(self, records: List[Dict[str, Any]], t_start: float, t_end: float, persona: str = "balanced") -> Dict[str, Any]:
        res = self.simulate(records, PERSONAS[persona])
        step_1s = max(1, int(round(1.0 / self.dt)))
        trace = [pt for i, pt in enumerate(res["timeline"]) if t_start <= pt["t"] <= t_end and i % step_1s == 0]
        raw_events = [r for r in records if r.get("kind") == "event" and t_start <= r["t"] <= t_end]
        return {"window": [t_start, t_end], "persona": persona, "trace_1s": trace, "events": raw_events}

    def simulate_what_if(self, records: List[Dict[str, Any]], modifications: List[Dict[str, Any]]) -> Dict[str, Any]:
        modified = [dict(r) for r in records]
        for mod in modifications:
            op = mod.get("op")
            if op == "remove_mechanic":
                mech = mod["mechanic"]
                modified = [r for r in modified if not (r.get("kind") == "event" and r.get("mechanic") == mech)]
            elif op == "tune_mechanic":
                mech = mod["mechanic"]
                for r in modified:
                    if r.get("kind") == "event" and r.get("mechanic") == mech:
                        if "outcome_mult" in mod:
                            r["outcome"] = max(-1.0, min(1.0, float(r.get("outcome", 0)) * float(mod["outcome_mult"])))
                        if "agency_set" in mod:
                            r["agency_coherence"] = float(mod["agency_set"])
            elif op == "insert_recovery_valley":
                ts, te = float(mod["t_start"]), float(mod["t_end"])
                for r in modified:
                    if r.get("kind") == "sample" and ts <= r["t"] <= te:
                        r["tempo"] = min(float(r.get("tempo", 0.25)), 0.22)
                        r["threat"] = min(float(r.get("threat", 0.05)), 0.04)
                modified = [
                    r for r in modified
                    if not (r.get("kind") == "event" and ts <= r["t"] <= te and float(r.get("outcome", 0)) < 0)
                ]
        return self.compare_builds(records, modified)
