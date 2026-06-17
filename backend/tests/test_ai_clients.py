"""Tests for cached AI SDK clients (reuse across calls, refresh on key change)."""
from services.ai_agent import _anthropic_client, _openai_client


class TestAnthropicClientCache:
    def test_same_key_returns_same_instance(self):
        assert _anthropic_client("key-a") is _anthropic_client("key-a")

    def test_different_key_returns_new_instance(self):
        assert _anthropic_client("key-a") is not _anthropic_client("key-b")


class TestOpenAIClientCache:
    def test_same_key_returns_same_instance(self):
        assert _openai_client("key-a") is _openai_client("key-a")

    def test_different_key_returns_new_instance(self):
        assert _openai_client("key-a") is not _openai_client("key-b")
