// Copyright 2026 Isaac Brodsky
// Licensed under the Apache License, Version 2.0. See the LICENSE file.

// Splits a polygon along a grid over its bounding box. H3 allocates memory
// for every cell of the bounding box of a polygon, so a long thin polygon
// is given to it a part at a time.

import type { Point, Polygon, Ring } from './geometry.ts';

/** Returns the bounding box of a ring: south, west, north, east. */
export function boundsOf(ring: Ring): [number, number, number, number] {
  const lats = ring.map((point) => point[0]);
  const lngs = ring.map((point) => point[1]);
  return [
    Math.min(...lats),
    Math.min(...lngs),
    Math.max(...lats),
    Math.max(...lngs),
  ];
}

/**
 * Returns the part of a ring on one side of a line of latitude or
 * longitude. `axis` is 0 for latitude and 1 for longitude, and `sign` is 1
 * to keep what is above `bound` and -1 to keep what is below.
 */
function clip(ring: Ring, axis: 0 | 1, bound: number, sign: 1 | -1): Ring {
  const inside = (point: Point): boolean => sign * (point[axis] - bound) >= 0;
  /** Returns the point where the line between two points crosses the bound. */
  const crossing = (from: Point, to: Point): Point => {
    const part = (bound - from[axis]) / (to[axis] - from[axis]);
    const other = axis === 0 ? 1 : 0;
    const point: Point = [bound, bound];
    point[other] = from[other] + part * (to[other] - from[other]);
    return point;
  };
  const kept: Ring = [];
  // Each edge, starting with the one from the last point to the first.
  ring.reduce(
    (from, to) => {
      if (inside(to) !== inside(from)) {
        kept.push(crossing(from, to));
      }
      if (inside(to)) {
        kept.push(to);
      }
      return to;
    },
    ring[ring.length - 1] ?? [0, 0],
  );
  return kept;
}

/** Returns the part of a ring in a box, which can have no points. */
function clipToBox(
  ring: Ring,
  [south, west, north, east]: [number, number, number, number],
): Ring {
  return clip(
    clip(clip(clip(ring, 0, south, 1), 0, north, -1), 1, west, 1),
    1,
    east,
    -1,
  );
}

/**
 * Splits a polygon along a grid of `count` by `count` squares over its
 * bounding box. Returns one part for each square the polygon is in.
 */
export function split(rings: Polygon, count: number): Polygon[] {
  const [south, west, north, east] = boundsOf(rings.slice(0, 1).flat());
  const height = (north - south) / count;
  const width = (east - west) / count;
  const parts: Polygon[] = [];
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      const box: [number, number, number, number] = [
        south + row * height,
        west + column * width,
        // The last row and column end where the bounding box does.
        row === count - 1 ? north : south + (row + 1) * height,
        column === count - 1 ? east : west + (column + 1) * width,
      ];
      const outline = clipToBox(rings.slice(0, 1).flat(), box);
      if (outline.length >= 3) {
        const holes = rings
          .slice(1)
          .map((ring) => clipToBox(ring, box))
          .filter((ring) => ring.length >= 3);
        parts.push([outline, ...holes]);
      }
    }
  }
  return parts;
}
