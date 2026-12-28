// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Reads polygons from WKT or GeoJSON text, which has the longitude first.
// A polygon is an array of rings (the outline, then any holes), each an
// array of points in the order H3 uses: [latitude, longitude].

import type { Point, Polygon, Ring } from './geometry.ts';

const NUMBER = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?`;
const WKT = /^\s*(MULTI)?POLYGON\s*(?:(EMPTY)|\((.*)\))\s*$/is;
const WKT_POLYGON = /\s*\(((?:[^()]*\([^()]*\))*[^()]*)\)\s*(,|$)/y;
const WKT_RING = /\s*\(([^()]*)\)\s*(,|$)/y;
const WKT_POINT = new RegExp(String.raw`^\s*(${NUMBER})\s+(${NUMBER})\s*$`);

/** Whether both values of a pair are finite numbers. */
function isPoint(pair: [unknown, unknown]): pair is Point {
  return Number.isFinite(pair[0]) && Number.isFinite(pair[1]);
}

/**
 * Converts points to a ring for H3, without the last point when it repeats
 * the first. Returns null if a value is not a finite number, or if the
 * ring has fewer than three points.
 */
function ring(points: [unknown, unknown][]): Ring | null {
  if (!points.every(isPoint)) {
    return null;
  }
  const first = points[0];
  const last = points[points.length - 1];
  const open =
    points.length > 1 &&
    first &&
    last &&
    first[0] === last[0] &&
    first[1] === last[1]
      ? points.slice(0, -1)
      : points;
  return open.length >= 3 ? open : null;
}

function wktRing(text: string): Ring | null {
  const points: Point[] = [];
  for (const part of text.split(',')) {
    const match = WKT_POINT.exec(part);
    if (!match) {
      return null;
    }
    points.push([Number(match[2]), Number(match[1])]);
  }
  return ring(points);
}

/** Reads the rings of the body of a WKT POLYGON, or returns null. */
function wktPolygon(body: string): Polygon | null {
  const rings: Ring[] = [];
  let position = 0;
  for (;;) {
    WKT_RING.lastIndex = position;
    const match = WKT_RING.exec(body);
    const points = match && wktRing(String(match[1]));
    if (!points) {
      return null;
    }
    rings.push(points);
    if (match[2] === '') {
      return rings;
    }
    position = WKT_RING.lastIndex;
  }
}

/** Reads the polygons of the body of a WKT MULTIPOLYGON, or returns null. */
function wktMultiPolygon(body: string): Polygon[] | null {
  const polygons: Polygon[] = [];
  let position = 0;
  for (;;) {
    WKT_POLYGON.lastIndex = position;
    const match = WKT_POLYGON.exec(body);
    const rings = match && wktPolygon(String(match[1]));
    if (!rings) {
      return null;
    }
    polygons.push(rings);
    if (match[2] === '') {
      return polygons;
    }
    position = WKT_POLYGON.lastIndex;
  }
}

/**
 * Reads the polygons of a WKT POLYGON or MULTIPOLYGON. Returns null if the
 * text is neither, and no polygons if it is EMPTY.
 */
export function polygonsFromWkt(text: string): Polygon[] | null {
  const match = WKT.exec(text);
  if (!match) {
    return null;
  }
  const [, multi, empty, body = ''] = match;
  if (empty) {
    return [];
  }
  if (multi) {
    return wktMultiPolygon(body);
  }
  const rings = wktPolygon(body);
  return rings && [rings];
}

/** `Array.isArray`, but narrowing to `unknown[]` and not `any[]`. */
function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

/** Whether a value is a GeoJSON position: an array of two values or more. */
function isPosition(value: unknown): value is [unknown, unknown, ...unknown[]] {
  return isArray(value) && value.length >= 2;
}

function geoJsonRing(positions: unknown): Ring | null {
  if (!isArray(positions) || !positions.every(isPosition)) {
    return null;
  }
  return ring(positions.map(([lng, lat]): [unknown, unknown] => [lat, lng]));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Reads the rings of the coordinates of a GeoJSON Polygon, or returns null. */
function geoJsonPolygon(coordinates: unknown): Polygon | null {
  if (!isArray(coordinates) || coordinates.length === 0) {
    return null;
  }
  const rings: Ring[] = [];
  for (const positions of coordinates) {
    const points = geoJsonRing(positions);
    if (!points) {
      return null;
    }
    rings.push(points);
  }
  return rings;
}

/** Reads the polygons of a GeoJSON geometry, or returns null. */
function geoJsonPolygons(geometry: unknown): Polygon[] | null {
  if (!isObject(geometry)) {
    return null;
  }
  const coordinates = geometry['coordinates'];
  if (geometry['type'] === 'Polygon') {
    // A polygon without coordinates is empty.
    if (isArray(coordinates) && coordinates.length === 0) {
      return [];
    }
    const rings = geoJsonPolygon(coordinates);
    return rings && [rings];
  }
  if (geometry['type'] !== 'MultiPolygon' || !isArray(coordinates)) {
    return null;
  }
  const polygons: Polygon[] = [];
  for (const each of coordinates) {
    const rings = geoJsonPolygon(each);
    if (!rings) {
      return null;
    }
    polygons.push(rings);
  }
  return polygons;
}

/**
 * Reads the polygons of a GeoJSON Polygon or MultiPolygon, or of a Feature
 * that has one. Returns null if the text is none of those.
 */
export function polygonsFromGeoJson(text: string): Polygon[] | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  return geoJsonPolygons(
    isObject(value) && value['type'] === 'Feature' ? value['geometry'] : value,
  );
}
