"""Tests for validate_skills: relaxed matching that still blocks hallucinations."""
from services.llm_extractor import validate_skills


class TestKeepsLiterallyPresentSkills:
    def test_exact_match(self):
        assert validate_skills(["Python"], "Experienced Python developer") == ["Python"]

    def test_dotted_skill_present_verbatim(self):
        assert validate_skills(["React.js"], "built UIs with React.js") == ["React.js"]

    def test_multiword_skill(self):
        assert validate_skills(["Machine Learning"], "machine learning models") == [
            "Machine Learning"
        ]


class TestRelaxedNormalization:
    def test_dotted_variant_matches_bare_token(self):
        # Resume says "React"; LLM normalized to "React.js" — must still be kept.
        assert validate_skills(["React.js"], "experienced in React") == ["React.js"]

    def test_nodejs_matches_node(self):
        assert validate_skills(["Node.js"], "built backend APIs with Node") == ["Node.js"]

    def test_bare_matches_dotted_in_text(self):
        # Reverse direction still works: skill "React", text "React.js".
        assert validate_skills(["React"], "React.js single page apps") == ["React"]


class TestBlocksHallucinations:
    def test_rust_not_matched_from_trust(self):
        assert validate_skills(["Rust"], "I trust the process") == []

    def test_go_not_matched_from_google(self):
        assert validate_skills(["Go"], "used Google Cloud Platform") == []

    def test_java_not_matched_from_javascript(self):
        assert validate_skills(["Java"], "JavaScript and TypeScript only") == []

    def test_unrelated_skill_dropped(self):
        assert validate_skills(["Kubernetes"], "Python and SQL experience") == []


class TestHousekeeping:
    def test_deduplicates_preserving_order(self):
        result = validate_skills(["Python", "SQL", "Python"], "Python SQL Python")
        assert result == ["Python", "SQL"]

    def test_ignores_blank_and_non_strings(self):
        assert validate_skills(["", "  ", None, "Python"], "Python dev") == ["Python"]
