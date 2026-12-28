// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import { define, param, type FunctionDef } from '../core/definition.ts';
import {
  pointGeoJson,
  pointWkt,
  polygonGeoJson,
  polygonWkt,
} from './geometry.ts';

const CELL = param({
  name: 'cell',
  type: 'cell',
  description: 'An H3 cell, as text.',
});

export const indexing: FunctionDef[] = [
  define({
    name: 'LATLNG_TO_CELL',
    group: 'indexing',
    description: 'The cell that contains a point.',
    params: [
      { name: 'lat', type: 'number', description: 'The latitude, in degrees.' },
      {
        name: 'lng',
        type: 'number',
        description: 'The longitude, in degrees.',
      },
      { name: 'res', type: 'res', description: 'The resolution, 0 to 15.' },
    ],
    returns: { shape: 'value', description: 'The cell, as text.' },
    impl: (h3, lat, lng, res) => h3.latLngToCell(lat, lng, res),
  }),
  define({
    name: 'CELL_TO_LAT',
    group: 'indexing',
    description: 'The latitude of the center of a cell.',
    params: [CELL],
    returns: { shape: 'value', description: 'The latitude, in degrees.' },
    impl: (h3, cell) => h3.cellToLatLng(cell)[0],
  }),
  define({
    name: 'CELL_TO_LNG',
    group: 'indexing',
    description: 'The longitude of the center of a cell.',
    params: [CELL],
    returns: { shape: 'value', description: 'The longitude, in degrees.' },
    impl: (h3, cell) => h3.cellToLatLng(cell)[1],
  }),
  define({
    name: 'CELL_TO_LATLNG',
    group: 'indexing',
    description: 'The latitude and longitude of the center of a cell.',
    params: [CELL],
    returns: {
      shape: 'table',
      description: 'One row: the latitude and the longitude, in degrees.',
    },
    impl: (h3, cell) => [h3.cellToLatLng(cell)],
  }),
  define({
    name: 'CELL_TO_LATLNG_WKT',
    group: 'indexing',
    description: 'The center of a cell as a WKT point.',
    params: [CELL],
    returns: { shape: 'value', description: 'A WKT POINT.' },
    impl: (h3, cell) => pointWkt(h3.cellToLatLng(cell)),
  }),
  define({
    name: 'CELL_TO_LATLNG_GEOJSON',
    group: 'indexing',
    description: 'The center of a cell as a GeoJSON point.',
    params: [CELL],
    returns: { shape: 'value', description: 'A GeoJSON Point.' },
    impl: (h3, cell) => pointGeoJson(h3.cellToLatLng(cell)),
  }),
  define({
    name: 'CELL_TO_BOUNDARY',
    group: 'indexing',
    description: 'The latitude and longitude of each corner of a cell.',
    params: [CELL],
    returns: {
      shape: 'table',
      description:
        'One row per corner: its latitude and longitude, in degrees.',
    },
    impl: (h3, cell) => h3.cellToBoundary(cell),
  }),
  define({
    name: 'CELL_TO_BOUNDARY_WKT',
    group: 'indexing',
    description: 'The outline of a cell as a WKT polygon.',
    params: [CELL],
    returns: { shape: 'value', description: 'A WKT POLYGON.' },
    impl: (h3, cell) => polygonWkt([h3.cellToBoundary(cell)]),
  }),
  define({
    name: 'CELL_TO_BOUNDARY_GEOJSON',
    group: 'indexing',
    description: 'The outline of a cell as a GeoJSON polygon.',
    params: [CELL],
    returns: { shape: 'value', description: 'A GeoJSON Polygon.' },
    impl: (h3, cell) => polygonGeoJson([h3.cellToBoundary(cell)]),
  }),
];
