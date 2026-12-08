"""NVIDIA NeMo Retriever / NIM embedding client for Nova.

The NIM endpoint is configured by trusted server-side environment variables.
User input is sent only to that configured endpoint; this module never logs
source text, API keys, or upstream response bodies.
"""
from __future__ import annotations

import ipaddress
import math
import os
from typing import Literal
from urllib.parse import urlsplit

import httpx


EmbeddingInputType = Literal["query", "passage"]


class EmbeddingConfigurationError(RuntimeError):
    """Embedding service is disabled or incorrectly configured."""


class EmbeddingProviderError(RuntimeError):
    """The configured embedding provider returned an unusable response."""


def is_embedding_enabled() -> bool:
    return os.getenv("NOVA_EMBEDDING_ENABLED", "false").strip().lower() in {
        "1", "true", "yes", "on"
    }


def is_safe_embedding_base_url(url: str) -> bool:
    """Allow HTTPS remote endpoints or HTTP loopback endpoints only."""
    try:
        parsed = urlsplit(url)
        if (
            not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.query
            or parsed.fragment
        ):
            return False
        if parsed.scheme == "https":
            return True
        if parsed.scheme != "http":
            return False
        host = parsed.hostname.lower()
        if host == "localhost":
            return True
        return ipaddress.ip_address(host).is_loopback
    except (ValueError, TypeError):
        return False


def _provider_config() -> tuple[str, str, str, float, int]:
    if not is_embedding_enabled():
        raise EmbeddingConfigurationError("Embedding service is disabled.")

    base_url = os.getenv(
        "NOVA_EMBEDDING_BASE_URL", "http://127.0.0.1:8001/v1"
    ).strip().rstrip("/")
    model = os.getenv(
        "NOVA_EMBEDDING_MODEL", "nvidia/llama-nemotron-embed-1b-v2"
    ).strip()
    api_key = os.getenv("NOVA_EMBEDDING_API_KEY", "").strip()

    if not is_safe_embedding_base_url(base_url):
        raise EmbeddingConfigurationError("Embedding endpoint URL is not allowed.")
    if not model:
        raise EmbeddingConfigurationError("Embedding model is not configured.")

    try:
        timeout = float(os.getenv("NOVA_EMBEDDING_TIMEOUT_SECONDS", "60"))
        max_batch = int(os.getenv("NOVA_EMBEDDING_MAX_BATCH", "4"))
    except ValueError:
        raise EmbeddingConfigurationError("Embedding limits are invalid.") from None

    if not 5 <= timeout <= 180 or not 1 <= max_batch <= 16:
        raise EmbeddingConfigurationError("Embedding limits are outside allowed bounds.")
    return base_url, model, api_key, timeout, max_batch


def _validate_response(data: object, expected_count: int) -> list[list[float]]:
    if not isinstance(data, list) or len(data) != expected_count:
        raise EmbeddingProviderError("Embedding provider returned an unexpected item count.")

    ordered: dict[int, list[float]] = {}
    dimension: int | None = None
    for item in data:
        if not isinstance(item, dict):
            raise EmbeddingProviderError("Embedding provider returned malformed data.")
        index = item.get("index")
        vector = item.get("embedding")
        if type(index) is not int or index < 0 or index >= expected_count or index in ordered:
            raise EmbeddingProviderError("Embedding provider returned invalid item indexes.")
        if not isinstance(vector, list) or not vector:
            raise EmbeddingProviderError("Embedding provider returned an empty vector.")

        parsed_vector: list[float] = []
        for value in vector:
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                raise EmbeddingProviderError("Embedding provider returned non-numeric values.")
            number = float(value)
            if not math.isfinite(number):
                raise EmbeddingProviderError("Embedding provider returned non-finite values.")
            parsed_vector.append(number)

        if dimension is None:
            dimension = len(parsed_vector)
        elif len(parsed_vector) != dimension:
            raise EmbeddingProviderError("Embedding provider returned inconsistent dimensions.")
        ordered[index] = parsed_vector

    if set(ordered) != set(range(expected_count)):
        raise EmbeddingProviderError("Embedding provider omitted one or more vectors.")
    return [ordered[index] for index in range(expected_count)]


async def create_embeddings(
    texts: list[str],
    input_type: EmbeddingInputType,
    *,
    transport: httpx.AsyncBaseTransport | None = None,
) -> tuple[str, list[list[float]]]:
    """Create query or passage vectors through the configured NIM endpoint."""
    base_url, model, api_key, timeout, max_batch = _provider_config()

    if not 1 <= len(texts) <= max_batch:
        raise EmbeddingConfigurationError("Embedding batch size is outside the configured limit.")
    if input_type not in {"query", "passage"}:
        raise EmbeddingConfigurationError("Embedding input type is not supported.")
    if any(not isinstance(text, str) or not text.strip() or len(text) > 6000 for text in texts):
        raise EmbeddingConfigurationError("Each input must contain 1–6000 non-blank characters.")

    headers = {"Accept": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    body = {
        "model": model,
        "input": texts,
        "input_type": input_type,
        "encoding_format": "float",
    }

    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(timeout, connect=8.0),
            follow_redirects=False,
            transport=transport,
        ) as client:
            response = await client.post(
                f"{base_url}/embeddings",
                json=body,
                headers=headers,
            )
            response.raise_for_status()
            payload = response.json()
    except httpx.TimeoutException:
        raise EmbeddingProviderError("Embedding provider timed out.") from None
    except (httpx.HTTPError, ValueError):
        raise EmbeddingProviderError("Embedding provider request failed.") from None

    if not isinstance(payload, dict):
        raise EmbeddingProviderError("Embedding provider returned an invalid response.")
    vectors = _validate_response(payload.get("data"), len(texts))
    served_model = payload.get("model")
    if not isinstance(served_model, str) or not served_model.strip():
        served_model = model
    return served_model, vectors
