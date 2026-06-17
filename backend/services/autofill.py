"""Application-form autofill: parse form fields from a page and draft values.

Fetches an application page, extracts its form fields (inputs, selects,
textareas with their labels), then asks the LLM to map the user's profile
and resume onto those fields. Returns a field->value mapping the frontend
renders with copy buttons and an autofill bookmarklet.
"""
import json
from html.parser import HTMLParser

from services.ai_agent import stream_chat
from services.json_utils import extract_json
from services.job_url_analyzer import FETCH_TIMEOUT_SECONDS, USER_AGENT

import httpx

MAX_FIELDS = 40
# Per-string cap applied to every profile/resume value before serialization.
# Bounds prompt size without ever producing malformed JSON.
MAX_FIELD_CHARS = 600


def _truncate_strings(obj: object, cap: int = MAX_FIELD_CHARS) -> object:
    """Return a copy of ``obj`` with every string value capped at ``cap`` chars.

    Truncating values (not the serialized output) keeps the result valid JSON.
    Pure / non-mutating, per the project's immutability rule.
    """
    if isinstance(obj, str):
        return obj[:cap]
    if isinstance(obj, list):
        return [_truncate_strings(item, cap) for item in obj]
    if isinstance(obj, dict):
        return {key: _truncate_strings(value, cap) for key, value in obj.items()}
    return obj


def bounded_applicant_json(applicant: dict) -> str:
    """Serialize applicant data with per-field length bounds. Always valid JSON."""
    return json.dumps(_truncate_strings(applicant), ensure_ascii=False)

# Header/middle are concatenated around the JSON blobs rather than substituted, so
# attacker-controlled field labels (the form page is untrusted) can't smuggle a
# placeholder token that a later .replace would expand.
MAPPING_PROMPT_HEADER = """You are an application-form autofill assistant. Below are (1) form fields detected
on a job application page and (2) the applicant's profile and resume data.

For each form field, draft the value the applicant should enter, using ONLY facts from
the profile/resume. For free-text questions (e.g. "Why do you want to work here?"),
write a concise 2-3 sentence draft in the same language as the field label.
If no reasonable value exists, use an empty string.

Return ONLY a JSON array, no markdown fences:
[{"name": string, "label": string, "value": string}]

Form fields:
"""

MAPPING_PROMPT_MID = "\n\nApplicant data:\n"


def build_mapping_prompt(fields: list[dict], applicant: dict) -> str:
    """Assemble the autofill mapping prompt by concatenation (injection-safe)."""
    return (
        MAPPING_PROMPT_HEADER
        + json.dumps(fields, ensure_ascii=False)
        + MAPPING_PROMPT_MID
        + bounded_applicant_json(applicant)
    )


class _FormFieldParser(HTMLParser):
    """Collects input/select/textarea fields and associates <label> text."""

    INPUT_SKIP_TYPES = {"hidden", "submit", "button", "image", "reset", "checkbox"}

    def __init__(self) -> None:
        super().__init__()
        self.fields: list[dict] = []
        self.labels_by_for: dict[str, str] = {}
        self._current_label_for: str | None = None
        self._label_chunks: list[str] = []
        self._in_select: dict | None = None
        self._in_textarea: dict | None = None

    def handle_starttag(self, tag: str, attrs: list) -> None:
        attr = dict(attrs)
        if tag == "label":
            self._current_label_for = attr.get("for")
            self._label_chunks = []
        elif tag == "input":
            input_type = (attr.get("type") or "text").lower()
            if input_type in self.INPUT_SKIP_TYPES:
                return
            self.fields.append({
                "tag": "input",
                "type": input_type,
                "name": attr.get("name") or attr.get("id") or "",
                "id": attr.get("id") or "",
                "label": attr.get("placeholder") or attr.get("aria-label") or "",
            })
        elif tag == "select":
            self._in_select = {
                "tag": "select",
                "type": "select",
                "name": attr.get("name") or attr.get("id") or "",
                "id": attr.get("id") or "",
                "label": attr.get("aria-label") or "",
                "options": [],
            }
        elif tag == "option" and self._in_select is not None:
            self._in_select["options"].append(attr.get("value") or "")
        elif tag == "textarea":
            self._in_textarea = {
                "tag": "textarea",
                "type": "textarea",
                "name": attr.get("name") or attr.get("id") or "",
                "id": attr.get("id") or "",
                "label": attr.get("placeholder") or attr.get("aria-label") or "",
            }

    def handle_endtag(self, tag: str) -> None:
        if tag == "label":
            text = " ".join(self._label_chunks).strip()
            if self._current_label_for and text:
                self.labels_by_for[self._current_label_for] = text
            self._current_label_for = None
        elif tag == "select" and self._in_select is not None:
            self.fields.append(self._in_select)
            self._in_select = None
        elif tag == "textarea" and self._in_textarea is not None:
            self.fields.append(self._in_textarea)
            self._in_textarea = None

    def handle_data(self, data: str) -> None:
        if self._current_label_for is not None and data.strip():
            self._label_chunks.append(data.strip())


