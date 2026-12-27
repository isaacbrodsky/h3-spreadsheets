// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

import packageJson from '../package.json' with { type: 'json' };

const RES = { name: 'res', type: 'res', description: 'Resolution, 0 to 15.' };

export const miscellaneous = [
  {
    name: 'GET_NUM_CELLS',
    group: 'miscellaneous',
    description: 'The number of cells at a resolution.',
    params: [RES],
    returns: { shape: 'value', description: 'The number of cells.' },
    impl: (h3, res) => h3.getNumCells(res),
  },
  {
    name: 'GET_RES0_CELLS',
    group: 'miscellaneous',
    description: 'The cells at resolution 0.',
    params: [],
    returns: { shape: 'column', description: 'Each of the 122 cells.' },
    impl: (h3) => h3.getRes0Cells(),
  },
  {
    name: 'GET_PENTAGONS',
    group: 'miscellaneous',
    description: 'The pentagons at a resolution.',
    params: [RES],
    returns: { shape: 'column', description: 'Each of the 12 pentagons.' },
    impl: (h3, res) => h3.getPentagons(res),
  },
  {
    name: 'DEGS_TO_RADS',
    group: 'miscellaneous',
    description: 'An angle in degrees, in radians.',
    params: [
      { name: 'degrees', type: 'number', description: 'An angle in degrees.' },
    ],
    returns: { shape: 'value', description: 'The angle in radians.' },
    impl: (h3, degrees) => h3.degsToRads(degrees),
  },
  {
    name: 'RADS_TO_DEGS',
    group: 'miscellaneous',
    description: 'An angle in radians, in degrees.',
    params: [
      { name: 'radians', type: 'number', description: 'An angle in radians.' },
    ],
    returns: { shape: 'value', description: 'The angle in degrees.' },
    impl: (h3, radians) => h3.radsToDegs(radians),
  },
  {
    name: 'VERSION',
    group: 'miscellaneous',
    description: 'The version of these H3 functions.',
    params: [],
    returns: { shape: 'value', description: 'The version, such as 1.2.3.' },
    impl: () => packageJson.version,
  },
];
