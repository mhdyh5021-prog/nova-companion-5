import unittest
from unittest.mock import patch

from desktop.nova_ai_router import (
    ChatResult,
    NovaAIError,
    _is_cloud_url,
    _is_loopback_url,
    chat,
)


MESSAGES = [{"role": "user", "content": "سلام نوا"}]
CLOUD_TOKEN = "x" * 40


class HybridRouterTests(unittest.TestCase):
    def test_local_url_must_be_loopback_http(self):
        self.assertTrue(_is_loopback_url("http://127.0.0.1:11434"))
        self.assertTrue(_is_loopback_url("http://localhost:11434"))
        self.assertFalse(_is_loopback_url("http://192.168.1.10:11434"))
        self.assertFalse(_is_loopback_url("https://example.com"))

    def test_cloud_url_requires_https(self):
        self.assertTrue(_is_cloud_url("https://nova.example/v1/chat"))
        self.assertFalse(_is_cloud_url("http://nova.example/v1/chat"))
        self.assertFalse(_is_cloud_url("https://user:pass@nova.example/chat"))

    @patch("desktop.nova_ai_router._local_chat")
    def test_local_first_prefers_ollama(self, local):
        local.return_value = ChatResult("پاسخ محلی", "ollama", "model-x")
        result = chat(MESSAGES, mode="local_first", local_model="model-x")
        self.assertEqual(result.provider, "ollama")
        local.assert_called_once()

    @patch("desktop.nova_ai_router._cloud_chat")
    @patch("desktop.nova_ai_router._local_chat")
    def test_local_failure_does_not_fallback_by_default(self, local, cloud):
        local.side_effect = NovaAIError("local unavailable")
        with self.assertRaises(NovaAIError):
            chat(MESSAGES, mode="local_first", local_model="model-x")
        cloud.assert_not_called()

    @patch("desktop.nova_ai_router._cloud_chat")
    @patch("desktop.nova_ai_router._local_chat")
    def test_cloud_fallback_requires_explicit_opt_in(self, local, cloud):
        local.side_effect = NovaAIError("local unavailable")
        cloud.return_value = ChatResult("پاسخ ابری", "cloud", "model-y")
        result = chat(
            MESSAGES,
            mode="local_first",
            allow_cloud_fallback=True,
            local_model="model-x",
            cloud_endpoint="https://nova.example/v1/chat",
            cloud_token=CLOUD_TOKEN,
        )
        self.assertEqual(result.provider, "cloud")
        cloud.assert_called_once()

    @patch("desktop.nova_ai_router._local_chat")
    def test_local_only_never_uses_cloud(self, local):
        local.return_value = ChatResult("پاسخ محلی", "ollama", "model-x")
        result = chat(
            MESSAGES,
            mode="local_only",
            local_model="model-x",
            cloud_endpoint="https://nova.example/v1/chat",
            cloud_token=CLOUD_TOKEN,
        )
        self.assertEqual(result.provider, "ollama")

    def test_rejects_invalid_messages_before_network(self):
        with self.assertRaises(NovaAIError):
            chat([{"role": "tool", "content": "bad"}], mode="local_only")

    def test_cloud_requires_long_runtime_token(self):
        with self.assertRaises(NovaAIError):
            chat(
                MESSAGES,
                mode="cloud_only",
                cloud_endpoint="https://nova.example/v1/chat",
                cloud_token="short",
            )


if __name__ == "__main__":
    unittest.main()


    def test_cloud_url_rejects_query_strings(self):
        from desktop.nova_ai_router import _is_cloud_url
        self.assertFalse(_is_cloud_url("https://nova.example/v1/chat?token=leak"))

    def test_cloud_url_rejects_invalid_port(self):
        from desktop.nova_ai_router import _is_cloud_url
        self.assertFalse(_is_cloud_url("https://nova.example:99999/v1/chat"))

    @patch("desktop.nova_ai_router._cloud_chat")
    def test_cloud_token_rejects_whitespace(self, cloud):
        with self.assertRaises(NovaAIError):
            chat(
                MESSAGES,
                mode="cloud_only",
                cloud_endpoint="https://nova.example/v1/chat",
                cloud_token="x" * 30 + " " + "x" * 10,
            )
        cloud.assert_not_called()
