export type ChatScope = "global" | "same-ip" | "nearby" | "private";

export interface GeoCoords {
  latitude: number;
  longitude: number;
}

export const NEARBY_RADII: { value: number; label: string }[] = [
  { value: 500, label: "500 m" },
  { value: 1000, label: "1 km" },
  { value: 2000, label: "2 km" },
  { value: 5000, label: "5 km" },
  { value: 10000, label: "10 km" },
];

export const DEFAULT_NEARBY_RADIUS = 500;
export const MIN_NEARBY_RADIUS = 100;
export const MAX_NEARBY_RADIUS = 50_000;

const EARTH_RADIUS_M = 6_371_000;

/**
 * Rounds coordinates to 4 decimal places (~11 m grid) for privacy.
 */
export function roundCoord(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/**
 * Computes great-circle distance in meters between two WGS84 points.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

/**
 * Computes a fast SQL bounding box around a point so Postgres narrows rows
 * before exact Haversine filtering.
 */
export function getBoundingBox(lat: number, lng: number, radiusMeters: number) {
  const latDelta = radiusMeters / 111_320;
  const cosLat = Math.max(0.01, Math.cos((lat * Math.PI) / 180));
  const lngDelta = radiusMeters / (111_320 * cosLat);
  return {
    minLat: Math.max(-90, lat - latDelta),
    maxLat: Math.min(90, lat + latDelta),
    minLng: Math.max(-180, lng - lngDelta),
    maxLng: Math.min(180, lng + lngDelta),
  };
}

export function formatDistance(meters: number): string {
  if (meters < 50) return "Nearby";
  if (meters < 1000) return `~${Math.round(meters / 10) * 10}m`;
  return `~${(meters / 1000).toFixed(1)}km`;
}

export function formatRadiusLabel(radiusMeters: number): string {
  const preset = NEARBY_RADII.find((r) => r.value === radiusMeters);
  if (preset) return preset.label;
  if (radiusMeters < 1000) return `${radiusMeters} m`;
  return `${(radiusMeters / 1000).toFixed(radiusMeters % 1000 === 0 ? 0 : 1)} km`;
}

export function isValidCoords(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}
