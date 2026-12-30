# Copyright 2026 Isaac Brodsky
# Licensed under the Apache License, Version 2.0. See the LICENSE file.

"""Tests reading polygons, with the same cases as test/regions.test.ts."""

import unittest
from collections.abc import Callable, Iterable, Mapping

import test_runtime  # noqa: F401  Makes h3_spreadsheets importable.

from h3_spreadsheets.definition import Polygon, Ring
from h3_spreadsheets.polygon import polygons_from_geojson, polygons_from_wkt

_Read = Callable[[str], list[Polygon]]

TRIANGLE: Ring = [(2, 1), (4, 3), (6, 5)]


class PolygonTest(unittest.TestCase):
    def assert_read(self, read: _Read, cases: Mapping[str, list[Polygon]]) -> None:
        for text, expected in cases.items():
            with self.subTest(text):
                self.assertEqual(read(text), expected)

    def assert_invalid(self, read: _Read, message: str, texts: Iterable[str]) -> None:
        for text in texts:
            with self.subTest(text):
                with self.assertRaises(ValueError) as caught:
                    read(text)
                self.assertEqual(str(caught.exception), message)

    def test_wkt(self) -> None:
        self.assert_read(
            polygons_from_wkt,
            {
                "POLYGON((1 2,3 4,5 6,1 2))": [[TRIANGLE]],
                " polygon ( ( 1 2 , 3 4,\n5   6 ) , (.1 +.2,-3e-1 4E0,5. 6))": [
                    [TRIANGLE, [(0.2, 0.1), (4, -0.3), (6, 5)]]
                ],
                " MultiPolygon ( ( (1 2,3 4,5 6) ) , ((7 8,9 10,11 12),(1 2,3 4,5 6)))": [
                    [TRIANGLE],
                    [[(8, 7), (10, 9), (12, 11)], TRIANGLE],
                ],
                "POLYGON EMPTY": [],
                " multipolygon  empty ": [],
            },
        )

    def test_invalid_wkt(self) -> None:
        self.assert_invalid(
            polygons_from_wkt,
            "wkt must be a WKT POLYGON or MULTIPOLYGON",
            [
                "",
                "POINT(1 2)",
                "MULTIPOLYGON((0 0,1 0,1 1))",
                "MULTIPOLYGON(((0 0,1 0,1 1)),)",
                "MULTIPOLYGON(((0 0,1 0,1 1)) ((0 0,1 0,1 1)))",
                "MULTIPOLYGON()",
                "POLYGON EMPTY EMPTY",
                "POLYGON",
                "POLYGON()",
                "POLYGON(())",
                "POLYGON((0 0,1 0))",
                "POLYGON((0 0,1 0,0 0))",
                "POLYGON((0 0,1 0,1 1),(0.1 0.1,0.2 0.1))",
                "POLYGON((0 0,1 0,1 1)",
                "POLYGON((0 0,1 0,1 1)),",
                "POLYGON((0 0,1 0,1 1),)",
                "POLYGON((0 0,1 0,1 1) (0 0,1 0,1 1))",
                "POLYGON((0 0,1 0,1))",
                "POLYGON((0 0,1 0,1 --1))",
                "POLYGON((0 0,1 0,1 1,))",
                "POLYGON(((0 0,1 0,1 1)))",
                "POLYGON(0 0,1 0,1 1)",
                "POLYGON Z ((0 0 0,1 0 0,1 1 0))",
                "POLYGON((0 0,1 0,1 1e999))",
                '{"type":"Polygon","coordinates":[[[0,0],[1,0],[1,1]]]}',
            ],
        )

    def test_geojson(self) -> None:
        self.assert_read(
            polygons_from_geojson,
            {
                ' { "bbox": null, "coordinates": [ [ [1, 2], [3, 4, 100], [5, 6],'
                ' [1, 2] ] ], "type": "Polygon" }': [[TRIANGLE]],
                '{"type":"MultiPolygon","coordinates":[[[[1,2],[3,4],[5,6]]],'
                "[[[1,2],[3,4],[5,6]],[[1,2],[3,4],[5,6]]]]}": [
                    [TRIANGLE],
                    [TRIANGLE, TRIANGLE],
                ],
                '{"type":"Feature","properties":null,"geometry":{"type":"Polygon",'
                '"coordinates":[[[1,2],[3,4],[5,6]]]}}': [[TRIANGLE]],
                '{"type":"Polygon","coordinates":[]}': [],
                '{"type":"MultiPolygon","coordinates":[]}': [],
            },
        )

    def test_invalid_geojson(self) -> None:
        self.assert_invalid(
            polygons_from_geojson,
            "geojson must be a GeoJSON Polygon or MultiPolygon",
            [
                "",
                "null",
                "5",
                "[]",
                '{"type":"Point","coordinates":[1,2]}',
                '{"type":"MultiPolygon","coordinates":[[[0,0],[1,0],[1,1]]]}',
                '{"type":"MultiPolygon","coordinates":[[]]}',
                '{"type":"MultiPolygon","coordinates":[5]}',
                '{"type":"MultiPolygon"}',
                '{"type":"Feature","geometry":null}',
                '{"type":"Feature","geometry":{"type":"Point","coordinates":[1,2]}}',
                '{"type":"Polygon"}',
                '{"type":"Polygon","coordinates":"none"}',
                '{"type":"Polygon","coordinates":{"x":0}}',
                '{"type":"Polygon","coordinates":[5]}',
                '{"type":"Polygon","coordinates":[[]]}',
                '{"type":"Polygon","coordinates":[[[0,0],[1,0]]]}',
                '{"type":"Polygon","coordinates":[[[0,0],[1,0],[0,0]]]}',
                '{"type":"Polygon","coordinates":[[[0,0],[1,0],[1]]]}',
                '{"type":"Polygon","coordinates":[[[0,0],[1,0],[1,"1"]]]}',
                '{"type":"Polygon","coordinates":[[[0,0],[1,0],[1,null]]]}',
                '{"type":"Polygon","coordinates":[[[0,0],[1,0],[1,true]]]}',
                '{"type":"Polygon","coordinates":[[0,0],[1,0],[1,1]]}',
                '{"type":"Polygon","coordinates":',
                "POLYGON((0 0,1 0,1 1))",
            ],
        )


if __name__ == "__main__":
    unittest.main()
