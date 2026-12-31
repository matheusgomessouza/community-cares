import type { LatLng } from "./polyline";

// expo-maps has no "fit bounds" call, so the app finds the camera itself with
// Web Mercator math. The map draws a world of 256 * 2^zoom points.
const TILE = 256;
const MIN_ZOOM = 3;
const MAX_ZOOM = 17;
// The sheet can cover most of the screen; below this height the route would
// fit in a strip too thin to read.
const MIN_FREE_HEIGHT = 120;

export interface MapViewport {
  width: number;
  height: number;
  // Points that the top bar and the sheet cover.
  top: number;
  bottom: number;
  padding: number;
}

function mercatorY(latitude: number) {
  const sin = Math.sin((latitude * Math.PI) / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
}

function latitudeOf(y: number) {
  return (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
}

export function fitRoute(path: LatLng[], viewport: MapViewport) {
  const xs = path.map((point) => (point.longitude + 180) / 360);
  const ys = path.map((point) => mercatorY(point.latitude));
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const freeWidth = Math.max(viewport.width - 2 * viewport.padding, 1);
  const freeHeight = Math.max(
    viewport.height - viewport.top - viewport.bottom - 2 * viewport.padding,
    MIN_FREE_HEIGHT
  );
  // A route of 1 point, or a straight north-south line, has a span of 0.
  const spanX = Math.max(maxX - minX, 1e-9);
  const spanY = Math.max(maxY - minY, 1e-9);
  const zoom = Math.min(
    MAX_ZOOM,
    Math.max(MIN_ZOOM, Math.log2(Math.min(freeWidth / (spanX * TILE), freeHeight / (spanY * TILE))))
  );

  // The free area sits between the top bar and the sheet, so its center is
  // above the screen center when the sheet is taller than the top bar. The
  // camera moves south by that offset to put the route in the free area.
  const world = TILE * 2 ** zoom;
  const offset = (viewport.bottom - viewport.top) / 2 / world;
  const centerY = (minY + maxY) / 2 + offset;
  return {
    latitude: latitudeOf(centerY),
    longitude: ((minX + maxX) / 2) * 360 - 180,
    zoom,
  };
}
