// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import { multiPolygonGeoJson, multiPolygonWkt } from './geometry.js';
import { polygonFromGeoJson, polygonFromWkt } from './polygon.js';

const RES = { name: 'res', type: 'res', description: 'Resolution, 0 to 15.' };

const CONTAINMENT = {
  name: 'containment',
  type: 'text',
  optional: true,
  description:
    'Which cells to include: "center", "full", "overlapping" or "overlapping_bbox". Without it, "center".',
};

const CELLS = {
  name: 'cells',
  type: 'indexes',
  description: 'A range of cells, all at one resolution.',
};

// The h3-js flag for each containment, other than "center".
const FLAGS = {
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
const radians = (degrees) => (degrees * Math.PI) / 180;

/** About how many cells at a resolution the bounding box of a ring holds. */
function cellsInBounds(h3, outline, res) {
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

function polygonToCells(h3, rings, res, containment) {
  const name = containment?.trim().toLowerCase() ?? 'center';
  if (name !== 'center' && !(name in FLAGS)) {
    throw new Error(
      'containment must be "center", "full", "overlapping" or "overlapping_bbox"',
    );
  }
  const estimate = cellsInBounds(h3, rings[0], res);
  if (estimate > MAX_CELLS_IN_BOUNDS) {
    const about = Number(estimate.toPrecision(2));
    throw new Error(
      `the polygon is too large for resolution ${res}: its bounding box holds about ${about} cells`,
    );
  }
  return name === 'center'
    ? h3.polygonToCells(rings, res)
    : h3.polygonToCellsExperimental(rings, res, FLAGS[name]);
}

/** The polygons of a set of cells, as rings of [latitude, longitude]. */
const multiPolygon = (h3, cells) => h3.cellsToMultiPolygon(cells);

export const regions = [
  {
    name: 'POLYGON_WKT_TO_CELLS',
    group: 'regions',
    description: 'The cells in a polygon that is given as WKT.',
    params: [
      { name: 'wkt', type: 'text', description: 'A WKT POLYGON.' },
      RES,
      CONTAINMENT,
    ],
    returns: { shape: 'column', description: 'Each cell, in no order.' },
    impl: (h3, wkt, res, containment) => {
      const rings = polygonFromWkt(wkt);
      if (!rings) {
        throw new Error('wkt must be a WKT POLYGON');
      }
      return polygonToCells(h3, rings, res, containment);
    },
  },
  {
    name: 'POLYGON_GEOJSON_TO_CELLS',
    group: 'regions',
    description: 'The cells in a polygon that is given as GeoJSON.',
    params: [
      { name: 'geojson', type: 'text', description: 'A GeoJSON Polygon.' },
      RES,
      CONTAINMENT,
    ],
    returns: { shape: 'column', description: 'Each cell, in no order.' },
    impl: (h3, geojson, res, containment) => {
      const rings = polygonFromGeoJson(geojson);
      if (!rings) {
        throw new Error('geojson must be a GeoJSON Polygon');
      }
      return polygonToCells(h3, rings, res, containment);
    },
  },
  {
    name: 'CELLS_TO_MULTI_POLYGON_WKT',
    group: 'regions',
    description: 'The outline of a set of cells, as WKT.',
    params: [CELLS],
    returns: { shape: 'value', description: 'A WKT MULTIPOLYGON.' },
    impl: (h3, cells) => multiPolygonWkt(multiPolygon(h3, cells)),
  },
  {
    name: 'CELLS_TO_MULTI_POLYGON_GEOJSON',
    group: 'regions',
    description: 'The outline of a set of cells, as GeoJSON.',
    params: [CELLS],
    returns: { shape: 'value', description: 'A GeoJSON MultiPolygon.' },
    impl: (h3, cells) => multiPolygonGeoJson(multiPolygon(h3, cells)),
  },
];
