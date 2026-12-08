"""Minimal secure-by-default AI gateway for Nova Companion.

The browser never receives the upstream provider key. Configure all secrets
through environment variables on the backend host.
"""
from __future__ import annotations

import os
import secrets
import time
from collections import defaultdict, deque
from typing import Literal
from urllib.parse import urlparse

import httpx
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, field_validator

load_dotenv()

APP_ENV = os.getenv("NOVA_ENV", "production").strip().lower()
API_TOKEN = os.getenv("NOVA_API_TOKEN", "")
PROVIDER_BASE_URL = os.getenv("NOVA_PROVIDER_BASE_URL", "https://api.openai.com/v1").rstrip("/")
PROVIDER_API_KEY = os.getenv("NOVA_PROVIDER_API_KEY", "")
PROVIDER_MODEL = os.getenv("NOVA_PROVIDER_MODEL", "")
def _read_rate_limit() -> int:
    try:
        value = int(os.getenv("NOVA_MAX_REQUESTS_PER_MINUTE", "20"))
    except (TypeError, ValueError):
        value = 20
    return max(1, min(value, 120))


MAX_PER_MINUTE = _read_rate_limit()
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("NOVA_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

app = FastAPI(
    title="Nova Companion API",
    version="0.1.0",
    docs_url="/docs" if APP_ENV == "development" else None,
    redoc_url=None,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)
bearer = HTTPBearer(auto_error=False)
_rate_windows: dict[str, deque[float]] = defaultdict(deque)
_RATE_LIMIT_MAX_CLIENTS = 10_000


class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1, max_length=6000)

    @field_validator("content")
    @classmethod
    def content_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Message content cannot be blank")
        return value


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=20)
    max_tokens: int = Field(default=700, ge=1, le=1200)
    temperature: float = Field(default=0.7, ge=0, le=1.2)


class ChatResponse(BaseModel):
    reply: str
    model: str


def provider_url_is_safe(url: str) -> bool:
    """Only allow HTTPS provider endpoints (HTTP localhost for local dev)."""
    try:
        parsed = urlparse(url)
        if (
            parsed.scheme == "https"
            and parsed.hostname
            and not parsed.username
            and not parsed.password
            and not parsed.query
            and not parsed.fragment
        ):
            return parsed.port is None or 1 <= parsed.port <= 65535
        return (
            APP_ENV == "development"
            and parsed.scheme == "http"
            and parsed.hostname in {"127.0.0.1", "localhost"}
            and (parsed.port is None or 1 <= parsed.port <= 65535)
        )
    except (TypeError, ValueError):
        return False


def require_config() -> None:
    if len(API_TOKEN) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Nova API is not configured",
        )
    if not PROVIDER_API_KEY or not PROVIDER_MODEL or not provider_url_is_safe(PROVIDER_BASE_URL):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI provider is not configured",
        )


async def authenticate(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> None:
    if len(API_TOKEN) < 32:
        raise HTTPException(status_code=503, detail="Nova API is not configured")
    supplied = credentials.credentials if credentials else ""
    if not secrets.compare_digest(supplied, API_TOKEN):
        raise HTTPException(status_code=401, detail="Invalid or missing bearer token")


def enforce_rate_limit(request: Request) -> None:
    # Use the direct peer address. Do not trust arbitrary X-Forwarded-For headers.
    client = request.client.host if request.client else "unknown"
    now = time.monotonic()
    if client not in _rate_windows and len(_rate_windows) >= _RATE_LIMIT_MAX_CLIENTS:
        expired = [
            key for key, values in _rate_windows.items()
            if not values or now - values[-1] >= 60
        ]
        for key in expired:
            _rate_windows.pop(key, None)
        if len(_rate_windows) >= _RATE_LIMIT_MAX_CLIENTS:
            raise HTTPException(status_code=429, detail="Rate limit capacity reached")
    window = _rate_windows[client]
    while window and now - window[0] >= 60:
        window.popleft()
    if len(window) >= MAX_PER_MINUTE:
        raise HTTPException(status_code=429, detail="Too many requests; try again shortly")
    window.append(now)


@app.get("/health")
async def health() -> dict[str, str]:
    # Deliberately does not disclose provider, model, secrets, or deployment config.
    return {"status": "ok", "service": "nova-api"}


@app.post("/v1/chat", response_model=ChatResponse)
async def chat(
    payload: ChatRequest,
    request: Request,
    _: None = Depends(authenticate),
) -> ChatResponse:
    enforce_rate_limit(request)
    require_config()

    body = {
        "model": PROVIDER_MODEL,
        "messages": [message.model_dump() for message in payload.messages],
        "max_tokens": payload.max_tokens,
        "temperature": payload.temperature,
        "stream": False,
    }
    headers = {"Authorization": f"Bearer {PROVIDER_API_KEY}"}
    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(35.0, connect=8.0),
            follow_redirects=False,
        ) as client:
            async with client.stream(
                "POST",
                f"{PROVIDER_BASE_URL}/chat/completions",
                json=body,
                headers=headers,
            ) as response:
                response.raise_for_status()
                chunks = bytearray()
                async for chunk in response.aiter_bytes():
                    chunks.extend(chunk)
                    if len(chunks) > 1_000_000:
                        raise HTTPException(status_code=502, detail="AI provider response is too large")
                data = httpx.Response(
                    status_code=response.status_code,
                    headers=response.headers,
                    content=bytes(chunks),
                    request=response.request,
                ).json()
        reply = data["choices"][0]["message"]["content"]
        if not isinstance(reply, str) or not reply.strip():
            raise ValueError("Provider returned an empty response")
        return ChatResponse(reply=reply[:12000], model=PROVIDER_MODEL)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="AI provider timed out") from None
    except httpx.HTTPStatusError:
        # Never forward provider response bodies; they may contain sensitive diagnostics.
        raise HTTPException(status_code=502, detail="AI provider request failed") from None
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
        raise HTTPException(status_code=502, detail="Invalid response from AI provider") from None
