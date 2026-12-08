import json

import httpx
import pytest

from app.embeddings import (
    EmbeddingConfigurationError,
    EmbeddingProviderError,
    create_embeddings,
    is_safe_embedding_base_url,
)


def configure_embedding(monkeypatch, **overrides):
    values = {
        "NOVA_EMBEDDING_ENABLED": "true",
        "NOVA_EMBEDDING_PROVIDER": "nim",
        "NOVA_EMBEDDING_BASE_URL": "http://127.0.0.1:8001/v1",
        "NOVA_EMBEDDING_MODEL": "nvidia/llama-nemotron-embed-1b-v2",
        "NOVA_EMBEDDING_API_KEY": "",
        "NOVA_EMBEDDING_TIMEOUT_SECONDS": "60",
        "NOVA_EMBEDDING_MAX_BATCH": "4",
    }
    values.update(overrides)
    for name, value in values.items():
        monkeypatch.setenv(name, value)


def test_allows_https_and_loopback_only():
    assert is_safe_embedding_base_url("https://nim.example.com/v1") is True
    assert is_safe_embedding_base_url("http://127.0.0.1:8001/v1") is True
    assert is_safe_embedding_base_url("http://localhost:8001/v1") is True
    assert is_safe_embedding_base_url("http://192.168.1.10:8001/v1") is False
    assert is_safe_embedding_base_url("https://user:pass@nim.example.com/v1") is False


@pytest.mark.asyncio
async def test_sends_query_request_and_orders_nim_vectors(monkeypatch):
    configure_embedding(monkeypatch)
    seen = {}

    async def handler(request):
        seen["url"] = str(request.url)
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json={
            "model": "nvidia/llama-nemotron-embed-1b-v2",
            "data": [
                {"index": 1, "embedding": [0.3, 0.4]},
                {"index": 0, "embedding": [0.1, 0.2]},
            ],
        })

    model, vectors = await create_embeddings(
        ["سؤال", "پرسش دوم"], "query", transport=httpx.MockTransport(handler)
    )
    assert seen["url"] == "http://127.0.0.1:8001/v1/embeddings"
    assert seen["body"]["input_type"] == "query"
    assert model == "nvidia/llama-nemotron-embed-1b-v2"
    assert vectors == [[0.1, 0.2], [0.3, 0.4]]


@pytest.mark.asyncio
async def test_sends_optional_nim_bearer_token(monkeypatch):
    configure_embedding(monkeypatch, NOVA_EMBEDDING_API_KEY="test-key-not-a-real-secret")
    seen = {}

    async def handler(request):
        seen["authorization"] = request.headers.get("Authorization")
        return httpx.Response(200, json={
            "model": "test-model",
            "data": [{"index": 0, "embedding": [1.0, 0.0]}],
        })

    await create_embeddings(["a passage"], "passage", transport=httpx.MockTransport(handler))
    assert seen["authorization"] == "Bearer test-key-not-a-real-secret"


@pytest.mark.asyncio
async def test_ollama_embeddinggemma2_request_and_vectors(monkeypatch):
    configure_embedding(
        monkeypatch,
        NOVA_EMBEDDING_PROVIDER="ollama",
        NOVA_EMBEDDING_BASE_URL="http://127.0.0.1:11434",
        NOVA_EMBEDDING_MODEL="embeddinggemma-2:270m",
    )
    seen = {}

    async def handler(request):
        seen["url"] = str(request.url)
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json={
            "model": "embeddinggemma-2:270m",
            "embeddings": [[0.1, 0.2, 0.3], [0.4, 0.5, 0.6]],
        })

    model, vectors = await create_embeddings(
        ["سؤال فارسی", "متن سند"], "query", transport=httpx.MockTransport(handler)
    )
    assert seen["url"] == "http://127.0.0.1:11434/api/embed"
    assert seen["body"]["model"] == "embeddinggemma-2:270m"
    assert seen["body"]["input"] == [
        "task: question answering | query: سؤال فارسی",
        "task: question answering | query: متن سند",
    ]
    assert seen["body"]["truncate"] is True
    assert model == "embeddinggemma-2:270m"
    assert vectors == [[0.1, 0.2, 0.3], [0.4, 0.5, 0.6]]


@pytest.mark.asyncio
async def test_ollama_rejects_non_loopback_endpoint(monkeypatch):
    configure_embedding(
        monkeypatch,
        NOVA_EMBEDDING_PROVIDER="ollama",
        NOVA_EMBEDDING_BASE_URL="http://192.168.1.10:11434",
        NOVA_EMBEDDING_MODEL="embeddinggemma-2:270m",
    )
    with pytest.raises(EmbeddingConfigurationError):
        await create_embeddings(["query"], "query")


@pytest.mark.asyncio
async def test_rejects_disabled_service(monkeypatch):
    configure_embedding(monkeypatch, NOVA_EMBEDDING_ENABLED="false")
    with pytest.raises(EmbeddingConfigurationError):
        await create_embeddings(["query"], "query")


@pytest.mark.asyncio
async def test_rejects_non_loopback_http_nim_endpoint(monkeypatch):
    configure_embedding(monkeypatch, NOVA_EMBEDDING_BASE_URL="http://192.168.1.10:8001/v1")
    with pytest.raises(EmbeddingConfigurationError):
        await create_embeddings(["query"], "query")


@pytest.mark.asyncio
async def test_rejects_malformed_vectors(monkeypatch):
    configure_embedding(monkeypatch)

    async def handler(request):
        return httpx.Response(200, json={
            "model": "test-model",
            "data": [{"index": 0, "embedding": [float("nan"), 1.0]}],
        })

    with pytest.raises(EmbeddingProviderError):
        await create_embeddings(["query"], "query", transport=httpx.MockTransport(handler))


@pytest.mark.asyncio
async def test_rejects_malformed_ollama_vectors(monkeypatch):
    configure_embedding(monkeypatch, NOVA_EMBEDDING_PROVIDER="ollama")

    async def handler(request):
        return httpx.Response(200, json={
            "model": "embeddinggemma-2:270m",
            "embeddings": [[1.0, float("inf")]],
        })

    with pytest.raises(EmbeddingProviderError):
        await create_embeddings(["query"], "query", transport=httpx.MockTransport(handler))


@pytest.mark.asyncio
async def test_rejects_too_many_inputs(monkeypatch):
    configure_embedding(monkeypatch, NOVA_EMBEDDING_MAX_BATCH="2")
    with pytest.raises(EmbeddingConfigurationError):
        await create_embeddings(["one", "two", "three"], "passage")
