// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import {
  define,
  param,
  type FunctionDef,
  type H3,
} from '../core/definition.ts';

const ORIGIN = param({
  name: 'origin',
  type: 'cell',
  description: 'The origin cell, as text.',
});

const IJ_ORIGIN = param({
  name: 'origin',
  type: 'cell',
  description: 'The cell the coordinates are relative to, as text.',
});

const DESTINATION = param({
  name: 'destination',
  type: 'cell',
  description: 'The destination cell, as text.',
});

const CENTER = param({
  name: 'origin',
  type: 'cell',
  description: 'The center cell, as text.',
});

const K = param({
  name: 'k',
  type: 'int',
  description: 'The distance in cells, 0 or more.',
});

const CELL = param({
  name: 'cell',
  type: 'cell',
  description: 'An H3 cell, as text.',
});

/** The maximum number of cells in a disk: 3k(k+1)+1. */
const diskSize = (_h3: H3, _origin: string, k: number): number =>
  k < 0 ? 0 : 3 * k * (k + 1) + 1;

export const traversal: FunctionDef[] = [
  define({
    name: 'GRID_DISTANCE',
    group: 'traversal',
    description: 'The distance between two cells, in cells.',
    params: [ORIGIN, DESTINATION],
    returns: { shape: 'value', description: 'The distance, in cells.' },
    impl: (h3, origin, destination) => h3.gridDistance(origin, destination),
  }),
  define({
    name: 'ARE_NEIGHBOR_CELLS',
    group: 'traversal',
    description: 'Whether two cells share an edge.',
    params: [ORIGIN, DESTINATION],
    returns: { shape: 'value', description: 'TRUE or FALSE.' },
    impl: (h3, origin, destination) => h3.areNeighborCells(origin, destination),
  }),
  define({
    name: 'GRID_DISK',
    group: 'traversal',
    description: 'The cells within k cells of an origin cell.',
    params: [CENTER, K],
    returns: {
      shape: 'column',
      description:
        'Each cell within k cells of the origin, in no particular order.',
    },
    size: diskSize,
    impl: (h3, origin, k) => h3.gridDisk(origin, k),
  }),
  define({
    name: 'GRID_DISK_DISTANCES',
    group: 'traversal',
    description:
      'The cells within k cells of an origin cell, each with its distance.',
    params: [CENTER, K],
    returns: {
      shape: 'table',
      description: 'One row per cell: the cell and its distance.',
    },
    size: diskSize,
    impl: (h3, origin, k) =>
      h3
        .gridDiskDistances(origin, k)
        .flatMap((cells, distance) => cells.map((cell) => [cell, distance])),
  }),
  define({
    name: 'GRID_RING',
    group: 'traversal',
    description: 'The cells exactly k cells away from an origin cell.',
    params: [CENTER, K],
    returns: {
      shape: 'column',
      description:
        'Each cell exactly k cells from the origin, in no particular order.',
    },
    // A ring has 6k cells, or the origin alone when k is 0.
    size: (_h3, _origin, k) => (k < 0 ? 0 : Math.max(6 * k, 1)),
    impl: (h3, origin, k) => h3.gridRing(origin, k),
  }),
  define({
    name: 'GRID_PATH_CELLS',
    group: 'traversal',
    description: 'The cells on a path from one cell to another.',
    params: [ORIGIN, DESTINATION],
    returns: {
      shape: 'column',
      description: 'Each cell on the path, from the origin to the destination.',
    },
    size: (h3, origin, destination) => h3.gridDistance(origin, destination) + 1,
    impl: (h3, origin, destination) => h3.gridPathCells(origin, destination),
  }),
  define({
    name: 'CELL_TO_LOCAL_I',
    group: 'traversal',
    description: 'The I coordinate of a cell relative to an origin cell.',
    params: [IJ_ORIGIN, CELL],
    returns: { shape: 'value', description: 'The I coordinate.' },
    impl: (h3, origin, cell) => h3.cellToLocalIj(origin, cell).i,
  }),
  define({
    name: 'CELL_TO_LOCAL_J',
    group: 'traversal',
    description: 'The J coordinate of a cell relative to an origin cell.',
    params: [IJ_ORIGIN, CELL],
    returns: { shape: 'value', description: 'The J coordinate.' },
    impl: (h3, origin, cell) => h3.cellToLocalIj(origin, cell).j,
  }),
  define({
    name: 'CELL_TO_LOCAL_IJ',
    group: 'traversal',
    description:
      'The I and J coordinates of a cell relative to an origin cell.',
    params: [IJ_ORIGIN, CELL],
    returns: {
      shape: 'table',
      description: 'One row: the I coordinate and the J coordinate.',
    },
    impl: (h3, origin, cell) => {
      const { i, j } = h3.cellToLocalIj(origin, cell);
      return [[i, j]];
    },
  }),
  define({
    name: 'LOCAL_IJ_TO_CELL',
    group: 'traversal',
    description: 'The cell at I and J coordinates relative to an origin cell.',
    params: [
      IJ_ORIGIN,
      { name: 'i', type: 'int', description: 'The I coordinate.' },
      { name: 'j', type: 'int', description: 'The J coordinate.' },
    ],
    returns: { shape: 'value', description: 'The cell, as text.' },
    impl: (h3, origin, i, j) => h3.localIjToCell(origin, { i, j }),
  }),
];
