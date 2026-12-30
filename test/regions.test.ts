// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as h3 from 'h3-js';
import { polygonWkt } from '../functions/geometry.ts';
import { polygonsFromGeoJson, polygonsFromWkt } from '../functions/polygon.ts';
import type { Result, Value } from '../core/index.ts';
import {
  CELL,
  assertFails,
  call,
  column,
  geometry,
  list,
  number,
  rows,
  text,
  values,
} from './helpers.ts';

const RECTANGLE =
  'POLYGON((-122.5 37.7,-122.3 37.7,-122.3 37.8,-122.5 37.8,-122.5 37.7))';
const WITH_HOLE =
  'POLYGON((-122.5 37.7,-122.3 37.7,-122.3 37.8,-122.5 37.8,-122.5 37.7),(-122.45 37.72,-122.35 37.72,-122.35 37.78,-122.45 37.78,-122.45 37.72))';
const FRAME =
  'POLYGON((-122.5 37.7,-122.3 37.7,-122.3 37.85,-122.5 37.85,-122.5 37.7),(-122.499 37.701,-122.301 37.701,-122.301 37.849,-122.499 37.849,-122.499 37.701))';
const TRIANGLE: [number, number][] = [
  [2, 1],
  [4, 3],
  [6, 5],
];
const DIAGONAL_RINGS = [
  [
    [37.7, -122.5],
    [47.7, -112.5],
    [47.7, -112.49],
    [37.7, -122.49],
  ],
];
// A wider polygon, with a hole along its length.
const BAND =
  'POLYGON((-122.5 37.7,-112.5 47.7,-112.3 47.7,-122.3 37.7),(-122.4 37.8,-112.5 47.6,-112.45 47.6,-122.35 37.8))';
const BAND_RINGS = [
  [
    [37.7, -122.5],
    [47.7, -112.5],
    [47.7, -112.3],
    [37.7, -122.3],
  ],
  [
    [37.8, -122.4],
    [47.6, -112.5],
    [47.6, -112.45],
    [37.8, -122.35],
  ],
];
const DIAGONAL =
  'POLYGON((-122.5 37.7,-112.5 47.7,-112.49 47.7,-122.49 37.7,-122.5 37.7))';
const RECTANGLE_GEOJSON =
  '{"type":"Polygon","coordinates":[[[-122.5,37.7],[-122.3,37.7],[-122.3,37.8],[-122.5,37.8],[-122.5,37.7]]]}';
const CHILDREN = [
  '8a28308280c7fff',
  '8a28308280cffff',
  '8a28308280d7fff',
  '8a28308280dffff',
  '8a28308280e7fff',
  '8a28308280effff',
  '8a28308280f7fff',
];
const CELL_WKT =
  'MULTIPOLYGON(((-122.419718954148 37.7782068726224,-122.420790245419 37.7765242069932,-122.419530628073 37.7750196737926,-122.417199718417 37.7751977828934,-122.416128357793 37.7768804484023,-122.417387976176 37.7783850049309,-122.419718954148 37.7782068726224)))';

function sorted(result: Result): Value[] {
  assert.ok(Array.isArray(result));
  return result.flat().sort();
}

test('reading a WKT polygon', () => {
  // Points are read as latitude, longitude, and the closing point is dropped.
  assert.deepEqual(polygonsFromWkt('POLYGON((1 2,3 4,5 6,1 2))'), [
    [
      [
        [2, 1],
        [4, 3],
        [6, 5],
      ],
    ],
  ]);
  assert.deepEqual(
    polygonsFromWkt(
      ' polygon ( ( 1 2 , 3 4,\n5   6 ) , (.1 +.2,-3e-1 4E0,5. 6))',
    ),
    [
      [
        [
          [2, 1],
          [4, 3],
          [6, 5],
        ],
        [
          [0.2, 0.1],
          [4, -0.3],
          [6, 5],
        ],
      ],
    ],
  );
  assert.deepEqual(
    polygonsFromWkt(
      ' MultiPolygon ( ( (1 2,3 4,5 6) ) , ((7 8,9 10,11 12),(1 2,3 4,5 6)))',
    ),
    [
      [TRIANGLE],
      [
        [
          [8, 7],
          [10, 9],
          [12, 11],
        ],
        TRIANGLE,
      ],
    ],
  );
  for (const text of ['POLYGON EMPTY', ' multipolygon  empty ']) {
    assert.deepEqual(polygonsFromWkt(text), []);
  }
});

