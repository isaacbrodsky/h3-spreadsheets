// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import { define, param, type FunctionDef } from '../core/definition.ts';
import { canonical } from '../core/types.ts';
import { pointGeoJson, pointWkt } from './geometry.ts';

const CELL = param({
  name: 'cell',
  type: 'cell',
  description: 'An H3 cell, as text.',
});

const VERTEX = param({
  name: 'vertex',
  type: 'vertex',
  description: 'An H3 vertex, as text.',
});

export const vertexes: FunctionDef[] = [
  define({
    name: 'CELL_TO_VERTEX',
    group: 'vertexes',
    description: 'One of the vertexes of a cell.',
    params: [
      CELL,
      {
        name: 'vertex_num',
        type: 'int',
        description: 'Which vertex: 0 to 5, or 0 to 4 for a pentagon.',
      },
    ],
    returns: { shape: 'value', description: 'The vertex, as text.' },
    impl: (h3, cell, vertexNum) => h3.cellToVertex(cell, vertexNum),
  }),
  define({
    name: 'CELL_TO_VERTEXES',
    group: 'vertexes',
    description: 'The vertexes of a cell.',
    params: [CELL],
    returns: {
      shape: 'column',
      description: 'Each vertex, in vertex_num order.',
    },
    impl: (h3, cell) => h3.cellToVertexes(cell),
  }),
  define({
    name: 'VERTEX_TO_LAT',
    group: 'vertexes',
    description: 'The latitude of a vertex.',
    params: [VERTEX],
    returns: { shape: 'value', description: 'The latitude, in degrees.' },
    impl: (h3, vertex) => h3.vertexToLatLng(vertex)[0],
  }),
  define({
    name: 'VERTEX_TO_LNG',
    group: 'vertexes',
    description: 'The longitude of a vertex.',
    params: [VERTEX],
    returns: { shape: 'value', description: 'The longitude, in degrees.' },
    impl: (h3, vertex) => h3.vertexToLatLng(vertex)[1],
  }),
  define({
    name: 'VERTEX_TO_LATLNG',
    group: 'vertexes',
    description: 'The latitude and longitude of a vertex.',
    params: [VERTEX],
    returns: {
      shape: 'table',
      description: 'One row: the latitude and the longitude, in degrees.',
    },
    impl: (h3, vertex) => [h3.vertexToLatLng(vertex)],
  }),
  define({
    name: 'VERTEX_TO_LATLNG_WKT',
    group: 'vertexes',
    description: 'The position of a vertex as a WKT point.',
    params: [VERTEX],
    returns: { shape: 'value', description: 'A WKT POINT.' },
    impl: (h3, vertex) => pointWkt(h3.vertexToLatLng(vertex)),
  }),
  define({
    name: 'VERTEX_TO_LATLNG_GEOJSON',
    group: 'vertexes',
    description: 'The position of a vertex as a GeoJSON point.',
    params: [VERTEX],
    returns: { shape: 'value', description: 'A GeoJSON Point.' },
    impl: (h3, vertex) => pointGeoJson(h3.vertexToLatLng(vertex)),
  }),
  define({
    name: 'IS_VALID_VERTEX',
    group: 'vertexes',
    description: 'Whether a value is a valid vertex.',
    params: [
      { name: 'value', type: 'any', description: 'The value to check.' },
    ],
    returns: { shape: 'value', description: 'TRUE or FALSE.' },
    impl: (h3, value) =>
      typeof value === 'string' && h3.isValidVertex(canonical(value)),
  }),
];
