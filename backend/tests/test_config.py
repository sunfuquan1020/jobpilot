"""Tests for configurable CORS origins."""
import main


class TestGetCorsOrigins:
    def test_default_is_localhost_3000(self, monkeypatch):
        monkeypatch.delenv("CORS_ORIGINS", raising=False)
        assert main.get_cors_origins() == ["http://localhost:3000"]

    def test_single_origin_from_env(self, monkeypatch):
        monkeypatch.setenv("CORS_ORIGINS", "https://app.example.com")
        assert main.get_cors_origins() == ["https://app.example.com"]

    def test_comma_separated_origins_are_split_and_trimmed(self, monkeypatch):
        monkeypatch.setenv("CORS_ORIGINS", "https://a.com, https://b.com ,https://c.com")
        assert main.get_cors_origins() == [
            "https://a.com",
            "https://b.com",
            "https://c.com",
        ]

    def test_blank_entries_are_dropped(self, monkeypatch):
        monkeypatch.setenv("CORS_ORIGINS", "https://a.com,,")
        assert main.get_cors_origins() == ["https://a.com"]
