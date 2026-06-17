"""Tests for autofill helpers: form field extraction + safe profile bounding."""
import json

from services.autofill import (
    extract_form_fields,
    _truncate_strings,
    bounded_applicant_json,
    build_mapping_prompt,
    MAX_FIELD_CHARS,
)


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
