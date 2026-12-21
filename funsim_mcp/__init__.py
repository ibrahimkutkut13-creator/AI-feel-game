"""
FunSim v3.0 (SomaEngine) — Zero-Dependency Python Package.

Supports importing directly from repo root:
    from funsim_mcp import FunSimulator, PERSONAS, SomaEngine, EmbodiedPlayerSession, load_jsonl
"""
from .adapters import load_jsonl
from .engine import DEFAULT_WEIGHTS, EngineWeights, FunSimulator, PERSONAS, PersonaConfig
from .soma import EMOTION_KEYS, SCIENTIFIC_CITATIONS, EmbodiedPlayerSession, SomaEngine

__version__ = "3.0.0"

__all__ = [
    "__version__",
    "DEFAULT_WEIGHTS",
    "EMOTION_KEYS",
    "EmbodiedPlayerSession",
    "EngineWeights",
    "FunSimulator",
    "PERSONAS",
    "PersonaConfig",
    "SCIENTIFIC_CITATIONS",
    "SomaEngine",
    "load_jsonl",
]
