// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import {
  define,
  param,
  returns,
  type FunctionDef,
  type H3,
} from '../core/definition.ts';
import {
  multiPolygonGeoJson,
  multiPolygonWkt,
  type Polygon,
} from './geometry.ts';
import { polygonsFromGeoJson, polygonsFromWkt } from './polygon.ts';
import { boundsOf, split } from './split.ts';

const RES = param({
  name: 'res',
  type: 'res',
  description: 'The resolution, 0 to 15.',
});

const CONTAINMENT = param({
  name: 'containment',
  type: 'text',
  optional: true,
  description:
    'Which cells to include: "center", "full", "overlapping" or "overlapping_bbox". Defaults to "center".',
});

const CELLS = param({
  name: 'cells',
  type: 'cells',
  description: 'A range of H3 cells, as text, all at the same resolution.',
});

// The h3-js flag for each containment, by the names that this and other H3
// bindings have for it.
const FLAGS: Record<string, string> = {};
for (const [flag, ...names] of [
  ['containmentCenter', 'center'],
  ['containmentFull', 'full'],
  ['containmentOverlapping', 'overlapping', 'overlap'],
  [
    'containmentOverlappingBbox',
    'overlapping_bbox',
    'overlap_bbox',
    'bbox_overlap',
  ],
] as const) {
  for (const name of names) {
    FLAGS[name] = flag;
    // As the H3 library and h3-js name it.
    FLAGS[`containment_${names[0]}`] = flag;
    FLAGS[flag.toLowerCase()] = flag;
  }
}

// H3 sets aside memory for every cell of the bounding box of a polygon. A
// polygon whose bounding box holds more cells than this is given to H3 in
// parts, each the part of it in a square of a grid.
const MAX_CELLS_IN_BOUNDS = 1000000;
// About how many cells the bounding box of a part has.
const CELLS_IN_PART = 250000;
// The most squares a side of the grid has.
const MAX_SPLIT = 64;

const EARTH_RADIUS_KM = 6371.007180918475;
const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** About how many cells at a resolution the bounding box of a ring holds. */
function cellsInBounds(h3: H3, rings: Polygon, res: number): number {
  // The first ring is the outline.
  const [south, west, north, east] = boundsOf(rings.slice(0, 1).flat());
  // Like H3, take a polygon wider than 180 degrees to cross the
  // antimeridian, and so to be the narrower way around.
  const width = east - west > 180 ? 360 - (east - west) : east - west;
  const area =
    EARTH_RADIUS_KM ** 2 *
    radians(width) *
    (Math.sin(radians(Math.min(north, 90))) -
      Math.sin(radians(Math.max(south, -90))));
  return area / h3.getHexagonAreaAvg(res, 'km2');
}

/** The area of a ring on the unit sphere, by the shorter way between points. */
function ringArea(ring: Polygon[number]): number {
  let sum = 0;
  // From the last point around to it again.
  [...ring.slice(-1), ...ring].reduce(([lat, lng], next) => {
    let across = radians(next[1] - lng);
    if (across > Math.PI) {
      across -= 2 * Math.PI;
    } else if (across < -Math.PI) {
      across += 2 * Math.PI;
    }
    sum += across * (2 + Math.sin(radians(lat)) + Math.sin(radians(next[0])));
    return next;
  });
  return Math.abs(sum) / 2;
}

/** About how many cells at a resolution a polygon holds. */
function cellsInPolygon(h3: H3, rings: Polygon, res: number): number {
  // The first ring is the outline, and the others are holes in it.
  const area = rings
    .map(ringArea)
    .reduce((outline, hole) => Math.max(outline - hole, 0));
  return (area * EARTH_RADIUS_KM ** 2) / h3.getHexagonAreaAvg(res, 'km2');
}

/** About how many cells at a resolution some polygons hold. */
const cellsInPolygons = (h3: H3, polygons: Polygon[], res: number): number =>
  polygons.reduce((sum, rings) => sum + cellsInPolygon(h3, rings, res), 0);

/**
 * A polygon as the parts that H3 can take. `whole` is for a containment
 * that a cell across two parts would not meet in either.
 */
function partsOf(
  h3: H3,
  rings: Polygon,
  res: number,
  whole: boolean,
): Polygon[] {
  const estimate = cellsInBounds(h3, rings, res);
  if (estimate <= MAX_CELLS_IN_BOUNDS) {
    return [rings];
  }
  const count = Math.ceil(Math.sqrt(estimate / CELLS_IN_PART));
  const [, west, , east] = boundsOf(rings.slice(0, 1).flat());
  if (whole || count > MAX_SPLIT || east - west > 180) {
    const about = Number(estimate.toPrecision(2));
    throw new Error(
      `the polygon is too large for resolution ${res}: its bounding box holds about ${about} cells`,
    );
  }
  return split(rings, count);
}

/** The cells of some polygons, each cell once. */
function cellsOf(
  h3: H3,
  polygons: Polygon[],
  res: number,
  whole: boolean,
  fill: (rings: Polygon) => string[],
): string[] {
  const cells = new Set<string>();
  for (const rings of polygons) {
    for (const part of partsOf(h3, rings, res, whole)) {
      for (const cell of fill(part)) {
        cells.add(cell);
      }
    }
  }
  return [...cells];
}

