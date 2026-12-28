// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Reads a polygon from WKT or GeoJSON text. The result is an array of
// rings, the outline and then any holes, each an array of [latitude,
// longitude] points as H3 takes them. The text has longitude first.

const NUMBER = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?`;
const WKT_POLYGON = /^\s*POLYGON\s*\((.*)\)\s*$/is;
const WKT_RING = /\s*\(([^()]*)\)\s*(,|$)/y;
const WKT_POINT = new RegExp(String.raw`^\s*(${NUMBER})\s+(${NUMBER})\s*$`);

/**
 * A ring as H3 takes it: without the last point when it repeats the
 * first, and with three points or more. Otherwise, null.
 */
function ring(points) {
  if (points.some((point) => !point.every(Number.isFinite))) {
    return null;
  }
  const first = points[0];
  const last = points[points.length - 1];
  const open =
    points.length > 1 && first[0] === last[0] && first[1] === last[1]
      ? points.slice(0, -1)
      : points;
  return open.length >= 3 ? open : null;
}

function wktRing(text) {
  const points = [];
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
export function polygonFromWkt(text) {
  const polygon = WKT_POLYGON.exec(text);
  if (!polygon) {
    return null;
  }
  const body = polygon[1];
  const rings = [];
  let position = 0;
  for (;;) {
    WKT_RING.lastIndex = position;
    const match = WKT_RING.exec(body);
    const points = match && wktRing(match[1]);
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

function geoJsonRing(positions) {
  if (
    !Array.isArray(positions) ||
    !positions.every((p) => Array.isArray(p) && p.length >= 2)
  ) {
    return null;
  }
  return ring(positions.map(([lng, lat]) => [lat, lng]));
}

/** The rings of a GeoJSON Polygon, or null if the text is not one. */
export function polygonFromGeoJson(text) {
  let geometry;
  try {
    geometry = JSON.parse(text);
  } catch {
    return null;
  }
  const coordinates = geometry?.type === 'Polygon' && geometry.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length === 0) {
    return null;
  }
  const rings = coordinates.map(geoJsonRing);
  return rings.every(Boolean) ? rings : null;
}
