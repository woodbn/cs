"""Build and update a local inverted index of documents."""

from __future__ import annotations

from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
import json
import os
import tempfile
from typing import Iterable

from .tokenize import positions

EXTENSIONS = {".txt", ".md", ".markdown"}
INDEX_VERSION = 1


@dataclass(frozen=True)
class IndexStats:
    scanned: int
    changed: int
    removed: int
    indexed: int


def empty_index() -> dict:
    return {"version": INDEX_VERSION, "root": "", "docs": {}, "terms": {}}


def read_index(path: Path) -> dict:
    if not path.exists():
        return empty_index()
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("version") != INDEX_VERSION:
        raise ValueError("Index format version is not supported. Rebuild the index.")
    if not isinstance(data.get("docs"), dict) or not isinstance(data.get("terms"), dict):
        raise ValueError("Index data is invalid.")
    return data


def save_index(path: Path, index: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp = tempfile.mkstemp(prefix=".searchkit-", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as stream:
            json.dump(index, stream, ensure_ascii=False, sort_keys=True)
            stream.write("\n")
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def iter_documents(root: Path, extensions: set[str] = EXTENSIONS) -> Iterable[Path]:
    for current, dirs, files in os.walk(root, followlinks=False):
        dirs[:] = sorted(d for d in dirs if not d.startswith(".") and not (Path(current) / d).is_symlink())
        for filename in sorted(files):
            path = Path(current) / filename
            if not filename.startswith(".") and not path.is_symlink() and path.suffix.lower() in extensions:
                yield path


def build_index(root: Path, db: Path, *, max_bytes: int = 2_000_000) -> IndexStats:
    """Reindex changed files, remove deleted documents, and save atomically."""
    root = root.expanduser().resolve()
    db = db.expanduser().resolve()
    if not root.is_dir():
        raise NotADirectoryError(root)
    if max_bytes < 1:
        raise ValueError("max_bytes must be positive")
    old = read_index(db)
    if old["root"] and old["root"] != str(root):
        raise ValueError("This index belongs to a different directory.")
    docs = old["docs"].copy()
    terms = {term: posts.copy() for term, posts in old["terms"].items()}
    visited: set[str] = set()
    changed = scanned = 0

    def drop(doc_id: str) -> None:
        docs.pop(doc_id, None)
        for term in list(terms):
            terms[term].pop(doc_id, None)
            if not terms[term]:
                terms.pop(term)

    for path in iter_documents(root):
        if path.resolve() == db or path.stat().st_size > max_bytes:
            continue
        doc_id = path.relative_to(root).as_posix()
        visited.add(doc_id)
        scanned += 1
        data = path.read_bytes()
        digest = sha256(data).hexdigest()
        if doc_id in docs and docs[doc_id]["sha256"] == digest:
            continue
        try:
            text = data.decode("utf-8")
        except UnicodeDecodeError:
            continue
        if doc_id in docs:
            drop(doc_id)
        terms_for_doc = positions(text)
        docs[doc_id] = {
            "sha256": digest,
            "length": sum(map(len, terms_for_doc.values())),
            "preview": " ".join(text.split())[:500],
        }
        for term, occurrences in terms_for_doc.items():
            terms.setdefault(term, {})[doc_id] = occurrences
        changed += 1

    removed_ids = set(docs) - visited
    for doc_id in removed_ids:
        drop(doc_id)
    save_index(db, {"version": INDEX_VERSION, "root": str(root), "docs": docs, "terms": terms})
    return IndexStats(scanned=scanned, changed=changed, removed=len(removed_ids), indexed=len(docs))