def extract_form_fields(html: str) -> list[dict]:
    parser = _FormFieldParser()
    try:
        parser.feed(html)
    except Exception:
        pass

    fields = []
    for field in parser.fields:
        label = parser.labels_by_for.get(field.get("id", "")) or field.get("label") or field.get("name", "")
        if not (field.get("name") or field.get("id")):
            continue
        fields.append({
            "name": field.get("name") or field.get("id"),
            "type": field["type"],
            "label": label[:200],
            **({"options": field["options"][:20]} if field.get("options") else {}),
        })
    return fields[:MAX_FIELDS]


RENDER_TIMEOUT_MS = 15000


async def _fetch_static_html(url: str) -> str:
    """Fetch raw server-rendered HTML (fast path)."""
    async with httpx.AsyncClient(
        timeout=FETCH_TIMEOUT_SECONDS,
        follow_redirects=True,
        headers={"User-Agent": USER_AGENT},
    ) as client:
        response = await client.get(url)
        response.raise_for_status()
        return response.text


async def _render_dynamic_html(url: str) -> str:
    """Render a JS-driven page with a headless browser and return its DOM HTML.

    Imported lazily so the dependency (and its browser binary) is only required
    when the static fast path finds no form fields.
    """
    from playwright.async_api import async_playwright

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        try:
            page = await browser.new_page(user_agent=USER_AGENT)
            await page.goto(url, wait_until="networkidle", timeout=RENDER_TIMEOUT_MS)
            return await page.content()
        finally:
            await browser.close()


async def fetch_form_fields(url: str) -> list[dict]:
    """Extract form fields, falling back to browser rendering for SPA pages.

    Most postings are server-rendered, so we try static HTML first. When that
    yields nothing (e.g. Workday/Greenhouse render the form client-side), we
    render the page with a headless browser. If rendering is unavailable, we
    degrade to an empty list rather than failing the request.
    """
    static_html = await _fetch_static_html(url)
    fields = extract_form_fields(static_html)
    if fields:
        return fields

    try:
        rendered_html = await _render_dynamic_html(url)
    except Exception:
        return []
    return extract_form_fields(rendered_html)


async def generate_autofill(url: str, profile: dict, resume: dict | None) -> list[dict]:
    """Returns [{name, label, value}] for the form at `url`. Raises ValueError on failure."""
    try:
        fields = await fetch_form_fields(url)
    except httpx.HTTPError as exc:
        raise ValueError(f"Failed to fetch URL: {exc}") from exc

    if not fields:
        return []

    applicant = {"profile": profile}
    if resume:
        applicant["resume"] = resume

    prompt = build_mapping_prompt(fields, applicant)

    full_response = ""
    async for token in stream_chat([{"role": "user", "content": prompt}]):
        full_response += token

    mappings = extract_json(full_response, kind="array")
    if mappings is None:
        raise ValueError("AI did not return structured data")

    valid_names = {f["name"] for f in fields}
    labels_by_name = {f["name"]: f["label"] for f in fields}
    results = []
    for item in mappings:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "")
        if name not in valid_names:
            continue
        results.append({
            "name": name,
            "label": str(item.get("label") or labels_by_name.get(name, name))[:200],
            "value": str(item.get("value") or ""),
        })
    return results
