"""BM25 ranking and positional phrase matching."""

from __future__ import annotations

from dataclasses import dataclass
import math
import re

from .tokenize import tokens

PHRASE_RE = re.compile(r'"([^"]+)"')


@dataclass(frozen=True)
class Hit:
    path: str
    score: float
    excerpt: str


def extract_query(query: str) -> tuple[list[str], list[list[str]]]:
    phrases = [tokens(match.group(1)) for match in PHRASE_RE.finditer(query)]
    free_text = PHRASE_RE.sub(" ", query)
    return tokens(free_text), [phrase for phrase in phrases if phrase]


def phrase_docs(terms: dict, phrase: list[str]) -> set[str]:
    if not phrase:
        return set()
    postings = [terms.get(term, {}) for term in phrase]
    if any(not post for post in postings):
        return set()
    candidates = set(postings[0])
    for post in postings[1:]:
        candidates.intersection_update(post)
    matched = set()
    for doc_id in candidates:
        beginnings = postings[0][doc_id]
        if any(all(position + offset in postings[offset][doc_id]
                   for offset in range(1, len(phrase))) for position in beginnings):
            matched.add(doc_id)
    return matched


def search(index: dict, query: str, *, limit: int = 10, all_terms: bool = False) -> list[Hit]:
    if limit < 1:
        raise ValueError("limit must be positive")
    free, phrases = extract_query(query)
    query_terms = free + [term for phrase in phrases for term in phrase]
    docs = index["docs"]
    terms = index["terms"]
    count = len(docs)
    if not count or not query_terms:
        return []
    candidate = set(docs)
    for phrase in phrases:
        candidate.intersection_update(phrase_docs(terms, phrase))
    if all_terms:
        for term in set(query_terms):
            candidate.intersection_update(terms.get(term, {}))
    else:
        candidate.intersection_update(set().union(*(set(terms.get(term, {})) for term in query_terms)))
    average = sum(doc["length"] for doc in docs.values()) / count or 1
    scores = {}
    for doc_id in candidate:
        score = 0.0
        for term in set(query_terms):
            postings = terms.get(term, {})
            frequency = len(postings.get(doc_id, []))
            if not frequency:
                continue
            df = len(postings)
            idf = math.log(1 + (count - df + .5) / (df + .5))
            normalizer = frequency + 1.2 * (.25 + .75 * docs[doc_id]["length"] / average)
            score += idf * frequency * 2.2 / normalizer
        score += .5 * len(phrases)
        scores[doc_id] = score
    ordered = sorted(scores, key=lambda name: (-scores[name], name))[:limit]
    return [Hit(doc_id, round(scores[doc_id], 4), docs[doc_id]["preview"]) for doc_id in ordered]
