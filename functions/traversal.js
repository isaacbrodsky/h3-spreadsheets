// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

export const traversal = [
  {
    name: 'GRID_DISK',
    group: 'traversal',
    description: 'The cells within a number of cells of an origin cell.',
    params: [
      { name: 'origin', type: 'index', description: 'The cell at the center.' },
      { name: 'k', type: 'int', description: 'The distance, in cells.' },
    ],
    returns: {
      shape: 'column',
      description: 'Each cell within k cells of the origin, in no order.',
    },
    // The size H3 gives for a disk: 3k(k+1)+1.
    size: (h3, origin, k) => (k < 0 ? 0 : 3 * k * (k + 1) + 1),
    impl: (h3, origin, k) => h3.gridDisk(origin, k),
  },
];
