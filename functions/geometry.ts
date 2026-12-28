// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Geometry as text. Coordinates are in degrees, longitude first, as WKT
// and GeoJSON have them. H3 gives points as [latitude, longitude].

/** A point as H3 gives it: [latitude, longitude]. */
export type Point = [number, number];

/** The points of a ring or of a line. */
export type Ring = Point[];

/** A polygon is an array of rings: the outline, then any holes. */
export type Polygon = Ring[];

/** A coordinate to 15 significant digits, as h3-sqlite3 writes them. */
function coordinate(value: number): string {
  return String(Number(value.toPrecision(15)));
}

function position([lat, lng]: Point, separator: string): string {
  return coordinate(lng) + separator + coordinate(lat);
}

/** The points of a ring, with the first repeated at the end to close it. */
function closed(points: Ring): Ring {
  const first = points[0];
  return first ? [...points, first] : points;
}

export function pointWkt(point: Point): string {
  return `POINT(${position(point, ' ')})`;
}

export function pointGeoJson(point: Point): string {
  return `{"type":"Point","coordinates":[${position(point, ',')}]}`;
}

function ringWkt(points: Ring): string {
  const positions = closed(points).map((point) => position(point, ' '));
  return `(${positions.join(',')})`;
}

function ringGeoJson(points: Ring): string {
  const positions = closed(points).map((point) => `[${position(point, ',')}]`);
  return `[${positions.join(',')}]`;
}

const ringsWkt = (rings: Polygon): string =>
  `(${rings.map(ringWkt).join(',')})`;
const ringsGeoJson = (rings: Polygon): string =>
  `[${rings.map(ringGeoJson).join(',')}]`;

export function polygonWkt(rings: Polygon): string {
  return `POLYGON${ringsWkt(rings)}`;
}

export function multiPolygonWkt(polygons: readonly Polygon[]): string {
  return `MULTIPOLYGON(${polygons.map(ringsWkt).join(',')})`;
}

export function multiPolygonGeoJson(polygons: readonly Polygon[]): string {
  const coordinates = polygons.map(ringsGeoJson).join(',');
  return `{"type":"MultiPolygon","coordinates":[${coordinates}]}`;
}

export function polygonGeoJson(rings: Polygon): string {
  return `{"type":"Polygon","coordinates":${ringsGeoJson(rings)}}`;
}

export function lineWkt(points: Ring): string {
  const positions = points.map((point) => position(point, ' '));
  return `LINESTRING(${positions.join(',')})`;
}

export function lineGeoJson(points: Ring): string {
  const positions = points.map((point) => `[${position(point, ',')}]`);
  return `{"type":"LineString","coordinates":[${positions.join(',')}]}`;
}
