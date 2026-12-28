// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Reads a polygon from WKT or GeoJSON text. The result is an array of
// rings, the outline and then any holes, each an array of [latitude,
// longitude] points as H3 takes them. The text has longitude first.

import type { Point, Polygon, Ring } from './geometry.ts';

const NUMBER = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?`;
const WKT_POLYGON = /^\s*POLYGON\s*\((.*)\)\s*$/is;
const WKT_RING = /\s*\(([^()]*)\)\s*(,|$)/y;
const WKT_POINT = new RegExp(String.raw`^\s*(${NUMBER})\s+(${NUMBER})\s*$`);

/** Whether both of a pair of values are numbers that H3 can take. */
function isPoint(pair: [unknown, unknown]): pair is Point {
  return Number.isFinite(pair[0]) && Number.isFinite(pair[1]);
}

/**
 * A ring as H3 takes it: without the last point when it repeats the
 * first, and with three points or more. Otherwise, null.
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

/** The rings of a WKT POLYGON, or null if the text is not one. */
export function polygonFromWkt(text: string): Polygon | null {
  const body = WKT_POLYGON.exec(text)?.[1];
  if (body === undefined) {
    return null;
  }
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

/** An array of values that are still to be checked. */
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

/** The rings of a GeoJSON Polygon, or null if the text is not one. */
export function polygonFromGeoJson(text: string): Polygon | null {
  let geometry: unknown;
  try {
    geometry = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(geometry) || geometry['type'] !== 'Polygon') {
    return null;
  }
  const coordinates = geometry['coordinates'];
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
