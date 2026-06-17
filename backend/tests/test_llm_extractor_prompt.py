"""Tests for injection-safe extraction prompt construction."""
from services.llm_extractor import build_extract_prompt, MAX_RESUME_CHARS


class TestBuildExtractPrompt:
    def test_includes_resume_text_verbatim(self):
        prompt = build_extract_prompt("Jane Doe, Python engineer")
        assert "Jane Doe, Python engineer" in prompt

    def test_placeholder_token_in_resume_is_not_substituted(self):
        # A resume literally containing the old placeholder must be preserved as-is,
        # not trigger any replacement.
        resume = "I once wrote {resume_text} in a template."
        prompt = build_extract_prompt(resume)
        assert resume in prompt

    def test_includes_extraction_rules(self):
        prompt = build_extract_prompt("anything")
        assert "resume parser" in prompt.lower()

    def test_truncates_to_max_chars(self):
        long_resume = "x" * (MAX_RESUME_CHARS + 500)
        prompt = build_extract_prompt(long_resume)
        # The embedded resume portion is capped, so total excludes the extra 500.
        assert "x" * MAX_RESUME_CHARS in prompt
        assert "x" * (MAX_RESUME_CHARS + 1) not in prompt
