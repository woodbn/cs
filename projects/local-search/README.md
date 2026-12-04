# SearchKit

A local document search engine written in Python. It scans text and Markdown files, builds an inverted index, and ranks results using BM25. Exact quoted phrases are matched using token positions.

## Features

- BM25 relevance ranking and quoted phrase queries
- Unicode-aware, case-insensitive indexing
- Incremental updates using SHA-256 file hashes
- Automatic removal of deleted documents
- Optional all-terms matching
- Plain-text and JSON output
- Maximum file-size filtering and atomic index saving
- No third-party runtime dependencies

## Run

Requires Python 3.10 or newer.

    python -m searchkit index ./my-documents --db .searchkit/index.json
    python -m searchkit search '"data structures" python' --db .searchkit/index.json
    python -m searchkit search 'java api' --all --json --db .searchkit/index.json
    python -m searchkit stats --db .searchkit/index.json

The index supports UTF-8 .txt, .md, and .markdown files. Search results include a path, relevance score, and brief document preview.

## Test

    python -m unittest discover -s tests -v

## Implementation

The indexer scans files, records term positions, and avoids reprocessing unchanged documents. The query engine applies phrase constraints and BM25 scoring. The command-line interface supports indexing, searching, and index statistics.

SearchKit reads only the directory specified by the user and does not crawl websites.
