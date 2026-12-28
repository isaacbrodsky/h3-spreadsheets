// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import { define, param, type FunctionDef } from '../core/definition.ts';
import { canonical } from '../core/types.ts';
import { lineGeoJson, lineWkt } from './geometry.ts';

const EDGE = param({
  name: 'edge',
  type: 'edge',
  description: 'An H3 directed edge, as text.',
});

const GROUP = 'directed-edges';

export const directedEdges: FunctionDef[] = [
  define({
    name: 'CELLS_TO_DIRECTED_EDGE',
    group: GROUP,
    description: 'The directed edge from a cell to a neighbor.',
    params: [
      {
        name: 'origin',
        type: 'cell',
        description: 'The origin cell, as text.',
      },
      {
        name: 'destination',
        type: 'cell',
        description: 'The destination cell, a neighbor of the origin, as text.',
      },
    ],
    returns: { shape: 'value', description: 'The directed edge, as text.' },
    impl: (h3, origin, destination) =>
      h3.cellsToDirectedEdge(origin, destination),
  }),
  define({
    name: 'IS_VALID_DIRECTED_EDGE',
    group: GROUP,
    description: 'Whether a value is a valid directed edge.',
    params: [
      { name: 'value', type: 'any', description: 'The value to check.' },
    ],
    returns: { shape: 'value', description: 'TRUE or FALSE.' },
    impl: (h3, value) =>
      typeof value === 'string' && h3.isValidDirectedEdge(canonical(value)),
  }),
  define({
    name: 'GET_DIRECTED_EDGE_ORIGIN',
    group: GROUP,
    description: 'The origin cell of a directed edge.',
    params: [EDGE],
    returns: { shape: 'value', description: 'The origin cell, as text.' },
    impl: (h3, edge) => h3.getDirectedEdgeOrigin(edge),
  }),
  define({
    name: 'GET_DIRECTED_EDGE_DESTINATION',
    group: GROUP,
    description: 'The destination cell of a directed edge.',
    params: [EDGE],
    returns: { shape: 'value', description: 'The destination cell, as text.' },
    impl: (h3, edge) => h3.getDirectedEdgeDestination(edge),
  }),
  define({
    name: 'REVERSE_DIRECTED_EDGE',
    group: GROUP,
    description:
      'The directed edge between the same two cells in the opposite direction.',
    params: [EDGE],
    returns: { shape: 'value', description: 'The directed edge, as text.' },
    impl: (h3, edge) => h3.reverseDirectedEdge(edge),
  }),
  define({
    name: 'DIRECTED_EDGE_TO_CELLS',
    group: GROUP,
    description: 'The origin and destination cells of a directed edge.',
    params: [EDGE],
    returns: {
      shape: 'table',
      description: 'One row: the origin cell and the destination cell.',
    },
    impl: (h3, edge) => [h3.directedEdgeToCells(edge)],
  }),
  define({
    name: 'ORIGIN_TO_DIRECTED_EDGES',
    group: GROUP,
    description: 'The directed edges from a cell to each of its neighbors.',
    params: [
      {
        name: 'origin',
        type: 'cell',
        description: 'The origin cell, as text.',
      },
    ],
    returns: {
      shape: 'column',
      description: 'Each directed edge from the origin.',
    },
    impl: (h3, origin) => h3.originToDirectedEdges(origin),
  }),
  define({
    name: 'DIRECTED_EDGE_TO_BOUNDARY',
    group: GROUP,
    description: 'The points of the boundary of a directed edge.',
    params: [EDGE],
    returns: {
      shape: 'table',
      description: 'One row per point: its latitude and longitude, in degrees.',
    },
    impl: (h3, edge) => h3.directedEdgeToBoundary(edge),
  }),
  define({
    name: 'DIRECTED_EDGE_TO_BOUNDARY_WKT',
    group: GROUP,
    description: 'The boundary of a directed edge as a WKT linestring.',
    params: [EDGE],
    returns: { shape: 'value', description: 'A WKT LINESTRING.' },
    impl: (h3, edge) => lineWkt(h3.directedEdgeToBoundary(edge)),
  }),
  define({
    name: 'DIRECTED_EDGE_TO_BOUNDARY_GEOJSON',
    group: GROUP,
    description: 'The boundary of a directed edge as a GeoJSON linestring.',
    params: [EDGE],
    returns: { shape: 'value', description: 'A GeoJSON LineString.' },
    impl: (h3, edge) => lineGeoJson(h3.directedEdgeToBoundary(edge)),
  }),
];
