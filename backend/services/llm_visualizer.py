"""LLM-based skill assessment for resume visualization.

Asks the model to rate each skill's proficiency level and importance weight
based on evidence in the resume text (how it was used, for how long, with
what outcomes). Returns None on failure so callers fall back to heuristics.
"""
import json
import re

from services.ai_agent import stream_chat

MAX_RESUME_CHARS = 8000
LEVEL_NAMES = ["Beginner", "Lower-Intermediate", "Intermediate", "Upper-Intermediate", "Advanced"]

ASSESS_PROMPT = """You are a resume analyst. Assess the candidate's proficiency in each skill below,
based ONLY on evidence in the resume text (duration of use, depth of projects, responsibilities, outcomes).

For each skill return:
- "level": integer 0-4 (0=Beginner, 1=Lower-Intermediate, 2=Intermediate, 3=Upper-Intermediate, 4=Advanced).
  Be conservative: rate 3-4 only with strong evidence (years of use, major projects, leadership of that area).
- "weight": integer 10-100, how central this skill is to the candidate's experience
  (frequency and importance across their education and jobs).
- "category": one of "language" | "framework" | "data" | "cloud" | "tool" | "domain"

Skills to assess: {skills_json}

Return ONLY a JSON array, no markdown fences:
[{"name": string, "level": int, "weight": int, "category": string}]

Resume text:
---
{resume_text}
---"""

VALID_CATEGORIES = {"language", "framework", "data", "cloud", "tool", "domain"}


def _clamp(value: object, low: int, high: int, default: int) -> int:
    try:
        return max(low, min(high, int(value)))  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return default


async def assess_skills_with_llm(raw_text: str, skills: list[str]) -> list[dict] | None:
    """Returns [{name, level_index, level, weight, category}] or None on failure."""
    if not raw_text.strip() or not skills:
        return None

    prompt = (
        ASSESS_PROMPT
        .replace("{skills_json}", json.dumps(skills, ensure_ascii=False))
        .replace("{resume_text}", raw_text[:MAX_RESUME_CHARS])
    )
    try:
        full_response = ""
        async for token in stream_chat([{"role": "user", "content": prompt}]):
            full_response += token
    except Exception:
        return None

    match = re.search(r"\[.*\]", full_response, re.DOTALL)
    if not match:
        return None
    try:
        items = json.loads(match.group(0))
    except json.JSONDecodeError:
        return None
    if not isinstance(items, list):
        return None

    skills_lower = {s.lower(): s for s in skills}
    results = []
    for item in items:
        if not isinstance(item, dict):
            continue
        name = skills_lower.get(str(item.get("name") or "").lower())
        if not name:
            continue
        level_index = _clamp(item.get("level"), 0, 4, 2)
        category = item.get("category")
        results.append({
            "name": name,
            "level_index": level_index,
            "level": LEVEL_NAMES[level_index],
            "weight": _clamp(item.get("weight"), 10, 100, 30),
            "category": category if category in VALID_CATEGORIES else "tool",
        })

    return results if results else None
