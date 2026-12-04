from pathlib import Path
import tempfile
import unittest

from searchkit.cli import main
from searchkit.index import build_index, read_index
from searchkit.query import extract_query, phrase_docs, search
from searchkit.tokenize import positions, tokens


class SearchKitTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / "docs"
        self.root.mkdir()
        self.db = Path(self.temp.name) / "index.json"
        (self.root / "python.md").write_text("Python builds search tools. Python scripts are useful.", encoding="utf-8")
        (self.root / "java.txt").write_text("Java services support reliable APIs.", encoding="utf-8")
        (self.root / "mixed.txt").write_text("Useful search tools work with APIs.", encoding="utf-8")

    def test_unicode_tokenization_and_positions(self):
        self.assertEqual(tokens("CAFÉ, café; Python's"), ["café", "café", "python's"])
        self.assertEqual(positions("red blue red"), {"red": [0, 2], "blue": [1]})

    def test_ranked_search_and_all_terms(self):
        build_index(self.root, self.db)
        result = search(read_index(self.db), "Python search")
        self.assertEqual(result[0].path, "python.md")
        self.assertEqual([hit.path for hit in search(read_index(self.db), "Python APIs", all_terms=True)], [])
        self.assertEqual([hit.path for hit in search(read_index(self.db), "useful APIs", all_terms=True)], ["mixed.txt"])

    def test_phrase_search(self):
        build_index(self.root, self.db)
        index = read_index(self.db)
        self.assertEqual({hit.path for hit in search(index, '"search tools"')}, {"python.md", "mixed.txt"})
        self.assertEqual(search(index, '"tools search"'), [])
        self.assertEqual(phrase_docs(index["terms"], ["python", "builds"]), {"python.md"})
        self.assertEqual(extract_query('java "reliable APIs"'), (["java"], [["reliable", "apis"]]))

    def test_incremental_changes_and_deletions(self):
        first = build_index(self.root, self.db)
        self.assertEqual((first.changed, first.indexed), (3, 3))
        second = build_index(self.root, self.db)
        self.assertEqual(second.changed, 0)
        (self.root / "java.txt").unlink()
        (self.root / "python.md").write_text("Updated Python guide", encoding="utf-8")
        third = build_index(self.root, self.db)
        self.assertEqual((third.changed, third.removed, third.indexed), (1, 1, 2))
        self.assertNotIn("java.txt", read_index(self.db)["docs"])
        self.assertEqual(search(read_index(self.db), "services"), [])

    def test_skips_hidden_and_oversized_files(self):
        (self.root / ".secret.txt").write_text("do not index", encoding="utf-8")
        (self.root / "huge.txt").write_text("x" * 500, encoding="utf-8")
        build_index(self.root, self.db, max_bytes=100)
        self.assertNotIn(".secret.txt", read_index(self.db)["docs"])
        self.assertNotIn("huge.txt", read_index(self.db)["docs"])

    def test_wrong_root_rejected(self):
        build_index(self.root, self.db)
        elsewhere = Path(self.temp.name) / "other"
        elsewhere.mkdir()
        with self.assertRaises(ValueError):
            build_index(elsewhere, self.db)

    def test_cli_end_to_end(self):
        self.assertEqual(main(["index", str(self.root), "--db", str(self.db)]), 0)
        self.assertEqual(main(["search", "Python", "--db", str(self.db), "--json"]), 0)
        self.assertEqual(main(["stats", "--db", str(self.db)]), 0)
        self.assertEqual(main(["search", "x", "--db", str(self.db), "--limit", "0"]), 1)

if __name__ == "__main__":
    unittest.main()
