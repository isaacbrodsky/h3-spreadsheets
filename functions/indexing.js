// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

const CELL = {
  name: 'cell',
  type: 'index',
  description: 'An H3 cell, as text.',
};

export const indexing = [
  {
    name: 'LATLNG_TO_CELL',
    group: 'indexing',
    description: 'The H3 cell containing a point.',
    params: [
      { name: 'lat', type: 'number', description: 'Latitude in degrees.' },
      { name: 'lng', type: 'number', description: 'Longitude in degrees.' },
      { name: 'res', type: 'res', description: 'Resolution, 0 to 15.' },
    ],
    returns: { shape: 'value', description: 'The cell, as text.' },
    impl: (h3, lat, lng, res) => h3.latLngToCell(lat, lng, res),
  },
  {
    name: 'CELL_TO_LAT',
    group: 'indexing',
    description: 'The latitude of the center of a cell.',
    params: [CELL],
    returns: { shape: 'value', description: 'Latitude in degrees.' },
    impl: (h3, cell) => h3.cellToLatLng(cell)[0],
  },
  {
    name: 'CELL_TO_LNG',
    group: 'indexing',
    description: 'The longitude of the center of a cell.',
    params: [CELL],
    returns: { shape: 'value', description: 'Longitude in degrees.' },
    impl: (h3, cell) => h3.cellToLatLng(cell)[1],
  },
];
