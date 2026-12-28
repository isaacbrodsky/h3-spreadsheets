// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import {
  define,
  param,
  type FunctionDef,
  type H3,
} from '../core/definition.ts';

const CELL = param({
  name: 'cell',
  type: 'cell',
  description: 'An H3 cell, as text.',
});

const COARSER_RES = param({
  name: 'res',
  type: 'res',
  optional: true,
  description: 'A coarser resolution. Without it, one resolution coarser.',
});

const FINER_RES = param({
  name: 'res',
  type: 'res',
  optional: true,
  description: 'A finer resolution. Without it, one resolution finer.',
});

const CELLS = param({
  name: 'cells',
  type: 'cells',
  description: 'A range of cells.',
});

/** The resolution to use when the argument is left out. */
function resOr(
  h3: H3,
  cell: string,
  res: number | undefined,
  step: number,
): number {
  return res ?? h3.getResolution(cell) + step;
}

export const hierarchy: FunctionDef[] = [
  define({
    name: 'CELL_TO_PARENT',
    group: 'hierarchy',
    description: 'The ancestor of a cell at a coarser resolution.',
    params: [CELL, COARSER_RES],
    returns: { shape: 'value', description: 'The ancestor cell, as text.' },
    impl: (h3, cell, res) => h3.cellToParent(cell, resOr(h3, cell, res, -1)),
  }),
  define({
    name: 'CELL_TO_CENTER_CHILD',
    group: 'hierarchy',
    description: 'The center descendant of a cell at a finer resolution.',
    params: [CELL, FINER_RES],
    returns: { shape: 'value', description: 'The descendant cell, as text.' },
    impl: (h3, cell, res) =>
      h3.cellToCenterChild(cell, resOr(h3, cell, res, 1)),
  }),
  define({
    name: 'CELL_TO_CHILDREN_SIZE',
    group: 'hierarchy',
    description: 'How many descendants a cell has at a finer resolution.',
    params: [CELL, FINER_RES],
    returns: { shape: 'value', description: 'The number of descendants.' },
    impl: (h3, cell, res) =>
      h3.cellToChildrenSize(cell, resOr(h3, cell, res, 1)),
  }),
  define({
    name: 'CELL_TO_CHILD_POS',
    group: 'hierarchy',
    description: 'The position of a cell among the descendants of an ancestor.',
    params: [
      { name: 'child', type: 'cell', description: 'The child cell, as text.' },
      {
        name: 'parent_res',
        type: 'res',
        description: 'The resolution of the ancestor.',
      },
    ],
    returns: { shape: 'value', description: 'The position, from 0.' },
    impl: (h3, child, parentRes) => h3.cellToChildPos(child, parentRes),
  }),
  define({
    name: 'CHILD_POS_TO_CELL',
    group: 'hierarchy',
    description: 'The descendant of a cell at a position.',
    params: [
      { name: 'pos', type: 'whole', description: 'The position, from 0.' },
      {
        name: 'parent',
        type: 'cell',
        description: 'The parent cell, as text.',
      },
      {
        name: 'child_res',
        type: 'res',
        description: 'The resolution of the descendant.',
      },
    ],
    returns: { shape: 'value', description: 'The descendant cell, as text.' },
    impl: (h3, pos, parent, childRes) =>
      h3.childPosToCell(pos, parent, childRes),
  }),
  define({
    name: 'CELL_TO_CHILDREN',
    group: 'hierarchy',
    description: 'The descendants of a cell at a finer resolution.',
    params: [CELL, FINER_RES],
    returns: { shape: 'column', description: 'Each descendant cell.' },
    size: (h3, cell, res) =>
      h3.cellToChildrenSize(cell, resOr(h3, cell, res, 1)),
    impl: (h3, cell, res) => h3.cellToChildren(cell, resOr(h3, cell, res, 1)),
  }),
  define({
    name: 'COMPACT_CELLS',
    group: 'hierarchy',
    description: 'The smallest set of cells that covers the same area.',
    params: [CELLS],
    returns: {
      shape: 'column',
      description: 'Each cell of the compacted set, in no order.',
    },
    impl: (h3, cells) => h3.compactCells(cells),
  }),
  define({
    name: 'UNCOMPACT_CELLS',
    group: 'hierarchy',
    description: 'The cells at one resolution that a set of cells covers.',
    params: [
      CELLS,
      { name: 'res', type: 'res', description: 'The resolution, 0 to 15.' },
    ],
    returns: {
      shape: 'column',
      description: 'Each cell at the resolution, in no order.',
    },
    // A cell finer than the resolution is not counted. H3 reports it.
    size: (h3, cells, res) =>
      cells.reduce(
        (n, cell) =>
          h3.getResolution(cell) > res
            ? n
            : n + h3.cellToChildrenSize(cell, res),
        0,
      ),
    impl: (h3, cells, res) => h3.uncompactCells(cells, res),
  }),
];
