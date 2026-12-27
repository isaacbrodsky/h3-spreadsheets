// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Geometry as text. Coordinates are in degrees, longitude first, as WKT
// and GeoJSON have them. H3 gives points as [latitude, longitude].

/** A coordinate to 15 significant digits, as h3-sqlite3 writes them. */
function coordinate(value) {
  return String(Number(value.toPrecision(15)));
}

function position([lat, lng], separator) {
  return coordinate(lng) + separator + coordinate(lat);
}

/** The points of a ring, with the first repeated at the end to close it. */
function closed(points) {
  return points.length ? [...points, points[0]] : points;
}

export function pointWkt(point) {
  return `POINT(${position(point, ' ')})`;
}

export function pointGeoJson(point) {
  return `{"type":"Point","coordinates":[${position(point, ',')}]}`;
}

function ringWkt(points) {
  const positions = closed(points).map((point) => position(point, ' '));
  return `(${positions.join(',')})`;
}

function ringGeoJson(points) {
  const positions = closed(points).map((point) => `[${position(point, ',')}]`);
  return `[${positions.join(',')}]`;
}

const ringsWkt = (rings) => `(${rings.map(ringWkt).join(',')})`;
const ringsGeoJson = (rings) => `[${rings.map(ringGeoJson).join(',')}]`;

/** A polygon is an array of rings: the outline, then any holes. */
export function polygonWkt(rings) {
  return `POLYGON${ringsWkt(rings)}`;
}

export function multiPolygonWkt(polygons) {
  return `MULTIPOLYGON(${polygons.map(ringsWkt).join(',')})`;
}

export function multiPolygonGeoJson(polygons) {
  const coordinates = polygons.map(ringsGeoJson).join(',');
  return `{"type":"MultiPolygon","coordinates":[${coordinates}]}`;
}

export function polygonGeoJson(rings) {
  return `{"type":"Polygon","coordinates":${ringsGeoJson(rings)}}`;
}

export function lineWkt(points) {
  const positions = points.map((point) => position(point, ' '));
  return `LINESTRING(${positions.join(',')})`;
}

export function lineGeoJson(points) {
  const positions = points.map((point) => `[${position(point, ',')}]`);
  return `{"type":"LineString","coordinates":[${positions.join(',')}]}`;
}
