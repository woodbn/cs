import unittest

from binary_search import binary_search


class BinarySearchTests(unittest.TestCase):
    def test_empty(self):
        self.assertEqual(binary_search([], 1), -1)

    def test_boundaries(self):
        self.assertEqual(binary_search([1, 3, 5], 1), 0)
        self.assertEqual(binary_search([1, 3, 5], 5), 2)

    def test_missing(self):
        for target in (0, 2, 6):
            self.assertEqual(binary_search([1, 3, 5], target), -1)

    def test_duplicates(self):
        self.assertEqual(binary_search([1, 2, 2, 3], 2), 1)

    def test_singleton(self):
        self.assertEqual(binary_search([4], 4), 0)
        self.assertEqual(binary_search([4], 5), -1)
