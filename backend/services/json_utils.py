"""Robust JSON extraction from noisy LLM output.

LLMs often wrap JSON in markdown fences or prose, and may emit stray braces in
the surrounding text. A greedy ``re.search(r"\\{.*\\}")`` mis-handles these: it
can grab a non-JSON brace group or span across multiple objects. This scanner
instead walks each candidate opening bracket and uses ``json.JSONDecoder`` to
parse the first well-formed value of the requested kind, ignoring trailing text.
"""
import json

_OPEN_CHAR = {"object": "{", "array": "["}
_EXPECTED_TYPE = {"object": dict, "array": list}

_decoder = json.JSONDecoder()


def extract_json(text: str, kind: str = "object") -> dict | list | None:
    """Return the first valid JSON ``object``/``array`` embedded in ``text``.

    Returns None when no well-formed value of the requested kind is present.
    Braces inside JSON string literals are handled correctly by the decoder.
    """
    if not text:
        return None
    open_char = _OPEN_CHAR[kind]
    expected = _EXPECTED_TYPE[kind]

    idx = text.find(open_char)
    while idx != -1:
        try:
            value, _ = _decoder.raw_decode(text[idx:])
        except json.JSONDecodeError:
            value = None
        if isinstance(value, expected):
            return value
        idx = text.find(open_char, idx + 1)
    return None
