"""Tests for autofill helpers: form field extraction + safe profile bounding."""
import json

import pytest

import services.autofill as autofill
from services.autofill import (
    extract_form_fields,
    fetch_form_fields,
    _truncate_strings,
    bounded_applicant_json,
    build_mapping_prompt,
    MAX_FIELD_CHARS,
)

STATIC_FORM = '<form><input name="email" type="text"></form>'
RENDERED_FORM = '<form><input name="dynamic_field" type="text"></form>'
EMPTY_PAGE = '<div id="root"></div>'  # JS-rendered SPA shell, no server-side form


class TestBoundedApplicantJson:
    def test_output_is_always_valid_json(self):
        applicant = {"resume": {"summary": "x" * 5000, "skills": ["Python"]}}
        out = bounded_applicant_json(applicant)
        # Must round-trip — physical truncation of a dumped string would break this.
        parsed = json.loads(out)
        assert parsed["resume"]["skills"] == ["Python"]

    def test_long_string_values_are_capped(self):
        applicant = {"profile": {"bio": "a" * 5000}}
        parsed = json.loads(bounded_applicant_json(applicant))
        assert len(parsed["profile"]["bio"]) == MAX_FIELD_CHARS

    def test_short_values_unchanged(self):
        applicant = {"profile": {"name": "Alice", "phone": "123"}}
        parsed = json.loads(bounded_applicant_json(applicant))
        assert parsed["profile"]["name"] == "Alice"
        assert parsed["profile"]["phone"] == "123"

    def test_nested_lists_and_dicts_truncated(self):
        applicant = {"resume": {"experience": [{"description": "d" * 5000}]}}
        parsed = json.loads(bounded_applicant_json(applicant))
        assert len(parsed["resume"]["experience"][0]["description"]) == MAX_FIELD_CHARS


class TestTruncateStringsImmutability:
    def test_does_not_mutate_input(self):
        original = {"a": ["x" * 5000]}
        snapshot = {"a": ["x" * 5000]}
        _truncate_strings(original)
        assert original == snapshot


class TestBuildMappingPrompt:
    def test_contains_fields_and_applicant_data(self):
        prompt = build_mapping_prompt(
            [{"name": "email", "label": "Email", "type": "input"}],
            {"profile": {"name": "Alice"}},
        )
        assert '"email"' in prompt
        assert "Alice" in prompt

    def test_malicious_field_label_is_not_expanded_as_placeholder(self):
        # A field label literally containing the other placeholder token must appear
        # verbatim, never triggering substitution of the applicant data into it.
        prompt = build_mapping_prompt(
            [{"name": "x", "label": "{profile_json}", "type": "input"}],
            {"profile": {"secret": "TOP_SECRET"}},
        )
        # The label is preserved as text; applicant data appears exactly once
        # (in the Applicant data section), not injected into the label position.
        assert "{profile_json}" in prompt
        assert prompt.count("TOP_SECRET") == 1


class TestFetchFormFieldsFallback:
    @pytest.mark.asyncio
    async def test_uses_static_html_when_fields_present(self, monkeypatch):
        rendered_called = {"n": 0}

        async def fake_static(url):
            return STATIC_FORM

        async def fake_render(url):
            rendered_called["n"] += 1
            return RENDERED_FORM

        monkeypatch.setattr(autofill, "_fetch_static_html", fake_static)
        monkeypatch.setattr(autofill, "_render_dynamic_html", fake_render)

        fields = await fetch_form_fields("http://x")
        assert [f["name"] for f in fields] == ["email"]
        assert rendered_called["n"] == 0  # browser fallback must be skipped

    @pytest.mark.asyncio
    async def test_falls_back_to_render_when_static_has_no_fields(self, monkeypatch):
        async def fake_static(url):
            return EMPTY_PAGE

        async def fake_render(url):
            return RENDERED_FORM

        monkeypatch.setattr(autofill, "_fetch_static_html", fake_static)
        monkeypatch.setattr(autofill, "_render_dynamic_html", fake_render)

        fields = await fetch_form_fields("http://x")
        assert [f["name"] for f in fields] == ["dynamic_field"]

    @pytest.mark.asyncio
    async def test_returns_empty_when_render_unavailable(self, monkeypatch):
        async def fake_static(url):
            return EMPTY_PAGE

        async def fake_render(url):
            raise RuntimeError("playwright not installed")

        monkeypatch.setattr(autofill, "_fetch_static_html", fake_static)
        monkeypatch.setattr(autofill, "_render_dynamic_html", fake_render)

        fields = await fetch_form_fields("http://x")
        assert fields == []


class TestExtractFormFields:
    def test_extracts_input_with_label(self):
        html = '<form><label for="fn">First Name</label><input id="fn" name="first_name" type="text"></form>'
        fields = extract_form_fields(html)
        assert len(fields) == 1
        assert fields[0]["name"] == "first_name"
        assert fields[0]["label"] == "First Name"

    def test_skips_hidden_and_submit(self):
        html = '<input type="hidden" name="csrf"><input type="submit" name="go"><input type="text" name="email">'
        fields = extract_form_fields(html)
        names = {f["name"] for f in fields}
        assert names == {"email"}

    def test_textarea_and_select(self):
        html = (
            '<textarea name="cover" placeholder="Why us?"></textarea>'
            '<select name="country"><option value="US">US</option><option value="CN">CN</option></select>'
        )
        fields = extract_form_fields(html)
        by_name = {f["name"]: f for f in fields}
        assert by_name["cover"]["type"] == "textarea"
        assert by_name["country"]["options"] == ["US", "CN"]
