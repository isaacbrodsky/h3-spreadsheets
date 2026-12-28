// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { polygonWkt } from '../functions/geometry.ts';
import { polygonFromGeoJson, polygonFromWkt } from '../functions/polygon.ts';
import { CELL, assertFails, call, column } from './helpers.js';

const RECTANGLE =
  'POLYGON((-122.5 37.7,-122.3 37.7,-122.3 37.8,-122.5 37.8,-122.5 37.7))';
const WITH_HOLE =
  'POLYGON((-122.5 37.7,-122.3 37.7,-122.3 37.8,-122.5 37.8,-122.5 37.7),(-122.45 37.72,-122.35 37.72,-122.35 37.78,-122.45 37.78,-122.45 37.72))';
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

const sorted = (result) => result.flat().sort();

test('reading a WKT polygon', () => {
  // Points are read as latitude, longitude, and the closing point is dropped.
  assert.deepEqual(polygonFromWkt('POLYGON((1 2,3 4,5 6,1 2))'), [
    [
      [2, 1],
      [4, 3],
      [6, 5],
    ],
  ]);
  assert.deepEqual(
    polygonFromWkt(
      ' polygon ( ( 1 2 , 3 4,\n5   6 ) , (.1 +.2,-3e-1 4E0,5. 6))',
    ),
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
  );
});