function polygonToCells(h3: H3, polygons: Polygon[], res: number): string[] {
  return cellsOf(h3, polygons, res, false, (rings) =>
    h3.polygonToCells(rings, res),
  );
}

function polygonToCellsExperimental(
  h3: H3,
  polygons: Polygon[],
  res: number,
  containment: string | undefined,
): string[] {
  const name =
    containment === undefined ? 'center' : containment.trim().toLowerCase();
  const flag = FLAGS[name];
  if (flag === undefined) {
    throw new Error(
      'containment must be "center", "full", "overlapping" or "overlapping_bbox"',
    );
  }
  return cellsOf(h3, polygons, res, flag === 'containmentFull', (rings) =>
    h3.polygonToCellsExperimental(rings, res, flag),
  );
}

/** The polygons that are given as WKT. */
function fromWkt(wkt: string): Polygon[] {
  const polygons = polygonsFromWkt(wkt);
  if (!polygons) {
    throw new Error('wkt must be a WKT POLYGON or MULTIPOLYGON');
  }
  return polygons;
}

/** The polygons that are given as GeoJSON. */
function fromGeoJson(geojson: string): Polygon[] {
  const polygons = polygonsFromGeoJson(geojson);
  if (!polygons) {
    throw new Error('geojson must be a GeoJSON Polygon or MultiPolygon');
  }
  return polygons;
}

const WKT = param({
  name: 'wkt',
  type: 'text',
  description: 'A WKT POLYGON or MULTIPOLYGON.',
});
const GEOJSON = param({
  name: 'geojson',
  type: 'text',
  description: 'A GeoJSON Polygon or MultiPolygon.',
});
const CELLS_IN_POLYGON = returns(
  'column',
  'Each cell, in no particular order.',
);

/** The polygons of a set of cells, as rings of [latitude, longitude]. */
function multiPolygon(h3: H3, cells: string[]): Polygon[] {
  // h3-js 4.5.0 can hang on a cell that is given twice.
  const seen = new Set<string>();
  for (const cell of cells) {
    if (seen.has(cell)) {
      throw new Error(`cells has "${cell}" more than once`);
    }
    seen.add(cell);
  }
  return h3.cellsToMultiPolygon(cells);
}

export const regions: FunctionDef[] = [
  define({
    name: 'POLYGON_WKT_TO_CELLS',
    group: 'regions',
    description: 'The cells whose centers are in a WKT polygon.',
    params: [WKT, RES],
    returns: CELLS_IN_POLYGON,
    estimate: (h3, wkt, res) => cellsInPolygons(h3, fromWkt(wkt), res),
    impl: (h3, wkt, res) => polygonToCells(h3, fromWkt(wkt), res),
  }),
  define({
    name: 'POLYGON_GEOJSON_TO_CELLS',
    group: 'regions',
    description: 'The cells whose centers are in a GeoJSON polygon.',
    params: [GEOJSON, RES],
    returns: CELLS_IN_POLYGON,
    estimate: (h3, geojson, res) =>
      cellsInPolygons(h3, fromGeoJson(geojson), res),
    impl: (h3, geojson, res) => polygonToCells(h3, fromGeoJson(geojson), res),
  }),
  define({
    name: 'POLYGON_WKT_TO_CELLS_EXPERIMENTAL',
    group: 'regions',
    description: 'The cells in a WKT polygon, chosen by containment.',
    params: [WKT, RES, CONTAINMENT],
    returns: CELLS_IN_POLYGON,
    estimate: (h3, wkt, res) => cellsInPolygons(h3, fromWkt(wkt), res),
    impl: (h3, wkt, res, containment) =>
      polygonToCellsExperimental(h3, fromWkt(wkt), res, containment),
  }),
  define({
    name: 'POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL',
    group: 'regions',
    description: 'The cells in a GeoJSON polygon, chosen by containment.',
    params: [GEOJSON, RES, CONTAINMENT],
    returns: CELLS_IN_POLYGON,
    estimate: (h3, geojson, res) =>
      cellsInPolygons(h3, fromGeoJson(geojson), res),
    impl: (h3, geojson, res, containment) =>
      polygonToCellsExperimental(h3, fromGeoJson(geojson), res, containment),
  }),
  define({
    name: 'CELLS_TO_MULTI_POLYGON_WKT',
    group: 'regions',
    description: 'The outline of a set of cells as a WKT multipolygon.',
    params: [CELLS],
    returns: { shape: 'value', description: 'A WKT MULTIPOLYGON.' },
    impl: (h3, cells) => multiPolygonWkt(multiPolygon(h3, cells)),
  }),
  define({
    name: 'CELLS_TO_MULTI_POLYGON_GEOJSON',
    group: 'regions',
    description: 'The outline of a set of cells as a GeoJSON multipolygon.',
    params: [CELLS],
    returns: { shape: 'value', description: 'A GeoJSON MultiPolygon.' },
    impl: (h3, cells) => multiPolygonGeoJson(multiPolygon(h3, cells)),
  }),
];
