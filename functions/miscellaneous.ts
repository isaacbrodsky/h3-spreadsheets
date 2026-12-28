// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import { define, param, type FunctionDef } from '../core/definition.ts';
// The version of the H3 library that h3-js is built from, which h3-js
// records in its H3_VERSION file but does not export. A test checks this
// against that file, so it has to change when h3-js is updated.
export const H3_VERSION = '4.5.0';

const RES = param({
  name: 'res',
  type: 'res',
  description: 'Resolution, 0 to 15.',
});

export const miscellaneous: FunctionDef[] = [
  define({
    name: 'GET_NUM_CELLS',
    group: 'miscellaneous',
    description: 'The number of cells at a resolution.',
    params: [RES],
    returns: { shape: 'value', description: 'The number of cells.' },
    impl: (h3, res) => h3.getNumCells(res),
  }),
  define({
    name: 'GET_RES0_CELLS',
    group: 'miscellaneous',
    description: 'The cells at resolution 0.',
    params: [],
    returns: { shape: 'column', description: 'Each of the 122 cells.' },
    impl: (h3) => h3.getRes0Cells(),
  }),
  define({
    name: 'GET_PENTAGONS',
    group: 'miscellaneous',
    description: 'The pentagons at a resolution.',
    params: [RES],
    returns: { shape: 'column', description: 'Each of the 12 pentagons.' },
    impl: (h3, res) => h3.getPentagons(res),
  }),
  define({
    name: 'DEGS_TO_RADS',
    group: 'miscellaneous',
    description: 'An angle in degrees, in radians.',
    params: [
      { name: 'degrees', type: 'number', description: 'An angle in degrees.' },
    ],
    returns: { shape: 'value', description: 'The angle in radians.' },
    impl: (h3, degrees) => h3.degsToRads(degrees),
  }),
  define({
    name: 'RADS_TO_DEGS',
    group: 'miscellaneous',
    description: 'An angle in radians, in degrees.',
    params: [
      { name: 'radians', type: 'number', description: 'An angle in radians.' },
    ],
    returns: { shape: 'value', description: 'The angle in degrees.' },
    impl: (h3, radians) => h3.radsToDegs(radians),
  }),
  define({
    name: 'VERSION',
    group: 'miscellaneous',
    description: 'The version of the H3 library.',
    params: [],
    returns: { shape: 'value', description: 'The version, such as 4.5.0.' },
    impl: () => H3_VERSION,
  }),
];
