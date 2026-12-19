import { Coordinates } from '../types';

const EARTH_RADIUS_KM = 6371;

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Rough road factor for Mumbai urban arteries when using straight-line fallback.
 */
export function estimateRoadDistanceKm(a: Coordinates, b: Coordinates): number {
  const straight = haversineDistanceKm(a, b);
  return Math.max(0.5, Number((straight * 1.28).toFixed(2)));
}

export function estimateDurationMinutes(distanceKm: number): number {
  // Average Mumbai corridor speed ~24 km/h
  return Math.max(5, Math.round((distanceKm / 24) * 60));
}

export function polylineLengthKm(points: [number, number][]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineDistanceKm(
      { lat: points[i - 1][0], lng: points[i - 1][1] },
      { lat: points[i][0], lng: points[i][1] }
    );
  }
  return Number(total.toFixed(2));
}

/**
 * Find the closest point index along a polyline to a target coordinate,
 * plus distance from the point to the polyline in km.
 */
export function projectPointOntoPolyline(
  point: Coordinates,
  polyline: [number, number][]
): { index: number; distanceKm: number; cumulativeKm: number } {
  if (polyline.length === 0) {
    return { index: 0, distanceKm: Infinity, cumulativeKm: 0 };
  }

  let bestIndex = 0;
  let bestDist = Infinity;
  let cumulative = 0;
  let bestCumulative = 0;

  for (let i = 0; i < polyline.length; i++) {
    if (i > 0) {
      cumulative += haversineDistanceKm(
        { lat: polyline[i - 1][0], lng: polyline[i - 1][1] },
        { lat: polyline[i][0], lng: polyline[i][1] }
      );
    }
    const d = haversineDistanceKm(point, {
      lat: polyline[i][0],
      lng: polyline[i][1],
    });
    if (d < bestDist) {
      bestDist = d;
      bestIndex = i;
      bestCumulative = cumulative;
    }
  }

  return {
    index: bestIndex,
    distanceKm: Number(bestDist.toFixed(2)),
    cumulativeKm: Number(bestCumulative.toFixed(2)),
  };
}

/**
 * Interpolate a position along a polyline at progress [0, 100].
 */
export function interpolatePolyline(
  polyline: [number, number][],
  progressPct: number
): [number, number] {
  if (polyline.length === 0) return [19.076, 72.8777];
  if (polyline.length === 1 || progressPct <= 0) return polyline[0];
  if (progressPct >= 100) return polyline[polyline.length - 1];

  const segmentLengths: number[] = [];
  let totalLength = 0;
  for (let i = 1; i < polyline.length; i++) {
    const len = haversineDistanceKm(
      { lat: polyline[i - 1][0], lng: polyline[i - 1][1] },
      { lat: polyline[i][0], lng: polyline[i][1] }
    );
    segmentLengths.push(len);
    totalLength += len;
  }

  if (totalLength === 0) return polyline[0];

  const targetDist = (Math.max(0, Math.min(100, progressPct)) / 100) * totalLength;
  let travelled = 0;
  for (let i = 0; i < segmentLengths.length; i++) {
    const segLen = segmentLengths[i];
    if (travelled + segLen >= targetDist && segLen > 0) {
      const ratio = (targetDist - travelled) / segLen;
      const lat = polyline[i][0] + (polyline[i + 1][0] - polyline[i][0]) * ratio;
      const lng = polyline[i][1] + (polyline[i + 1][1] - polyline[i][1]) * ratio;
      return [lat, lng];
    }
    travelled += segLen;
  }
  return polyline[polyline.length - 1];
}

/**
 * Build a smooth fallback corridor polyline between two coordinates when OSRM is unavailable.
 */
export function buildFallbackPolyline(
  start: Coordinates,
  end: Coordinates,
  steps = 12
): [number, number][] {
  const points: [number, number][] = [];
  // Subtle curve simulating urban road deviation
  const midLat = (start.lat + end.lat) / 2;
  const midLng = (start.lng + end.lng) / 2;
  const dLat = end.lat - start.lat;
  const dLng = end.lng - start.lng;
  const offsetLat = -dLng * 0.08;
  const offsetLng = dLat * 0.08;
  const ctrlLat = midLat + offsetLat;
  const ctrlLng = midLng + offsetLng;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const lat = inv * inv * start.lat + 2 * inv * t * ctrlLat + t * t * end.lat;
    const lng = inv * inv * start.lng + 2 * inv * t * ctrlLng + t * t * end.lng;
    points.push([Number(lat.toFixed(5)), Number(lng.toFixed(5))]);
  }
  return points;
}

/**
 * Compute cosine similarity between two heading vectors to check route direction compatibility.
 */
export function directionCosine(
  aStart: Coordinates,
  aEnd: Coordinates,
  bStart: Coordinates,
  bEnd: Coordinates
): number {
  const vAx = aEnd.lng - aStart.lng;
  const vAy = aEnd.lat - aStart.lat;
  const vBx = bEnd.lng - bStart.lng;
  const vBy = bEnd.lat - bStart.lat;

  const magA = Math.hypot(vAx, vAy);
  const magB = Math.hypot(vBx, vBy);
  if (magA === 0 || magB === 0) return 0;
  return (vAx * vBx + vAy * vBy) / (magA * magB);
}

/**
 * Attempt to fetch a real road route from public OSRM API.
 * Falls back cleanly to a clearly labelled demo polyline if offline or rate-limited.
 */
export async function fetchRouteWithFallback(
  start: Coordinates,
  end: Coordinates,
  precomputedPoints?: [number, number][],
  precomputedDistanceKm?: number
): Promise<{
  points: [number, number][];
  distanceKm: number;
  estimatedMinutes: number;
  source: 'osrm' | 'demo_fallback';
}> {
  if (precomputedPoints && precomputedPoints.length >= 2) {
    const dist = precomputedDistanceKm ?? polylineLengthKm(precomputedPoints);
    return {
      points: precomputedPoints,
      distanceKm: Number(dist.toFixed(2)),
      estimatedMinutes: estimateDurationMinutes(dist),
      source: 'demo_fallback',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const route = data?.routes?.[0];
      if (route?.geometry?.coordinates?.length >= 2) {
        const points: [number, number][] = route.geometry.coordinates.map(
          ([lng, lat]: [number, number]) => [lat, lng]
        );
        const distanceKm = Number((route.distance / 1000).toFixed(2));
        const estimatedMinutes = Math.max(5, Math.round(route.duration / 60));
        return { points, distanceKm, estimatedMinutes, source: 'osrm' };
      }
    }
  } catch {
    // Clean fallback below
  }

  const points = buildFallbackPolyline(start, end);
  const distanceKm = estimateRoadDistanceKm(start, end);
  return {
    points,
    distanceKm,
    estimatedMinutes: estimateDurationMinutes(distanceKm),
    source: 'demo_fallback',
  };
}
