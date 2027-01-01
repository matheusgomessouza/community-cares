import axios from "axios";

import type { AppLocale } from "@i18n/index";
import { postRoute } from "./community-cares";
import { decodePolyline, type LatLng } from "./polyline";
import { SessionExpiredError } from "./session";

export type { LatLng };

// The contract with the server route POST /routes (SOT ADR-003).
export const ROUTE_MODES = ["walk", "drive", "transit"] as const;
export type RouteMode = (typeof ROUTE_MODES)[number];

export interface WalkStep {
  kind: "walk";
  durationSeconds: number;
  distanceMeters: number;
}

export interface TransitStep {
  kind: "transit";
  vehicle?: string;
  line?: string;
  headsign?: string;
  departureStop?: string;
  arrivalStop?: string;
  departureTime?: string;
  stopCount?: number;
  durationSeconds: number;
}

export type RouteStep = WalkStep | TransitStep;

export interface Route {
  mode: RouteMode;
  durationSeconds: number;
  distanceMeters: number;
  path: LatLng[];
  steps: RouteStep[];
}

export type RouteFailure = "limit" | "unavailable" | "no_route" | "no_location" | "session";

export type RouteResult = { ok: true; route: Route } | { ok: false; reason: RouteFailure };

const UNAVAILABLE: RouteResult = { ok: false, reason: "unavailable" };

// The server sends a line of up to 100 000 characters and up to 5 legs of
// 1000 steps (compute-route.ts). A larger answer is wrong, and the app refuses
// it before it decodes the line or lists the steps.
export const MAX_POLYLINE_LENGTH = 100_000;
export const MAX_ROUTE_STEPS = 5_000;

// The decoder accepts deltas of about 5000 degrees, so a wrong line can place
// a point outside the map.
function isOnEarth(point: LatLng): boolean {
  return Math.abs(point.latitude) <= 90 && Math.abs(point.longitude) <= 180;
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function optionalText(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

function parseStep(value: unknown): RouteStep | null {
  if (typeof value !== "object" || value === null) return null;
  const step = value as Record<string, unknown>;
  if (!isCount(step.durationSeconds)) return null;
  if (step.kind === "walk") {
    if (!isCount(step.distanceMeters)) return null;
    return { kind: "walk", durationSeconds: step.durationSeconds, distanceMeters: step.distanceMeters };
  }
  if (step.kind !== "transit") return null;
  return {
    kind: "transit",
    vehicle: optionalText(step.vehicle),
    line: optionalText(step.line),
    headsign: optionalText(step.headsign),
    departureStop: optionalText(step.departureStop),
    arrivalStop: optionalText(step.arrivalStop),
    departureTime: optionalText(step.departureTime),
    stopCount: isCount(step.stopCount) ? step.stopCount : undefined,
    durationSeconds: step.durationSeconds,
  };
}

export function parseRoute(data: unknown, mode: RouteMode): Route | null {
  if (typeof data !== "object" || data === null) return null;
  const body = data as Record<string, unknown>;
  if (body.mode !== mode || !isCount(body.durationSeconds) || !isCount(body.distanceMeters)) {
    return null;
  }
  if (typeof body.polyline !== "string" || !Array.isArray(body.steps)) return null;
  if (body.polyline.length > MAX_POLYLINE_LENGTH || body.steps.length > MAX_ROUTE_STEPS) {
    return null;
  }
  const path = decodePolyline(body.polyline);
  // A line needs 2 points; a shorter path draws nothing on the map.
  if (path.length < 2 || !path.every(isOnEarth)) return null;
  const steps = body.steps.map(parseStep);
  if (steps.some((step) => step === null)) return null;
  return {
    mode,
    durationSeconds: body.durationSeconds,
    distanceMeters: body.distanceMeters,
    path,
    steps: steps as RouteStep[],
  };
}

// Another 429 or 404, such as one from the host, does not name the cause, so
// only the reason in the body counts.
function failureOf(error: unknown): RouteFailure {
  if (error instanceof SessionExpiredError) return "session";
  if (!axios.isAxiosError(error)) return "unavailable";
  const reason = (error.response?.data as { reason?: unknown } | null | undefined)?.reason;
  const status = error.response?.status;
  if (status === 429 && reason === "limit") return "limit";
  if (status === 404 && (reason === "no_route" || reason === "no_location")) return reason;
  return "unavailable";
}

export async function requestRoute(
  origin: LatLng,
  locationId: number,
  mode: RouteMode,
  locale: AppLocale
): Promise<RouteResult> {
  try {
    const { status, data } = await postRoute({
      origin: { latitude: origin.latitude, longitude: origin.longitude },
      locationId,
      mode,
      locale,
    });
    const route = status === 200 ? parseRoute(data, mode) : null;
    return route ? { ok: true, route } : UNAVAILABLE;
  } catch (error) {
    return { ok: false, reason: failureOf(error) };
  }
}