test('text that is not a WKT polygon', () => {
  for (const text of [
    '',
    'POINT(1 2)',
    'MULTIPOLYGON((0 0,1 0,1 1))',
    'MULTIPOLYGON(((0 0,1 0,1 1)),)',
    'MULTIPOLYGON(((0 0,1 0,1 1)) ((0 0,1 0,1 1)))',
    'MULTIPOLYGON()',
    'POLYGON EMPTY EMPTY',
    'POLYGON',
    'POLYGON()',
    'POLYGON(())',
    'POLYGON((0 0,1 0))',
    'POLYGON((0 0,1 0,0 0))',
    'POLYGON((0 0,1 0,1 1),(0.1 0.1,0.2 0.1))',
    'POLYGON((0 0,1 0,1 1)',
    'POLYGON((0 0,1 0,1 1)),',
    'POLYGON((0 0,1 0,1 1),)',
    'POLYGON((0 0,1 0,1 1) (0 0,1 0,1 1))',
    'POLYGON((0 0,1 0,1))',
    'POLYGON((0 0,1 0,1 --1))',
    'POLYGON((0 0,1 0,1 1,))',
    'POLYGON(((0 0,1 0,1 1)))',
    'POLYGON(0 0,1 0,1 1)',
    'POLYGON Z ((0 0 0,1 0 0,1 1 0))',
    'POLYGON((0 0,1 0,1 1e999))',
    RECTANGLE_GEOJSON,
  ]) {
    assert.equal(polygonsFromWkt(text), null, text);
  }
});

test('reading a GeoJSON polygon', () => {
  assert.deepEqual(
    polygonsFromGeoJson(
      ' { "bbox": null, "coordinates": [ [ [1, 2], [3, 4, 100], [5, 6], [1, 2] ] ], "type": "Polygon" }',
    ),
    [[TRIANGLE]],
  );
  assert.deepEqual(
    polygonsFromGeoJson(
      '{"type":"MultiPolygon","coordinates":[[[[1,2],[3,4],[5,6]]],[[[1,2],[3,4],[5,6]],[[1,2],[3,4],[5,6]]]]}',
    ),
    [[TRIANGLE], [TRIANGLE, TRIANGLE]],
  );
  assert.deepEqual(
    polygonsFromGeoJson(
      '{"type":"Feature","properties":null,"geometry":{"type":"Polygon","coordinates":[[[1,2],[3,4],[5,6]]]}}',
    ),
    [[TRIANGLE]],
  );
  for (const text of [
    '{"type":"Polygon","coordinates":[]}',
    '{"type":"MultiPolygon","coordinates":[]}',
  ]) {
    assert.deepEqual(polygonsFromGeoJson(text), []);
  }
});

test('text that is not a GeoJSON polygon', () => {
  for (const text of [
    '',
    'null',
    '5',
    '[]',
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
    '{"type":"Polygon","coordinates":[[0,0],[1,0],[1,1]]}',
    '{"type":"Polygon","coordinates":',
    RECTANGLE,
  ]) {
    assert.equal(polygonsFromGeoJson(text), null, text);
  }
});

test('POLYGON_WKT_TO_CELLS', () => {
  assert.deepEqual(
    sorted(
      call('POLYGON_WKT_TO_CELLS', call('CELL_TO_BOUNDARY_WKT', CELL), 10),
    ),
    CHILDREN,
  );
  assert.equal(rows('POLYGON_WKT_TO_CELLS', RECTANGLE, 7).length, 36);
  assert.equal(rows('POLYGON_WKT_TO_CELLS', WITH_HOLE, 7).length, 26);
  // A ring that is not closed.
  assert.equal(
    rows(
      'POLYGON_WKT_TO_CELLS',
      'POLYGON((-122.5 37.7,-122.3 37.7,-122.3 37.8,-122.5 37.8))',
      7,
    ).length,
    36,
  );
  assert.equal(call('POLYGON_WKT_TO_CELLS', '', 7), '');
  assert.equal(call('POLYGON_WKT_TO_CELLS', RECTANGLE, ''), '');
});

