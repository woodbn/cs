"""Unicode-aware tokenization and lightweight normalization."""

from __future__ import annotations

import re
import unicodedata

TOKEN = re.compile(r"[^\W_]+(?:['’-][^\W_]+)*", re.UNICODE)
STOP_WORDS = frozenset(
    "a an and are as at be by for from has have in is it of on or our the their to was were will with".split()
)

def normalize(value: str) -> str:
    return unicodedata.normalize("NFKC", value).casefold()

def tokens(text: str, *, remove_stops: bool = False) -> list[str]:
    terms = [normalize(m.group()) for m in TOKEN.finditer(text)]
    return [term for term in terms if term not in STOP_WORDS] if remove_stops else terms

def positions(text: str) -> dict[str, list[int]]:
    """Return token positions for exact phrase lookup."""
    index: dict[str, list[int]] = {}
    for i, term in enumerate(tokens(text)):
        index.setdefault(term, []).append(i)
    return index
