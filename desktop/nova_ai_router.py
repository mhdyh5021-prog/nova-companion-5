"""Nova desktop AI router: local Ollama first, cloud only by explicit policy.

This module is a client-side building block for the Windows desktop app. It does
not run in the browser, Android app, or cloud backend. The local Ollama endpoint
is restricted to loopback addresses; cloud traffic requires HTTPS and a token
provided at runtime (never committed or embedded in frontend assets).
"""
from __future__ import annotations

import ipaddress
import json
import os
from dataclasses import dataclass
from typing import Any, Literal
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


RouteMode = Literal["local_only", "cloud_only", "local_first"]


class NovaAIError(RuntimeError):
    """Safe, user-facing error without upstream response bodies or secrets."""


@dataclass(frozen=True)
class ChatResult:
    reply: str
    provider: Literal["ollama", "cloud"]
    model: str


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req: Request, fp: Any, code: int, msg: str,
                         headers: Any, newurl: str) -> None:
        # Do not forward local payloads or Authorization headers to redirects.
        return None


def _is_loopback_url(url: str) -> bool:
    try:
        parsed = urlsplit(url)
        if parsed.scheme != "http" or not parsed.hostname:
            return False
        if parsed.username or parsed.password or parsed.query or parsed.fragment:
            return False
        host = parsed.hostname.lower()
        if host == "localhost":
            return True
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def _is_cloud_url(url: str) -> bool:
    try:
        parsed = urlsplit(url)
        return (
            parsed.scheme == "https"
            and bool(parsed.hostname)
            and not parsed.username
            and not parsed.password
            and not parsed.query
            and not parsed.fragment
            and (parsed.port is None or 1 <= parsed.port <= 65535)
        )
    except ValueError:
        return False


def _validate_messages(messages: list[dict[str, str]]) -> None:
    if not isinstance(messages, list) or not 1 <= len(messages) <= 20:
        raise NovaAIError("تعداد پیام‌ها باید بین ۱ تا ۲۰ باشد.")
    for item in messages:
        if not isinstance(item, dict) or item.get("role") not in {"system", "user", "assistant"}:
            raise NovaAIError("ساختار پیام معتبر نیست.")
        content = item.get("content")
        if not isinstance(content, str) or not content.strip() or len(content) > 6000:
            raise NovaAIError("متن پیام خالی یا بیش از حد طولانی است.")


def _post_json(url: str, payload: dict[str, Any], headers: dict[str, str],
               timeout: float) -> dict[str, Any]:
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = Request(url, data=data, headers={
        "Content-Type": "application/json",
        **headers,
    }, method="POST")
    opener = build_opener(_NoRedirect())
    try:
        with opener.open(request, timeout=timeout) as response:
            raw = response.read(1_000_001)
        if len(raw) > 1_000_000:
            raise NovaAIError("پاسخ سرویس بیش از اندازه بزرگ است.")
        parsed = json.loads(raw.decode("utf-8"))
        if not isinstance(parsed, dict):
            raise NovaAIError("پاسخ سرویس قابل‌خواندن نیست.")
        return parsed
    except NovaAIError:
        raise
    except (HTTPError, URLError, TimeoutError, OSError, UnicodeError, ValueError):
        # Never expose provider bodies, URLs containing credentials, or tracebacks.
        raise NovaAIError("ارتباط با سرویس هوش مصنوعی ناموفق بود.") from None


def _local_chat(messages: list[dict[str, str]], model: str, base_url: str,
                timeout: float, max_tokens: int, temperature: float) -> ChatResult:
    if not _is_loopback_url(base_url):
        raise NovaAIError("آدرس Ollama باید فقط روی همین دستگاه باشد.")
    if not model.strip():
        raise NovaAIError("مدل محلی تنظیم نشده است.")
    data = _post_json(
        f"{base_url.rstrip('/')}/api/chat",
        {
            "model": model,
            "messages": messages,
            "stream": False,
            "options": {"num_predict": max_tokens, "temperature": temperature},
        },
        {},
        timeout,
    )
    message = data.get("message")
    reply = message.get("content") if isinstance(message, dict) else None
    if not isinstance(reply, str) or not reply.strip():
        raise NovaAIError("پاسخ مدل محلی معتبر نیست.")
    return ChatResult(reply=reply[:12000], provider="ollama", model=model)


def _cloud_chat(messages: list[dict[str, str]], endpoint: str, token: str,
                timeout: float, max_tokens: int, temperature: float) -> ChatResult:
    if not _is_cloud_url(endpoint):
        raise NovaAIError("آدرس بک‌اند ابری باید HTTPS باشد.")
    if len(token) < 32 or not token.isascii() or any(ch.isspace() for ch in token):
        raise NovaAIError("توکن بک‌اند ابری تنظیم نشده یا معتبر نیست.")
    data = _post_json(
        endpoint,
        {"messages": messages, "max_tokens": max_tokens, "temperature": temperature},
        {"Authorization": f"Bearer {token}"},
        timeout,
    )
    reply = data.get("reply")
    model = data.get("model", "cloud")
    if not isinstance(reply, str) or not reply.strip() or not isinstance(model, str):
        raise NovaAIError("پاسخ بک‌اند ابری معتبر نیست.")
    return ChatResult(reply=reply[:12000], provider="cloud", model=model)


def chat(
    messages: list[dict[str, str]],
    *,
    mode: RouteMode = "local_first",
    allow_cloud_fallback: bool = False,
    local_url: str | None = None,
    local_model: str | None = None,
    cloud_endpoint: str | None = None,
    cloud_token: str | None = None,
    timeout: float = 35.0,
    max_tokens: int = 700,
    temperature: float = 0.7,
) -> ChatResult:
    """Send a chat request according to an explicit routing policy.

    local_first never falls back to cloud unless allow_cloud_fallback=True.
    cloud_only and local_only never silently switch providers.
    """
    _validate_messages(messages)
    if mode not in {"local_only", "cloud_only", "local_first"}:
        raise NovaAIError("حالت مسیریابی پشتیبانی نمی‌شود.")
    if not 1 <= max_tokens <= 1200 or not 0 <= temperature <= 1.2:
        raise NovaAIError("تنظیمات تولید متن خارج از محدوده مجاز است.")

    local_url = local_url or os.getenv("NOVA_OLLAMA_URL", "http://127.0.0.1:11434")
    local_model = local_model or os.getenv("NOVA_LOCAL_MODEL", "")
    cloud_endpoint = cloud_endpoint or os.getenv("NOVA_CLOUD_CHAT_URL", "")
    cloud_token = cloud_token if cloud_token is not None else os.getenv("NOVA_CLOUD_TOKEN", "")

    if mode == "local_only":
        return _local_chat(messages, local_model, local_url, timeout, max_tokens, temperature)
    if mode == "cloud_only":
        return _cloud_chat(messages, cloud_endpoint, cloud_token, timeout, max_tokens, temperature)

    try:
        return _local_chat(messages, local_model, local_url, timeout, max_tokens, temperature)
    except NovaAIError:
        if not allow_cloud_fallback:
            raise
    return _cloud_chat(messages, cloud_endpoint, cloud_token, timeout, max_tokens, temperature)