test('every cell of a polygon has its center in the polygon', () => {
  for (const cell of values('POLYGON_WKT_TO_CELLS', RECTANGLE, 7)) {
    const lat = number('CELL_TO_LAT', cell);
    const lng = number('CELL_TO_LNG', cell);
    assert.ok(lat >= 37.7 && lat <= 37.8 && lng >= -122.5 && lng <= -122.3);
  }
});

test('POLYGON_GEOJSON_TO_CELLS', () => {
  assert.deepEqual(
    sorted(
      call(
        'POLYGON_GEOJSON_TO_CELLS',
        call('CELL_TO_BOUNDARY_GEOJSON', CELL),
        10,
      ),
    ),
    CHILDREN,
  );
  assert.deepEqual(
    sorted(call('POLYGON_GEOJSON_TO_CELLS', RECTANGLE_GEOJSON, 7)),
    sorted(call('POLYGON_WKT_TO_CELLS', RECTANGLE, 7)),
  );
  assert.equal(call('POLYGON_GEOJSON_TO_CELLS', '', 7), '');
});

test('POLYGON_WKT_TO_CELLS_EXPERIMENTAL with each containment mode', () => {
  const cells = (...containment: string[]): Value[] =>
    sorted(
      rows(
        'POLYGON_WKT_TO_CELLS_EXPERIMENTAL',
        call('CELL_TO_BOUNDARY_WKT', CELL),
        10,
        ...containment,
      ),
    );
  const center = cells('center');
  const full = cells('full');
  const overlapping = cells('overlapping');
  const bbox = cells('overlapping_bbox');
  assert.deepEqual(center, CHILDREN);
  // The default containment is "center".
  assert.deepEqual(cells(), center);
  assert.deepEqual(cells(''), center);
  assert.deepEqual(cells(' Center '), center);
  // Only the center child is wholly inside its parent.
  assert.deepEqual(full, ['8a28308280c7fff']);
  // "center" is within "overlapping", which is within "overlapping_bbox".
  assert.ok(center.every((cell) => overlapping.includes(cell)));
  assert.ok(overlapping.every((cell) => bbox.includes(cell)));
  assert.ok(overlapping.length > center.length);
  assert.ok(bbox.length > overlapping.length);
  assert.equal(
    rows('POLYGON_WKT_TO_CELLS_EXPERIMENTAL', WITH_HOLE, 7).length,
    26,
  );
  assert.equal(call('POLYGON_WKT_TO_CELLS_EXPERIMENTAL', '', 7), '');
  assert.equal(call('POLYGON_WKT_TO_CELLS_EXPERIMENTAL', RECTANGLE, ''), '');
});

test('POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL', () => {
  const boundary = call('CELL_TO_BOUNDARY_GEOJSON', CELL);
  assert.deepEqual(
    sorted(call('POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL', boundary, 10)),
    CHILDREN,
  );
  assert.deepEqual(
    sorted(call('POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL', boundary, 10, 'full')),
    ['8a28308280c7fff'],
  );
  assertFails(
    'H3_POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL: geojson must be a GeoJSON Polygon or MultiPolygon',
    'POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL',
    '{"type":"Point"}',
    7,
  );
});

test('the functions that are not experimental refuse a containment argument', () => {
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS: takes at most 2 arguments, but was given 3',
    'POLYGON_WKT_TO_CELLS',
    RECTANGLE,
    7,
    'full',
  );
});

test('a polygon across the antimeridian', () => {
  const cells = values(
    'POLYGON_WKT_TO_CELLS',
    'POLYGON((170 -10,-170 -10,-170 10,170 10))',
    2,
  );
  assert.ok(cells.length > 0);
  for (const cell of cells) {
    assert.ok(Math.abs(number('CELL_TO_LNG', cell)) >= 170);
  }
});

