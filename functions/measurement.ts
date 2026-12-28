// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import { define, param, type FunctionDef } from '../core/definition.ts';
// The default unit is kilometers. Upper case is accepted, and an area unit
// can be written without the caret, which is the h3-js name for it: km2.

type Units = readonly [string, ...string[]];

const LENGTH: Units = ['km', 'm', 'rads'];
const AREA: Units = ['km^2', 'm^2', 'rads^2'];
// h3-js has no averages in radians.
const AVERAGE_LENGTH: Units = ['km', 'm'];
const AVERAGE_AREA: Units = ['km^2', 'm^2'];

/** Formats units for a message: "km", "m" or "rads". */
function listOf(units: Units): string {
  const quoted = units.map((unit) => `"${unit}"`);
  const last = quoted.pop();
  return `${quoted.join(', ')} or ${last}`;
}

/** The name h3-js has for a unit. */
const h3Name = (unit: string): string => unit.replace('^', '');

/** Checks the unit argument and returns the h3-js name of the unit. */
function unitFrom(unit: string | undefined, allowed: Units): string {
  const name = unit === undefined ? allowed[0] : unit.trim().toLowerCase();
  if (!allowed.includes(name) && !allowed.map(h3Name).includes(name)) {
    throw new Error(`unit must be ${listOf(allowed)}`);
  }
  return h3Name(name);
}

function unitParam(allowed: Units) {
  return param({
    name: 'unit',
    type: 'text',
    optional: true,
    description: `The unit: ${listOf(allowed)}. Defaults to "${allowed[0]}".`,
  });
}

const RES = param({
  name: 'res',
  type: 'res',
  description: 'The resolution, 0 to 15.',
});

export const measurement: FunctionDef[] = [
  define({
    name: 'CELL_AREA',
    group: 'measurement',
    description: 'The area of a cell.',
    params: [
      { name: 'cell', type: 'cell', description: 'An H3 cell, as text.' },
      unitParam(AREA),
    ],
    returns: { shape: 'value', description: 'The area, in the given unit.' },
    impl: (h3, cell, unit) => h3.cellArea(cell, unitFrom(unit, AREA)),
  }),
  define({
    name: 'EDGE_LENGTH',
    group: 'measurement',
    description: 'The length of a directed edge.',
    params: [
      {
        name: 'edge',
        type: 'edge',
        description: 'An H3 directed edge, as text.',
      },
      unitParam(LENGTH),
    ],
    returns: { shape: 'value', description: 'The length, in the given unit.' },
    impl: (h3, edge, unit) => h3.edgeLength(edge, unitFrom(unit, LENGTH)),
  }),
  define({
    name: 'GREAT_CIRCLE_DISTANCE',
    group: 'measurement',
    description: 'The great-circle distance between two points.',
    params: [
      {
        name: 'lat1',
        type: 'number',
        description: 'The latitude of the first point, in degrees.',
      },
      {
        name: 'lng1',
        type: 'number',
        description: 'The longitude of the first point, in degrees.',
      },
      {
        name: 'lat2',
        type: 'number',
        description: 'The latitude of the second point, in degrees.',
      },
      {
        name: 'lng2',
        type: 'number',
        description: 'The longitude of the second point, in degrees.',
      },
      unitParam(LENGTH),
    ],
    returns: {
      shape: 'value',
      description: 'The distance, in the given unit.',
    },
    impl: (h3, lat1, lng1, lat2, lng2, unit) =>
      h3.greatCircleDistance(
        [lat1, lng1],
        [lat2, lng2],
        unitFrom(unit, LENGTH),
      ),
  }),
  define({
    name: 'GET_HEXAGON_AREA_AVG',
    group: 'measurement',
    description: 'The average area of a hexagon at a resolution.',
    params: [RES, unitParam(AVERAGE_AREA)],
    returns: { shape: 'value', description: 'The area, in the given unit.' },
    impl: (h3, res, unit) =>
      h3.getHexagonAreaAvg(res, unitFrom(unit, AVERAGE_AREA)),
  }),
  define({
    name: 'GET_HEXAGON_EDGE_LENGTH_AVG',
    group: 'measurement',
    description: 'The average length of a hexagon edge at a resolution.',
    params: [RES, unitParam(AVERAGE_LENGTH)],
    returns: { shape: 'value', description: 'The length, in the given unit.' },
    impl: (h3, res, unit) =>
      h3.getHexagonEdgeLengthAvg(res, unitFrom(unit, AVERAGE_LENGTH)),
  }),
];
