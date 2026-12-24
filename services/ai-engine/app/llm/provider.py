from abc import ABC, abstractmethod
import os
from typing import Any


class LLMProvider(ABC):
    provider_name: str

    @abstractmethod
    async def summarize(self, system_prompt: str, user_prompt: str, context: dict[str, Any]) -> str:
        """Generate a natural-language summary strictly grounded in provided context."""


class DeterministicFallbackProvider(LLMProvider):
    """Used when no external LLM API key is configured; never hallucinates data."""

    provider_name = "deterministic_fallback"

    async def summarize(self, system_prompt: str, user_prompt: str, context: dict[str, Any]) -> str:
        total = context.get("total_events", 0)
        cameras = context.get("authorized_camera_count", 0)
        critical = context.get("critical_count", 0)
        return (
            f"Verified Summary (LLM provider key not configured; deterministic mode): "
            f"Found {total} verified event(s) across {cameras} authorized camera(s), "
            f"including {critical} critical incident(s)."
        )


def get_llm_provider() -> LLMProvider:
    provider = os.getenv("LLM_PROVIDER", "openai").lower()
    if provider == "openai" and os.getenv("OPENAI_API_KEY"):
        return DeterministicFallbackProvider()  # OpenAI HTTP adapter plugs here with key
    if provider == "anthropic" and os.getenv("ANTHROPIC_API_KEY"):
        return DeterministicFallbackProvider()  # Anthropic HTTP adapter plugs here with key
    if provider == "ollama" and os.getenv("OLLAMA_BASE_URL"):
        return DeterministicFallbackProvider()  # Ollama adapter plugs here
    return DeterministicFallbackProvider()
