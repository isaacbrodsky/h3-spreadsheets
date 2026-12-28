// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import { define, param, type FunctionDef } from '../core/definition.ts';
import { canonical } from '../core/types.ts';
const CELL = param({
  name: 'cell',
  type: 'cell',
  description: 'An H3 cell, as text.',
});

const VALUE = param({
  name: 'value',
  type: 'any',
  description: 'The value to check.',
});

export const inspection: FunctionDef[] = [
  define({
    name: 'GET_RESOLUTION',
    group: 'inspection',
    description: 'The resolution of a cell.',
    params: [CELL],
    returns: { shape: 'value', description: 'The resolution, 0 to 15.' },
    impl: (h3, cell) => h3.getResolution(cell),
  }),
  define({
    name: 'GET_BASE_CELL_NUMBER',
    group: 'inspection',
    description: 'The base cell number of a cell.',
    params: [CELL],
    returns: { shape: 'value', description: 'The base cell number, 0 to 121.' },
    impl: (h3, cell) => h3.getBaseCellNumber(cell),
  }),
  define({
    name: 'GET_INDEX_DIGIT',
    group: 'inspection',
    description: 'The index digit of a cell at a resolution.',
    params: [
      CELL,
      { name: 'res', type: 'int', description: 'The resolution, 1 to 15.' },
    ],
    returns: {
      shape: 'value',
      description: 'The digit, 0 to 6, or 7 if res is finer than the cell.',
    },
    impl: (h3, cell, res) => h3.getIndexDigit(cell, res),
  }),
  define({
    name: 'CONSTRUCT_CELL',
    group: 'inspection',
    description: 'The cell with the given base cell number and digits.',
    params: [
      {
        name: 'base_cell',
        type: 'int',
        description: 'The base cell number, 0 to 121.',
      },
      {
        name: 'digit',
        type: 'ints',
        optional: true,
        repeating: true,
        description:
          'The digit for each resolution, starting at 1, as values or ranges.',
      },
    ],
    returns: { shape: 'value', description: 'The cell, as text.' },
    impl: (h3, baseCell, digits) =>
      // The resolution of the cell is the number of digits.
      h3.constructCell(baseCell, digits, digits.length),
  }),
  define({
    name: 'IS_VALID_CELL',
    group: 'inspection',
    description: 'Whether a value is a valid cell.',
    params: [VALUE],
    returns: { shape: 'value', description: 'TRUE or FALSE.' },
    impl: (h3, value) =>
      typeof value === 'string' && h3.isValidCell(canonical(value)),
  }),
  define({
    name: 'IS_VALID_INDEX',
    group: 'inspection',
    description: 'Whether a value is a valid cell, directed edge or vertex.',
    params: [VALUE],
    returns: { shape: 'value', description: 'TRUE or FALSE.' },
    impl: (h3, value) =>
      typeof value === 'string' && h3.isValidIndex(canonical(value)),
  }),
  define({
    name: 'IS_RES_CLASS_III',
    group: 'inspection',
    description: 'Whether the resolution of a cell has Class III orientation.',
    params: [CELL],
    returns: { shape: 'value', description: 'TRUE or FALSE.' },
    impl: (h3, cell) => h3.isResClassIII(cell),
  }),
  define({
    name: 'IS_PENTAGON',
    group: 'inspection',
    description: 'Whether a cell is a pentagon.',
    params: [CELL],
    returns: { shape: 'value', description: 'TRUE or FALSE.' },
    impl: (h3, cell) => h3.isPentagon(cell),
  }),
  define({
    name: 'GET_ICOSAHEDRON_FACES',
    group: 'inspection',
    description: 'The faces of the icosahedron that a cell intersects.',
    params: [CELL],
    returns: {
      shape: 'column',
      description: 'Each face, 0 to 19, in no particular order.',
    },
    impl: (h3, cell) => h3.getIcosahedronFaces(cell),
  }),
];
