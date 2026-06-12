"""LLM-based structured resume extraction.

Replaces keyword/heuristic parsing with model extraction, then validates
extracted skills against the raw text to eliminate hallucinated entries
(e.g. "Rust" matched from "trust"). Falls back to None on any failure so
callers can degrade to the heuristic parser.
"""
import json
import re

from services.ai_agent import stream_chat

MAX_RESUME_CHARS = 8000

EXTRACT_PROMPT = """You are a resume parser. Extract structured data from the resume text below.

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
{resume_text}
---"""


def _skill_in_text(skill: str, text_lower: str) -> bool:
    """Word-boundary check so 'Rust' does not match 'trust', 'Go' not 'Google'."""
    pattern = r"(?<![A-Za-z0-9+#.])" + re.escape(skill.lower()) + r"(?![A-Za-z0-9])"
    return re.search(pattern, text_lower) is not None


def validate_skills(skills: list[str], raw_text: str) -> list[str]:
    """Keep only skills that literally appear in the resume text."""
    text_lower = raw_text.lower()
    validated = [s for s in skills if isinstance(s, str) and s.strip() and _skill_in_text(s.strip(), text_lower)]
    return list(dict.fromkeys(validated))


def _extract_json(response: str) -> dict | None:
    match = re.search(r"\{.*\}", response, re.DOTALL)
    if not match:
        return None
    try:
        data = json.loads(match.group(0))
    except json.JSONDecodeError:
        return None
    return data if isinstance(data, dict) else None


def _sanitize_entries(entries: object, required_key: str) -> list[dict]:
    if not isinstance(entries, list):
        return []
    return [e for e in entries if isinstance(e, dict) and e.get(required_key)]


async def extract_resume_with_llm(raw_text: str) -> dict | None:
    """Returns parsed resume dict, or None if the LLM is unavailable/unusable."""
    if not raw_text.strip():
        return None

    prompt = EXTRACT_PROMPT.replace("{resume_text}", raw_text[:MAX_RESUME_CHARS])
    try:
        full_response = ""
        async for token in stream_chat([{"role": "user", "content": prompt}]):
            full_response += token
    except Exception:
        return None

    data = _extract_json(full_response)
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
