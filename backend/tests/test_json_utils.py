"""Tests for robust JSON extraction from noisy LLM output."""
from services.json_utils import extract_json


class TestExtractObject:
    def test_pure_json_object(self):
        assert extract_json('{"name": "Alice"}') == {"name": "Alice"}

    def test_object_with_markdown_fence(self):
        text = '```json\n{"name": "Bob", "age": 3}\n```'
        assert extract_json(text) == {"name": "Bob", "age": 3}

    def test_object_with_leading_prose(self):
        text = 'Here is the result:\n{"ok": true}'
        assert extract_json(text) == {"ok": True}

    def test_leading_text_with_stray_braces(self):
        # A non-JSON brace group before the real object must be skipped, not parsed.
        text = "Replace {placeholder} then use: {\"value\": 42}"
        assert extract_json(text) == {"value": 42}

    def test_trailing_prose_ignored(self):
        text = '{"a": 1} -- hope this helps!'
        assert extract_json(text) == {"a": 1}

    def test_braces_inside_strings_not_miscounted(self):
        text = '{"expr": "if (x) {y}", "n": 1}'
        assert extract_json(text) == {"expr": "if (x) {y}", "n": 1}

    def test_nested_object(self):
        text = 'noise {"outer": {"inner": [1, 2]}} noise'
        assert extract_json(text) == {"outer": {"inner": [1, 2]}}

    def test_returns_none_when_no_object(self):
        assert extract_json("no json here") is None

    def test_returns_none_on_malformed(self):
        assert extract_json("{not valid json at all") is None

    def test_empty_input(self):
        assert extract_json("") is None

    def test_array_when_object_expected_returns_none(self):
        assert extract_json("[1, 2, 3]", kind="object") is None


class TestExtractArray:
    def test_pure_json_array(self):
        assert extract_json('[{"a": 1}, {"b": 2}]', kind="array") == [{"a": 1}, {"b": 2}]

    def test_array_with_fence_and_prose(self):
        text = 'Sure:\n```json\n[1, 2, 3]\n```'
        assert extract_json(text, kind="array") == [1, 2, 3]

    def test_returns_none_when_no_array(self):
        assert extract_json('{"a": 1}', kind="array") is None
