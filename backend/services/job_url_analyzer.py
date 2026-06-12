"""Fetch a job posting URL and extract structured fields with the LLM."""
import json
import re
from html.parser import HTMLParser

import httpx

from services.ai_agent import stream_chat

MAX_PAGE_CHARS = 9000
FETCH_TIMEOUT_SECONDS = 20

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)

ANALYZE_PROMPT = """You are a job posting analyzer. Extract structured data from the page text below.

Rules:
- Extract only information present in the text. Use null when unknown.
- "skills" lists the concrete skills/technologies required, max 15.
- "requirements" is a concise plain-text summary (bullet style, one per line) of the key requirements.
- salary numbers are yearly USD integers if stated, else null.
- Return ONLY a JSON object, no markdown fences:
{
  "title": string,
  "company": string,
  "location": string|null,
  "job_type": "Full-time"|"Part-time"|"Contract"|"Internship"|null,
  "experience_level": "Entry"|"Mid-level"|"Senior"|null,
  "salary_min": int|null,
  "salary_max": int|null,
  "remote": bool,
  "h1b_sponsor": bool,
  "description": string,
  "requirements": string|null,
  "skills": [string]
}

Page text:
---
{page_text}
---"""


class _TextExtractor(HTMLParser):
    SKIP_TAGS = {"script", "style", "noscript", "svg", "head"}

    def __init__(self) -> None:
        super().__init__()
        self._skip_depth = 0
        self.chunks: list[str] = []

    def handle_starttag(self, tag: str, attrs: list) -> None:
        if tag in self.SKIP_TAGS:
            self._skip_depth += 1

    def handle_endtag(self, tag: str) -> None:
        if tag in self.SKIP_TAGS and self._skip_depth > 0:
            self._skip_depth -= 1

    def handle_data(self, data: str) -> None:
        if self._skip_depth == 0 and data.strip():
            self.chunks.append(data.strip())


def html_to_text(html: str) -> str:
    parser = _TextExtractor()
    try:
        parser.feed(html)
    except Exception:
        pass
    text = "\n".join(parser.chunks)
    return re.sub(r"\n{3,}", "\n\n", text)


async def fetch_page_text(url: str) -> str:
    async with httpx.AsyncClient(
        timeout=FETCH_TIMEOUT_SECONDS,
        follow_redirects=True,
        headers={"User-Agent": USER_AGENT},
    ) as client:
        response = await client.get(url)
        response.raise_for_status()
        return html_to_text(response.text)


async def analyze_job_url(url: str) -> dict:
    """Fetch + LLM-extract a job posting. Raises ValueError with a reason on failure."""
    try:
        page_text = await fetch_page_text(url)
    except httpx.HTTPError as exc:
        raise ValueError(f"Failed to fetch URL: {exc}") from exc

    if len(page_text.strip()) < 100:
        raise ValueError("Page has too little text to analyze (may require login or JavaScript)")

    prompt = ANALYZE_PROMPT.replace("{page_text}", page_text[:MAX_PAGE_CHARS])
    full_response = ""
    async for token in stream_chat([{"role": "user", "content": prompt}]):
        full_response += token

    match = re.search(r"\{.*\}", full_response, re.DOTALL)
    if not match:
        raise ValueError("AI did not return structured data")
    try:
        data = json.loads(match.group(0))
    except json.JSONDecodeError as exc:
        raise ValueError("AI returned invalid JSON") from exc

    if not data.get("title") or not data.get("company"):
        raise ValueError("Could not identify job title/company on the page")

    return {
        "title": str(data["title"])[:200],
        "company": str(data["company"])[:200],
        "location": str(data.get("location") or "Unknown")[:200],
        "job_type": data.get("job_type") or "Full-time",
        "experience_level": data.get("experience_level") or "Mid-level",
        "salary_min": data.get("salary_min"),
        "salary_max": data.get("salary_max"),
        "remote": bool(data.get("remote")),
        "h1b_sponsor": bool(data.get("h1b_sponsor")),
        "description": str(data.get("description") or "")[:5000],
        "requirements": (str(data["requirements"])[:5000] if data.get("requirements") else None),
        "skills": [str(s)[:50] for s in (data.get("skills") or []) if isinstance(s, str)][:15],
    }
