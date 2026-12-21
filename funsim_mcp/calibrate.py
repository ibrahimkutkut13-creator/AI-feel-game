"""
Zero-Dependency Few-Shot 2-AFC Bradley-Terry Calibrator for FunSim v2.0.
Optimizes EngineWeights against real human pairwise preference judgments
("Clip A vs Clip B: which felt more fun?") while enforcing L2 regularization
around the scientifically grounded prior weights.
"""
from __future__ import annotations

import math
from dataclasses import asdict
from typing import Any, Dict, List, Tuple

try:
    from .engine import EngineWeights, FunSimulator, PERSONAS
except ImportError:
    from engine import EngineWeights, FunSimulator, PERSONAS


WEIGHT_KEYS = ("w_flow", "w_nov", "w_phasic", "w_clutch", "w_relief", "w_frust", "w_overload", "w_dead")


def _sigmoid(x: float) -> float:
    x = max(-30.0, min(30.0, x))
    return 1.0 / (1.0 + math.exp(-x))


def evaluate_pairs(
    pairs: List[Tuple[List[Dict[str, Any]], List[Dict[str, Any]], int]],
    weights: EngineWeights,
    persona_name: str = "balanced",
    temperature: float = 4.0,
) -> Dict[str, Any]:
    """
    pairs: list of (records_a, records_b, label) where label == 1 means A > B, 0 means B > A.
    Returns Bradley-Terry log-loss and pairwise ordinal ranking accuracy.
    """
    sim = FunSimulator(weights=weights)
    persona = PERSONAS[persona_name]
    correct = 0
    total_loss = 0.0

    for recs_a, recs_b, y in pairs:
        fa = sim.simulate(recs_a, persona)["scores"]["remembered_fun_peak_end"]
        fb = sim.simulate(recs_b, persona)["scores"]["remembered_fun_peak_end"]
        p_a = _sigmoid((fa - fb) / temperature)
        pred = 1 if fa >= fb else 0
        if pred == y:
            correct += 1
        p_true = p_a if y == 1 else (1.0 - p_a)
        total_loss -= math.log(max(p_true, 1e-6))

    n = max(1, len(pairs))
    return {
        "accuracy": round(correct / n, 4),
        "log_loss": round(total_loss / n, 4),
        "correct": correct,
        "total": len(pairs),
    }


def calibrate_bradley_terry(
    pairs: List[Tuple[List[Dict[str, Any]], List[Dict[str, Any]], int]],
    persona_name: str = "balanced",
    epochs: int = 18,
    lr: float = 0.08,
    l2_reg: float = 0.05,
    temperature: float = 4.0,
) -> Dict[str, Any]:
    """Coordinate finite-difference Bradley-Terry optimizer with L2 prior anchor."""
    prior = asdict(EngineWeights())
    cur = dict(prior)
    eps = 0.02

    def loss_fn(w_dict: Dict[str, float]) -> float:
        ev = evaluate_pairs(pairs, EngineWeights(**w_dict), persona_name=persona_name, temperature=temperature)
        reg = sum((w_dict[k] - prior[k]) ** 2 for k in WEIGHT_KEYS)
        return float(ev["log_loss"]) + l2_reg * reg

    history = []
    initial_eval = evaluate_pairs(pairs, EngineWeights(**cur), persona_name=persona_name, temperature=temperature)

    for epoch in range(epochs):
        grads = {}
        for k in WEIGHT_KEYS:
            up = dict(cur)
            dn = dict(cur)
            up[k] = min(2.0, cur[k] + eps)
            dn[k] = max(0.05, cur[k] - eps)
            grads[k] = (loss_fn(up) - loss_fn(dn)) / max(1e-5, up[k] - dn[k])
        for k in WEIGHT_KEYS:
            cur[k] = round(max(0.05, min(2.0, cur[k] - lr * grads[k])), 4)
        ev = evaluate_pairs(pairs, EngineWeights(**cur), persona_name=persona_name, temperature=temperature)
        history.append({"epoch": epoch + 1, "accuracy": ev["accuracy"], "log_loss": ev["log_loss"]})

    final_eval = evaluate_pairs(pairs, EngineWeights(**cur), persona_name=persona_name, temperature=temperature)
    return {
        "initial": initial_eval,
        "final": final_eval,
        "weights": cur,
        "history": history,
    }
