"""
FunSim v4.0 (SomaEngine + Circuit #8 Multisensory Craft & Juice) — Zero-Dependency Python Package.

Supports importing directly from repo root:
    from funsim_mcp import FunSimulator, PERSONAS, SomaEngine, EmbodiedPlayerSession, load_jsonl, probe_pcm_samples
"""
from .adapters import load_jsonl
from .engine import DEFAULT_WEIGHTS, EngineWeights, FunSimulator, PERSONAS, PersonaConfig
from .sensory_probe import probe_pcm_samples, probe_rgba_pixels, probe_wav_file
from .soma import EMOTION_KEYS, SCIENTIFIC_CITATIONS, EmbodiedPlayerSession, SomaEngine

__version__ = "4.0.0"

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
    "probe_pcm_samples",
    "probe_rgba_pixels",
    "probe_wav_file",
]
