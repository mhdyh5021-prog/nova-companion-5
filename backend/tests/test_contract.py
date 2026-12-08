import pytest
from pydantic import ValidationError

from app.main import ChatMessage, ChatRequest, provider_url_is_safe


def test_accepts_valid_chat_request():
    payload = ChatRequest(messages=[ChatMessage(role="user", content="سلام نوا")])
    assert payload.messages[0].content == "سلام نوا"
    assert payload.max_tokens == 700


def test_rejects_blank_message():
    with pytest.raises(ValidationError):
        ChatMessage(role="user", content="   ")


def test_rejects_too_many_messages():
    with pytest.raises(ValidationError):
        ChatRequest(messages=[{"role": "user", "content": "x"}] * 21)


def test_rejects_unknown_role():
    with pytest.raises(ValidationError):
        ChatMessage(role="tool", content="not allowed")


def test_rejects_insecure_provider_url_in_production():
    assert provider_url_is_safe("http://example.com/v1") is False


def test_accepts_https_provider_url():
    assert provider_url_is_safe("https://api.example.com/v1") is True


def test_rejects_provider_url_with_credentials_or_query():
    assert provider_url_is_safe("https://user:pass@example.com/v1") is False
    assert provider_url_is_safe("https://example.com/v1?token=secret") is False
    assert provider_url_is_safe("https://example.com/v1#fragment") is False


def test_rejects_malformed_provider_url():
    assert provider_url_is_safe("https://[invalid") is False


def test_rate_limit_configuration_falls_back_when_malformed(monkeypatch):
    from app import main

    monkeypatch.setenv("NOVA_MAX_REQUESTS_PER_MINUTE", "not-a-number")
    assert main._read_rate_limit() == 20


def test_rate_limit_configuration_is_bounded(monkeypatch):
    from app import main

    monkeypatch.setenv("NOVA_MAX_REQUESTS_PER_MINUTE", "9999")
    assert main._read_rate_limit() == 120
