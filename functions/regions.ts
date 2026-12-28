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
import { polygonFromGeoJson, polygonFromWkt } from './polygon.ts';

const RES = param({
  name: 'res',
  type: 'res',
  description: 'Resolution, 0 to 15.',
});

const CONTAINMENT = param({
  name: 'containment',
  type: 'text',
  optional: true,
  description:
    'Which cells to include: "center", "full", "overlapping" or "overlapping_bbox". Without it, "center".',
});

const CELLS = param({
  name: 'cells',
  type: 'cells',
  description: 'A range of cells, all at one resolution.',
});

// The h3-js flag for each containment.
const FLAGS: Record<string, string> = {
  center: 'containmentCenter',
  full: 'containmentFull',
  overlapping: 'containmentOverlapping',
  overlapping_bbox: 'containmentOverlappingBbox',
};

// A polygon is refused when its bounding box holds more cells than this,
// which is ten times the most rows a result can have. H3 sets aside memory
// for every cell of the bounding box, so a polygon that is far too large
// would otherwise run out of memory, not fail with a message.
const MAX_CELLS_IN_BOUNDS = 1000000;

const EARTH_RADIUS_KM = 6371.007180918475;
const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** About how many cells at a resolution the bounding box of a ring holds. */
function cellsInBounds(h3: H3, rings: Polygon, res: number): number {
  // The first ring is the outline.
  const outline = rings.slice(0, 1).flat();
  const lats = outline.map((point) => point[0]);
  const lngs = outline.map((point) => point[1]);
  const south = Math.max(Math.min(...lats), -90);
  const north = Math.min(Math.max(...lats), 90);
  // Like H3, take a polygon wider than 180 degrees to cross the
  // antimeridian, and so to be the narrower way around.
  let width = Math.max(...lngs) - Math.min(...lngs);
  if (width > 180) {
    width = 360 - width;
  }
  const area =
    EARTH_RADIUS_KM ** 2 *
    radians(width) *
    (Math.sin(radians(north)) - Math.sin(radians(south)));
  return area / h3.getHexagonAreaAvg(res, 'km2');
}

/**
 * Returns the area of a ring on the unit sphere. Each edge goes the shorter
 * way around.
 */
function ringArea(ring: Polygon[number]): number {
  let sum = 0;
  // Each edge, starting with the one from the last point to the first.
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

/** Estimates the cells at a resolution in a polygon. */
function cellsInPolygon(h3: H3, rings: Polygon, res: number): number {
  // The first ring is the outline, and the others are holes in it.
  const area = rings
    .map(ringArea)
    .reduce((outline, hole) => Math.max(outline - hole, 0));
  return (area * EARTH_RADIUS_KM ** 2) / h3.getHexagonAreaAvg(res, 'km2');
}

/** Refuses a polygon that is far too large for the resolution. */
function checkSize(h3: H3, rings: Polygon, res: number): void {
  const estimate = cellsInBounds(h3, rings, res);
  if (estimate > MAX_CELLS_IN_BOUNDS) {
    const about = Number(estimate.toPrecision(2));
    throw new Error(
      `the polygon is too large for resolution ${res}: its bounding box holds about ${about} cells`,
    );
  }
}

function polygonToCells(h3: H3, rings: Polygon, res: number): string[] {
  checkSize(h3, rings, res);
  return h3.polygonToCells(rings, res);
}

function polygonToCellsExperimental(
  h3: H3,
  rings: Polygon,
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
  checkSize(h3, rings, res);
  return h3.polygonToCellsExperimental(rings, res, flag);
}

/** The rings of a polygon that is given as WKT. */
function fromWkt(wkt: string): Polygon {
  const rings = polygonFromWkt(wkt);
  if (!rings) {
    throw new Error('wkt must be a WKT POLYGON');
  }
  return rings;
}

/** The rings of a polygon that is given as GeoJSON. */
function fromGeoJson(geojson: string): Polygon {
  const rings = polygonFromGeoJson(geojson);
  if (!rings) {
    throw new Error('geojson must be a GeoJSON Polygon');
  }
  return rings;
}

const WKT = param({ name: 'wkt', type: 'text', description: 'A WKT POLYGON.' });
const GEOJSON = param({
  name: 'geojson',
  type: 'text',
  description: 'A GeoJSON Polygon.',
});
const CELLS_IN_POLYGON = returns('column', 'Each cell, in no order.');

/** The polygons of a set of cells, as rings of [latitude, longitude]. */
const multiPolygon = (h3: H3, cells: string[]): Polygon[] =>
  h3.cellsToMultiPolygon(cells);

export const regions: FunctionDef[] = [
  define({
    name: 'POLYGON_WKT_TO_CELLS',
    group: 'regions',
    description: 'The cells whose centers are in a polygon that is WKT.',
    params: [WKT, RES],
    returns: CELLS_IN_POLYGON,
    estimate: (h3, wkt, res) => cellsInPolygon(h3, fromWkt(wkt), res),
    impl: (h3, wkt, res) => polygonToCells(h3, fromWkt(wkt), res),
  }),
  define({
    name: 'POLYGON_GEOJSON_TO_CELLS',
    group: 'regions',
    description: 'The cells whose centers are in a polygon that is GeoJSON.',
    params: [GEOJSON, RES],
    returns: CELLS_IN_POLYGON,
    estimate: (h3, geojson, res) =>
      cellsInPolygon(h3, fromGeoJson(geojson), res),
    impl: (h3, geojson, res) => polygonToCells(h3, fromGeoJson(geojson), res),
  }),
  define({
    name: 'POLYGON_WKT_TO_CELLS_EXPERIMENTAL',
    group: 'regions',
    description: 'The cells in a polygon that is WKT, with a choice of which.',
    params: [WKT, RES, CONTAINMENT],
    returns: CELLS_IN_POLYGON,
    estimate: (h3, wkt, res) => cellsInPolygon(h3, fromWkt(wkt), res),
    impl: (h3, wkt, res, containment) =>
      polygonToCellsExperimental(h3, fromWkt(wkt), res, containment),
  }),
  define({
    name: 'POLYGON_GEOJSON_TO_CELLS_EXPERIMENTAL',
    group: 'regions',
    description:
      'The cells in a polygon that is GeoJSON, with a choice of which.',
    params: [GEOJSON, RES, CONTAINMENT],
    returns: CELLS_IN_POLYGON,
    estimate: (h3, geojson, res) =>
      cellsInPolygon(h3, fromGeoJson(geojson), res),
    impl: (h3, geojson, res, containment) =>
      polygonToCellsExperimental(h3, fromGeoJson(geojson), res, containment),
  }),
  define({
    name: 'CELLS_TO_MULTI_POLYGON_WKT',
    group: 'regions',
    description: 'The outline of a set of cells, as WKT.',
    params: [CELLS],
    returns: { shape: 'value', description: 'A WKT MULTIPOLYGON.' },
    impl: (h3, cells) => multiPolygonWkt(multiPolygon(h3, cells)),
  }),
  define({
    name: 'CELLS_TO_MULTI_POLYGON_GEOJSON',
    group: 'regions',
    description: 'The outline of a set of cells, as GeoJSON.',
    params: [CELLS],
    returns: { shape: 'value', description: 'A GeoJSON MultiPolygon.' },
    impl: (h3, cells) => multiPolygonGeoJson(multiPolygon(h3, cells)),
  }),
];
