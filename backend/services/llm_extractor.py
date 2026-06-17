"""LLM-based structured resume extraction.

Replaces keyword/heuristic parsing with model extraction, then validates
extracted skills against the raw text to eliminate hallucinated entries
(e.g. "Rust" matched from "trust"). Falls back to None on any failure so
callers can degrade to the heuristic parser.
"""
import re

from services.ai_agent import stream_chat
from services.json_utils import extract_json

MAX_RESUME_CHARS = 8000

# Split into header/footer so the resume text is concatenated, never substituted.
# String substitution (.replace/.format) would mis-handle a resume that happens to
# contain the placeholder token or stray braces.
EXTRACT_PROMPT_HEADER = """You are a resume parser. Extract structured data from the resume text below.

Rules:
- Only extract skills that are EXPLICITLY mentioned in the resume. Never guess or infer.
- Keep the original language of the resume for names, schools, companies and descriptions.
- Use null for unknown fields. Months are 1-12 integers.
- Return ONLY a JSON object, no markdown fences, with this exact shape:
{
  "name": string|null,
  "email": string|null,
  "phone": string|null,
  "location": string|null,
  "summary": string|null,
  "skills": [string],
  "education": [{"school": string, "degree": string|null, "field": string|null,
                 "start_year": int|null, "start_month": int|null,
                 "end_year": int|null, "end_month": int|null}],
  "experience": [{"company": string, "title": string,
                  "start_year": int|null, "start_month": int|null,
                  "end_year": int|null, "end_month": int|null,
                  "is_current": bool, "description": string|null,
                  "type": "work"|"internship"|"project"}]
}

Resume text:
---
"""

EXTRACT_PROMPT_FOOTER = "\n---"


def build_extract_prompt(raw_text: str) -> str:
    """Assemble the extraction prompt by concatenation (injection-safe)."""
    return EXTRACT_PROMPT_HEADER + raw_text[:MAX_RESUME_CHARS] + EXTRACT_PROMPT_FOOTER


MIN_CORE_TOKEN_LEN = 3


def _word_match(term: str, text_lower: str) -> bool:
    """Word-boundary membership so 'Rust' does not match 'trust', 'Go' not 'Google'."""
    pattern = r"(?<![A-Za-z0-9+#.])" + re.escape(term) + r"(?![A-Za-z0-9])"
    return re.search(pattern, text_lower) is not None


def _skill_in_text(skill: str, text_lower: str) -> bool:
    """True if the skill appears in the text, tolerating suffix-style normalization.

    Primary check is the full word-boundary match. As a fallback we accept the
    skill's longest alphanumeric token (e.g. 'react' from 'React.js', 'node' from
    'Node.js'), which still goes through the same boundary check so hallucinations
    like 'Rust'->'trust' or 'Java'->'JavaScript' stay blocked.
    """
    skill_lower = skill.lower()
    if _word_match(skill_lower, text_lower):
        return True
    tokens = [t for t in re.split(r"[^a-z0-9]+", skill_lower) if len(t) >= MIN_CORE_TOKEN_LEN]
    if not tokens:
        return False
    core = max(tokens, key=len)
    return core != skill_lower and _word_match(core, text_lower)


def validate_skills(skills: list[str], raw_text: str) -> list[str]:
    """Keep only skills that literally appear in the resume text."""
    text_lower = raw_text.lower()
    validated = [s for s in skills if isinstance(s, str) and s.strip() and _skill_in_text(s.strip(), text_lower)]
    return list(dict.fromkeys(validated))


def _sanitize_entries(entries: object, required_key: str) -> list[dict]:
    if not isinstance(entries, list):
        return []
    return [e for e in entries if isinstance(e, dict) and e.get(required_key)]


async def extract_resume_with_llm(raw_text: str) -> dict | None:
    """Returns parsed resume dict, or None if the LLM is unavailable/unusable."""
    if not raw_text.strip():
        return None

    prompt = build_extract_prompt(raw_text)
    try:
        full_response = ""
        async for token in stream_chat([{"role": "user", "content": prompt}]):
            full_response += token
    except Exception:
        return None

    data = extract_json(full_response, kind="object")
    if data is None:
        return None

    skills = data.get("skills") or []
    return {
        "name": data.get("name"),
        "email": data.get("email"),
        "phone": data.get("phone"),
        "location": data.get("location"),
        "summary": data.get("summary"),
        "skills": validate_skills(skills, raw_text),
        "education": _sanitize_entries(data.get("education"), "school"),
        "experience": _sanitize_entries(data.get("experience"), "company"),
    }