test('polygon errors', () => {
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS: wkt must be a WKT POLYGON or MULTIPOLYGON',
    'POLYGON_WKT_TO_CELLS',
    'POINT(1 2)',
    7,
  );
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS: wkt must be text',
    'POLYGON_WKT_TO_CELLS',
    5,
    7,
  );
  assertFails(
    'H3_POLYGON_GEOJSON_TO_CELLS: geojson must be a GeoJSON Polygon or MultiPolygon',
    'POLYGON_GEOJSON_TO_CELLS',
    RECTANGLE,
    7,
  );
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS: Resolution argument was outside of acceptable range',
    'POLYGON_WKT_TO_CELLS',
    RECTANGLE,
    16,
  );
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS_EXPERIMENTAL: containment must be "center", "full", "overlapping" or "overlapping_bbox"',
    'POLYGON_WKT_TO_CELLS_EXPERIMENTAL',
    RECTANGLE,
    7,
    'inside',
  );
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS_EXPERIMENTAL: Resolution argument was outside of acceptable range',
    'POLYGON_WKT_TO_CELLS_EXPERIMENTAL',
    RECTANGLE,
    16,
  );
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS: wkt must be a single value, not a range',
    'POLYGON_WKT_TO_CELLS',
    column(RECTANGLE, RECTANGLE),
    7,
  );
});

// Unless these polygons are split, H3 fails on them at a finer resolution,
// because of the memory it allocates for their bounding boxes.
test('a thin polygon with a large bounding box is given to H3 in parts', () => {
  assert.deepEqual(
    sorted(call('POLYGON_WKT_TO_CELLS', DIAGONAL, 8)),
    h3.polygonToCells(DIAGONAL_RINGS, 8).sort(),
  );
  assert.deepEqual(
    sorted(call('POLYGON_WKT_TO_CELLS', BAND, 8)),
    h3.polygonToCells(BAND_RINGS, 8).sort(),
  );
  for (const [containment, flag] of [
    ['overlapping', 'containmentOverlapping'],
    ['overlapping_bbox', 'containmentOverlappingBbox'],
  ] as const) {
    assert.deepEqual(
      sorted(
        call('POLYGON_WKT_TO_CELLS_EXPERIMENTAL', DIAGONAL, 8, containment),
      ),
      h3.polygonToCellsExperimental(DIAGONAL_RINGS, 8, flag).sort(),
    );
  }
  assert.equal(rows('POLYGON_WKT_TO_CELLS', DIAGONAL, 10).length, 60350);
});

test('a polygon that cannot be given to H3 in parts', () => {
  // "full" needs the whole cell in the polygon, so the polygon is not split.
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS_EXPERIMENTAL: the polygon is too large for resolution 8: its bounding box holds about 1200000 cells',
    'POLYGON_WKT_TO_CELLS_EXPERIMENTAL',
    DIAGONAL,
    8,
    'full',
  );
  // Too many parts.
  assertFails(
    /^H3_POLYGON_WKT_TO_CELLS: the polygon is too large for resolution 12: its bounding box holds about \d+ cells$/,
    'POLYGON_WKT_TO_CELLS',
    'POLYGON((-122.5 37.7,-112.5 47.7,-112.4999 47.7,-122.4999 37.7))',
    12,
  );
  // Across the antimeridian.
  assertFails(
    /^H3_POLYGON_WKT_TO_CELLS: the polygon is too large for resolution 8/,
    'POLYGON_WKT_TO_CELLS',
    'POLYGON((175 0,-175 10,-175 10.01,175 0.01))',
    8,
  );
});

test('the names other bindings use for a containment mode', () => {
  const cells = (containment: string) =>
    sorted(
      call('POLYGON_WKT_TO_CELLS_EXPERIMENTAL', RECTANGLE, 7, containment),
    );
  for (const [name, ...others] of [
    ['center', 'CONTAINMENT_CENTER', 'containmentCenter'],
    ['full', 'CONTAINMENT_FULL', 'containmentFull'],
    ['overlapping', 'overlap', 'CONTAINMENT_OVERLAPPING'],
    [
      'overlapping_bbox',
      'overlap_bbox',
      'bbox_overlap',
      'containmentOverlappingBbox',
    ],
  ] as const) {
    for (const other of others) {
      assert.deepEqual(cells(other), cells(name), other);
    }
  }
});