test('text that is not a WKT polygon', () => {
  for (const text of [
    '',
    'POINT(1 2)',
    'MULTIPOLYGON(((0 0,1 0,1 1)))',
    'POLYGON EMPTY',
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
    assert.equal(polygonFromWkt(text), null, text);
  }
});

test('reading a GeoJSON polygon', () => {
  assert.deepEqual(
    polygonFromGeoJson(
      ' { "bbox": null, "coordinates": [ [ [1, 2], [3, 4, 100], [5, 6], [1, 2] ] ], "type": "Polygon" }',
    ),
    [
      [
        [2, 1],
        [4, 3],
        [6, 5],
      ],
    ],
  );
});

test('text that is not a GeoJSON polygon', () => {
  for (const text of [
    '',
    'null',
    '5',
    '[]',
    '{"type":"Point","coordinates":[1,2]}',
    '{"type":"MultiPolygon","coordinates":[[[[0,0],[1,0],[1,1]]]]}',
    '{"type":"Polygon"}',
    '{"type":"Polygon","coordinates":"none"}',
    '{"type":"Polygon","coordinates":{"x":0}}',
    '{"type":"Polygon","coordinates":[]}',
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
    assert.equal(polygonFromGeoJson(text), null, text);
  }
});

test('POLYGON_WKT_TO_CELLS', () => {
  assert.deepEqual(
    sorted(
      call('POLYGON_WKT_TO_CELLS', call('CELL_TO_BOUNDARY_WKT', CELL), 10),
    ),
    CHILDREN,
  );
  assert.equal(call('POLYGON_WKT_TO_CELLS', RECTANGLE, 7).length, 36);
  assert.equal(call('POLYGON_WKT_TO_CELLS', WITH_HOLE, 7).length, 26);
  // A ring that is not closed.
  assert.equal(
    call(
      'POLYGON_WKT_TO_CELLS',
      'POLYGON((-122.5 37.7,-122.3 37.7,-122.3 37.8,-122.5 37.8))',
      7,
    ).length,
    36,
  );
  assert.equal(call('POLYGON_WKT_TO_CELLS', '', 7), '');
  assert.equal(call('POLYGON_WKT_TO_CELLS', RECTANGLE, ''), '');
});

test('the cells of a polygon have their centers in it', () => {
  for (const [cell] of call('POLYGON_WKT_TO_CELLS', RECTANGLE, 7)) {
    const lat = call('CELL_TO_LAT', cell);
    const lng = call('CELL_TO_LNG', cell);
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

test('POLYGON_WKT_TO_CELLS_EXPERIMENTAL and its containments', () => {
  const cells = (...containment) =>
    sorted(
      call(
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
  // Without a containment, it is the cells whose centers are inside.
  assert.deepEqual(cells(), center);
  assert.deepEqual(cells(''), center);
  assert.deepEqual(cells(' Center '), center);
  // Only the center child is wholly inside its parent.
  assert.deepEqual(full, ['8a28308280c7fff']);
  // Each containment takes in the one before it.
  assert.ok(center.every((cell) => overlapping.includes(cell)));
  assert.ok(overlapping.every((cell) => bbox.includes(cell)));
  assert.ok(overlapping.length > center.length);
  assert.ok(bbox.length > overlapping.length);
  assert.equal(
    call('POLYGON_WKT_TO_CELLS_EXPERIMENTAL', WITH_HOLE, 7).length,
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
    'H3_POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL: geojson must be a GeoJSON Polygon',
    'POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL',
    '{"type":"Point"}',
    7,
  );
});

test('the functions that are not experimental take no containment', () => {
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS: takes at most 2 arguments, but was given 3',
    'POLYGON_WKT_TO_CELLS',
    RECTANGLE,
    7,
    'full',
  );
});

test('a polygon across the antimeridian', () => {
  const cells = call(
    'POLYGON_WKT_TO_CELLS',
    'POLYGON((170 -10,-170 -10,-170 10,170 10))',
    2,
  );
  assert.ok(cells.length > 0);
  for (const [cell] of cells) {
    assert.ok(Math.abs(call('CELL_TO_LNG', cell)) >= 170);
  }
});

test('polygon errors', () => {
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS: wkt must be a WKT POLYGON',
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
    'H3_POLYGON_GEOJSON_TO_CELLS: geojson must be a GeoJSON Polygon',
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

test('a polygon that is too large for the resolution', () => {
  // More cells than a result can have rows.
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS: the result is 612739 rows, more than the limit of 100000',
    'POLYGON_WKT_TO_CELLS',
    RECTANGLE,
    12,
  );
  // So many that H3 is not asked for them.
  assertFails(
    'H3_POLYGON_WKT_TO_CELLS: the polygon is too large for resolution 15: its bounding box holds about 14000000000 cells',
    'POLYGON_WKT_TO_CELLS',
    'POLYGON((0 0,1 0,1 1))',
    15,
  );
  assertFails(
    /^H3_POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL: the polygon is too large for resolution 15/,
    'POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL',
    RECTANGLE_GEOJSON,
    15,
    'overlapping',
  );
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
  const ring = call('CELLS_TO_MULTI_POLYGON_WKT', call('GRID_RING', CELL, 1));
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
    call('CELLS_TO_MULTI_POLYGON_GEOJSON', CELL),
    '{"type":"MultiPolygon","coordinates":[[[[-122.419718954148,37.7782068726224],[-122.420790245419,37.7765242069932],[-122.419530628073,37.7750196737926],[-122.417199718417,37.7751977828934],[-122.416128357793,37.7768804484023],[-122.417387976176,37.7783850049309],[-122.419718954148,37.7782068726224]]]]}',
  );
  const shape = (cells) => {
    const geometry = JSON.parse(call('CELLS_TO_MULTI_POLYGON_GEOJSON', cells));
    assert.equal(geometry.type, 'MultiPolygon');
    return geometry.coordinates.map((rings) => rings.map((r) => r.length));
  };
  // Neighbors are merged into one outline. Rings are closed.
  assert.deepEqual(shape(call('GRID_DISK', CELL, 1)), [[19]]);
  assert.deepEqual(shape(call('GRID_RING', CELL, 1)), [[19, 7]]);
  // The cells of resolution 0 cover the globe.
  assert.equal(shape(call('GET_RES0_CELLS')).length, 8);
  assert.equal(call('CELLS_TO_MULTI_POLYGON_GEOJSON', ''), '');
});

test('the cells of an outline are the cells it was made from', () => {
  const cells = call('GRID_DISK', CELL, 2);
  const { coordinates } = JSON.parse(
    call('CELLS_TO_MULTI_POLYGON_GEOJSON', cells),
  );
  const polygon = JSON.stringify({
    type: 'Polygon',
    coordinates: coordinates[0],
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
    assertFails(`H3_${name}: Duplicate input`, name, column(CELL, CELL));
    assertFails(
      `H3_${name}: Cell arguments had incompatible resolutions`,
      name,
      column(CELL, '8828308281fffff'),
    );
    assertFails(
      `H3_${name}: Cell argument was not valid`,
      name,
      '80fffffffffffff',
    );
    assertFails(`H3_${name}: cells is not an H3 index: "x"`, name, 'x');
  }
  // An outline that is too long for a cell.
  assertFails(
    /^H3_CELLS_TO_MULTI_POLYGON_WKT: the result is \d+ characters, more than a cell can hold \(32767\)$/,
    'CELLS_TO_MULTI_POLYGON_WKT',
    call('GRID_DISK', CELL, 80),
  );
});

test('a ring with no points is written with none', () => {
  assert.equal(polygonWkt([[]]), 'POLYGON(())');
});
