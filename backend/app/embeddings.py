"""Local Ollama or NVIDIA NIM embedding provider for Nova.

Provider URLs and credentials are trusted server-side environment settings.
User input cannot select a URL, provider or model, and request text/secrets are
never logged. Ollama HTTP is restricted to loopback; remote NIM must use HTTPS.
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


def _is_loopback_http(url: str) -> bool:
    try:
        parsed = urlsplit(url)
        if (
            parsed.scheme != "http"
            or not parsed.hostname
            or parsed.username
            or parsed.password
            or parsed.query
            or parsed.fragment
        ):
            return False
        host = parsed.hostname.lower()
        if host == "localhost":
            return True
        return ipaddress.ip_address(host).is_loopback
    except (ValueError, TypeError):
        return False


def is_safe_embedding_base_url(url: str) -> bool:
    """Allow HTTPS remote NIM endpoints or HTTP loopback endpoints."""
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
        return _is_loopback_http(url)
    except (ValueError, TypeError):
        return False


def _provider_config() -> tuple[str, str, str, str, float, int]:
    if not is_embedding_enabled():
        raise EmbeddingConfigurationError("Embedding service is disabled.")

    provider = os.getenv("NOVA_EMBEDDING_PROVIDER", "ollama").strip().lower()
    if provider not in {"ollama", "nim"}:
        raise EmbeddingConfigurationError("Embedding provider is not supported.")

    default_url = (
        "http://127.0.0.1:11434"
        if provider == "ollama"
        else "http://127.0.0.1:8001/v1"
    )
    default_model = (
        "embeddinggemma-2:270m"
        if provider == "ollama"
        else "nvidia/llama-nemotron-embed-1b-v2"
    )
    base_url = os.getenv("NOVA_EMBEDDING_BASE_URL", default_url).strip().rstrip("/")
    model = os.getenv("NOVA_EMBEDDING_MODEL", default_model).strip()
    api_key = os.getenv("NOVA_EMBEDDING_API_KEY", "").strip()

    if not is_safe_embedding_base_url(base_url):
        raise EmbeddingConfigurationError("Embedding endpoint URL is not allowed.")
    if provider == "ollama" and not _is_loopback_http(base_url):
        raise EmbeddingConfigurationError("Ollama must be bound to a local loopback address.")
    if not model:
        raise EmbeddingConfigurationError("Embedding model is not configured.")

    try:
        timeout = float(os.getenv("NOVA_EMBEDDING_TIMEOUT_SECONDS", "60"))
        max_batch = int(os.getenv("NOVA_EMBEDDING_MAX_BATCH", "4"))
    except ValueError:
        raise EmbeddingConfigurationError("Embedding limits are invalid.") from None

    if not 5 <= timeout <= 180 or not 1 <= max_batch <= 16:
        raise EmbeddingConfigurationError("Embedding limits are outside allowed bounds.")
    return provider, base_url, model, api_key, timeout, max_batch


def _validate_dense_vectors(vectors: object, expected_count: int) -> list[list[float]]:
    if not isinstance(vectors, list) or len(vectors) != expected_count:
        raise EmbeddingProviderError("Embedding provider returned an unexpected item count.")

    parsed: list[list[float]] = []
    dimension: int | None = None
    for vector in vectors:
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
        parsed.append(parsed_vector)
    return parsed


def _validate_nim_response(data: object, expected_count: int) -> list[list[float]]:
    if not isinstance(data, list) or len(data) != expected_count:
        raise EmbeddingProviderError("Embedding provider returned an unexpected item count.")

    indexed: dict[int, list[float]] = {}
    for item in data:
        if not isinstance(item, dict):
            raise EmbeddingProviderError("Embedding provider returned malformed data.")
        index = item.get("index")
        if type(index) is not int or index < 0 or index >= expected_count or index in indexed:
            raise EmbeddingProviderError("Embedding provider returned invalid item indexes.")
        indexed[index] = _validate_dense_vectors([item.get("embedding")], 1)[0]

    if set(indexed) != set(range(expected_count)):
        raise EmbeddingProviderError("Embedding provider omitted one or more vectors.")
    vectors = [indexed[index] for index in range(expected_count)]
    _validate_dense_vectors(vectors, expected_count)
    return vectors


async def create_embeddings(
    texts: list[str],
    input_type: EmbeddingInputType,
    *,
    transport: httpx.AsyncBaseTransport | None = None,
) -> tuple[str, list[list[float]]]:
    """Create dense query or passage vectors through the configured provider.

    Ollama's /api/embed accepts a batch of strings and returns an ordered
    embeddings array. It has no query/passage mode; Nova retains that distinction
    in its own API contract for providers that support it, such as NIM.
    """
    provider, base_url, model, api_key, timeout, max_batch = _provider_config()

    if not 1 <= len(texts) <= max_batch:
        raise EmbeddingConfigurationError("Embedding batch size is outside the configured limit.")
    if input_type not in {"query", "passage"}:
        raise EmbeddingConfigurationError("Embedding input type is not supported.")
    if any(not isinstance(text, str) or not text.strip() or len(text) > 6000 for text in texts):
        raise EmbeddingConfigurationError("Each input must contain 1–6000 non-blank characters.")

    headers = {"Accept": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    if provider == "ollama":
        endpoint = f"{base_url}/api/embed"
        ollama_inputs = texts
        if model.startswith("embeddinggemma-2"):
            if input_type == "query":
                ollama_inputs = [
                    f"task: question answering | query: {text}" for text in texts
                ]
            else:
                ollama_inputs = [
                    f"title: none | text: {text}" for text in texts
                ]
        body = {"model": model, "input": ollama_inputs, "truncate": True}
    else:
        endpoint = f"{base_url}/embeddings"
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
            response = await client.post(endpoint, json=body, headers=headers)
            response.raise_for_status()
            payload = response.json()
    except httpx.TimeoutException:
        raise EmbeddingProviderError("Embedding provider timed out.") from None
    except (httpx.HTTPError, ValueError):
        raise EmbeddingProviderError("Embedding provider request failed.") from None

    if not isinstance(payload, dict):
        raise EmbeddingProviderError("Embedding provider returned an invalid response.")

    if provider == "ollama":
        vectors = _validate_dense_vectors(payload.get("embeddings"), len(texts))
    else:
        vectors = _validate_nim_response(payload.get("data"), len(texts))

    served_model = payload.get("model")
    if not isinstance(served_model, str) or not served_model.strip():
        served_model = model
    return served_model, vectors
