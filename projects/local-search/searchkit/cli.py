"""Command-line entry point for the indexer and search engine."""

from __future__ import annotations

import argparse
from dataclasses import asdict
import json
from pathlib import Path
import sys

from .index import build_index, read_index
from .query import search


def parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="searchkit", description="Search your local text and Markdown documents.")
    commands = p.add_subparsers(dest="command", required=True)
    index = commands.add_parser("index", help="Create or refresh an index")
    index.add_argument("directory", type=Path)
    index.add_argument("--db", type=Path, default=Path(".searchkit/index.json"))
    index.add_argument("--max-bytes", type=int, default=2_000_000)
    query = commands.add_parser("search", help="Search indexed documents")
    query.add_argument("query")
    query.add_argument("--db", type=Path, default=Path(".searchkit/index.json"))
    query.add_argument("--limit", type=int, default=10)
    query.add_argument("--all", action="store_true", help="Require all query terms")
    query.add_argument("--json", action="store_true", help="Return machine-readable results")
    stats = commands.add_parser("stats", help="Show index statistics")
    stats.add_argument("--db", type=Path, default=Path(".searchkit/index.json"))
    return p


def main(argv: list[str] | None = None) -> int:
    args = parser().parse_args(argv)
    try:
        if args.command == "index":
            report = build_index(args.directory, args.db, max_bytes=args.max_bytes)
            print(f"Scanned: {report.scanned} | Updated: {report.changed} | Removed: {report.removed} | Indexed: {report.indexed}")
        elif args.command == "stats":
            index = read_index(args.db)
            print(f"Documents: {len(index['docs'])} | Unique terms: {len(index['terms'])}")
            print(f"Directory: {index['root'] or '(none)'}")
        else:
            index = read_index(args.db)
            matches = search(index, args.query, limit=args.limit, all_terms=args.all)
            if args.json:
                print(json.dumps([asdict(hit) for hit in matches], indent=2, ensure_ascii=False))
            else:
                for item in matches:
                    print(f"{item.score:>7.3f}  {item.path}\n         {item.excerpt[:140]}\n")
                if not matches:
                    print("No matching documents.")
    except (ValueError, OSError, json.JSONDecodeError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1
    return 0