test('multi-polygons, features and empty polygons', () => {
  const far = '((10 10,10.1 10,10.1 10.1,10 10.1))';
  const near = RECTANGLE.replace('POLYGON', '');
  assert.deepEqual(
    sorted(call('POLYGON_WKT_TO_CELLS', `MULTIPOLYGON(${near},${far})`, 7)),
    [
      ...sorted(call('POLYGON_WKT_TO_CELLS', RECTANGLE, 7)),
      ...sorted(call('POLYGON_WKT_TO_CELLS', `POLYGON${far}`, 7)),
    ].sort(),
  );
  // A cell in two of the polygons is returned once.
  assert.deepEqual(
    sorted(call('POLYGON_WKT_TO_CELLS', `MULTIPOLYGON(${near},${near})`, 7)),
    sorted(call('POLYGON_WKT_TO_CELLS', RECTANGLE, 7)),
  );
  assert.deepEqual(
    sorted(
      call(
        'POLYGON_GEOJSON_TO_CELLS',
        `{"type":"Feature","properties":{},"geometry":${RECTANGLE_GEOJSON}}`,
        7,
      ),
    ),
    sorted(call('POLYGON_GEOJSON_TO_CELLS', RECTANGLE_GEOJSON, 7)),
  );
  assert.equal(call('POLYGON_WKT_TO_CELLS', 'POLYGON EMPTY', 7), '');
  assert.equal(
    call(
      'POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL',
      '{"type":"Polygon","coordinates":[]}',
      7,
      'full',
    ),
    '',
  );
});

test('a polygon that is too large for the resolution', () => {
  // More cells than the limit on rows, so H3 is not called.
  for (const [name, polygon] of [
    ['POLYGON_WKT_TO_CELLS', RECTANGLE],
    ['POLYGON_GEOJSON_TO_CELLS', RECTANGLE_GEOJSON],
    ['POLYGON_WKT_TO_CELLS_EXPERIMENTAL', RECTANGLE],
    ['POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL', RECTANGLE_GEOJSON],
  ] as const) {
    assertFails(
      `H3_${name}: the result has about 640000 rows, more than the limit of 100000`,
      name,
      polygon,
      12,
    );
  }
  // Across the antimeridian, the polygon is 2 degrees wide, not 358.
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS: the result has about 230000 rows, more than the limit of 100000',
    'POLYGON_WKT_TO_CELLS',
    'POLYGON((179 0,-179 0,-179 1,179 1,179 0))',
    9,
  );
  // A hole is not counted: this is a frame around one.
  assert.equal(rows('POLYGON_WKT_TO_CELLS', FRAME, 12).length, 21318);
});

test('CELLS_TO_MULTI_POLYGON_WKT', () => {
  assert.equal(call('CELLS_TO_MULTI_POLYGON_WKT', CELL), CELL_WKT);
  assert.equal(call('CELLS_TO_MULTI_POLYGON_WKT', column(CELL, '')), CELL_WKT);
  // Two cells that do not touch are two polygons.
  assert.equal(
    call('CELLS_TO_MULTI_POLYGON_WKT', column(CELL, '89283082847ffff')),
    'MULTIPOLYGON(((-122.41272589078 37.7787411391079,-122.413797349254 37.7770585038902,-122.41253776966 37.7755538706661,-122.410206730573 37.7757318493326,-122.409135202758 37.7774144844194,-122.410394783368 37.778919140971,-122.41272589078 37.7787411391079)),((-122.419718954148 37.7782068726224,-122.420790245419 37.7765242069932,-122.419530628073 37.7750196737926,-122.417199718417 37.7751977828934,-122.416128357793 37.7768804484023,-122.417387976176 37.7783850049309,-122.419718954148 37.7782068726224)))',
  );
  // A ring of cells has a hole.
  const ring = text('CELLS_TO_MULTI_POLYGON_WKT', call('GRID_RING', CELL, 1));
  assert.ok(
    ring.endsWith(
      '),(-122.417199718417 37.7751977828934,-122.419530628073 37.7750196737926,-122.420790245419 37.7765242069932,-122.419718954148 37.7782068726224,-122.417387976176 37.7783850049309,-122.416128357793 37.7768804484023,-122.417199718417 37.7751977828934)))',
    ),
  );
  assert.equal(call('CELLS_TO_MULTI_POLYGON_WKT', ''), '');
  assert.equal(call('CELLS_TO_MULTI_POLYGON_WKT', column('', '')), '');
});

test('CELLS_TO_MULTI_POLYGON_GEOJSON', () => {
  assert.equal(
    text('CELLS_TO_MULTI_POLYGON_GEOJSON', CELL),
    '{"type":"MultiPolygon","coordinates":[[[[-122.419718954148,37.7782068726224],[-122.420790245419,37.7765242069932],[-122.419530628073,37.7750196737926],[-122.417199718417,37.7751977828934],[-122.416128357793,37.7768804484023],[-122.417387976176,37.7783850049309],[-122.419718954148,37.7782068726224]]]]}',
  );
  // The number of points in each ring of each polygon.
  const shape = (cells: Result): number[][] => {
    const multiPolygon = geometry(
      text('CELLS_TO_MULTI_POLYGON_GEOJSON', cells),
    );
    assert.equal(multiPolygon.type, 'MultiPolygon');
    return list(multiPolygon.coordinates).map((rings) =>
      list(rings).map((ring) => list(ring).length),
    );
  };
  // Neighbors are merged into one outline. Rings are closed.
  assert.deepEqual(shape(call('GRID_DISK', CELL, 1)), [[19]]);
  assert.deepEqual(shape(call('GRID_RING', CELL, 1)), [[19, 7]]);
  // The cells of resolution 0 cover the globe.
  assert.equal(shape(call('GET_RES0_CELLS')).length, 8);
  assert.equal(call('CELLS_TO_MULTI_POLYGON_GEOJSON', ''), '');
});

test('the cells in the outline of a set of cells are the same cells', () => {
  const cells = rows('GRID_DISK', CELL, 2);
  const { coordinates } = geometry(
    text('CELLS_TO_MULTI_POLYGON_GEOJSON', cells),
  );
  const polygon = JSON.stringify({
    type: 'Polygon',
    coordinates: list(coordinates)[0],
  });
  assert.deepEqual(
    sorted(call('POLYGON_GEOJSON_TO_CELLS', polygon, 9)),
    sorted(cells),
  );
});

test('CELLS_TO_MULTI_POLYGON errors', () => {
  for (const name of [
    'CELLS_TO_MULTI_POLYGON_WKT',
    'CELLS_TO_MULTI_POLYGON_GEOJSON',
  ]) {
    assertFails(
      `H3_${name}: cells contains "${CELL}" more than once`,
      name,
      column(CELL, '8928308280bffff', CELL.toUpperCase()),
    );
  }
  for (const name of [
    'CELLS_TO_MULTI_POLYGON_WKT',
    'CELLS_TO_MULTI_POLYGON_GEOJSON',
  ]) {
    assertFails(
      `H3_${name}: Cell arguments had incompatible resolutions`,
      name,
      column(CELL, '8828308281fffff'),
    );
    assertFails(
      `H3_${name}: cells is not a valid H3 cell: "80fffffffffffff"`,
      name,
      '80fffffffffffff',
    );
    assertFails(`H3_${name}: cells is not a valid H3 cell: "x"`, name, 'x');
  }
  // An outline that is too long for a cell.
  assertFails(
    /^H3_CELLS_TO_MULTI_POLYGON_WKT: the result has \d+ characters, more than the limit of 32767$/,
    'CELLS_TO_MULTI_POLYGON_WKT',
    call('GRID_DISK', CELL, 80),
  );
});

test('a ring with no points is written as ()', () => {
  assert.equal(polygonWkt([[]]), 'POLYGON(())');
});

test('a cell boundary around either pole passes the area estimate in either winding', () => {
  for (const lat of [90, -90]) {
    const ring = h3.cellToBoundary(h3.latLngToCell(lat, 0, 5));
    for (const points of [ring, [...ring].reverse()]) {
      assert.deepEqual(
        sorted(call('POLYGON_WKT_TO_CELLS', polygonWkt([points]), 6)),
        h3.polygonToCells([points], 6).sort(),
      );
    }
  }
});
