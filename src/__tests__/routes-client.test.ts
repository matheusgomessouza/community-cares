import * as SecureStore from "expo-secure-store";

import { decodePolyline } from "@services/polyline";
import { fitRoute, type MapViewport } from "@services/route-camera";
import { MAX_POLYLINE_LENGTH, MAX_ROUTE_STEPS, parseRoute, requestRoute } from "@services/routes";
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from "@services/session";

const mockPost = jest.fn();

jest.mock("axios", () => {
  const actual = jest.requireActual("axios");
  return { ...actual, create: () => ({ post: (...args: unknown[]) => mockPost(...args) }) };
});
jest.mock("../env", () => ({ env: { EXPO_PUBLIC_API: "https://api.example.test" } }));
jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
});

const { __store: store } = SecureStore as unknown as { __store: Map<string, string> };

// The example of the Google polyline algorithm page.
const GOOGLE_EXAMPLE = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";
const GOOGLE_POINTS = [
  { latitude: 38.5, longitude: -120.2 },
  { latitude: 40.7, longitude: -120.95 },
  { latitude: 43.252, longitude: -126.453 },
];
const ORIGIN = { latitude: -26.918437, longitude: -49.065931, accuracy: 5, altitude: 12 };
const WALK = {
  mode: "walk",
  durationSeconds: 754,
  distanceMeters: 950,
  polyline: GOOGLE_EXAMPLE,
  steps: [],
};
const UNAVAILABLE = { ok: false, reason: "unavailable" };
// "??" is a point with no move, so the line keeps the first point of the example.
const lineOfLength = (length: number) =>
  "_p~iF~ps|U" + "??".repeat(Math.floor((length - 10) / 2)) + "?".repeat((length - 10) % 2);
const walkSteps = (count: number) =>
  Array.from({ length: count }, () => ({ kind: "walk", durationSeconds: 1, distanceMeters: 1 }));

function axiosError(status: number, data?: unknown) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    config: { data: JSON.stringify({ origin: ORIGIN }) },
    response: { status, data },
  });
}

let log: jest.SpyInstance;

beforeEach(() => {
  mockPost.mockReset();
  store.clear();
  store.set(ACCESS_TOKEN_KEY, "at-1");
  store.set(REFRESH_TOKEN_KEY, "rt-1");
  log = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => log.mockRestore());

describe("decodePolyline", () => {
  it("decodes the example of the Google algorithm page", () => {
    const points = decodePolyline(GOOGLE_EXAMPLE);

    expect(points).toHaveLength(3);
    points.forEach((point, index) => {
      expect(point.latitude).toBeCloseTo(GOOGLE_POINTS[index].latitude, 5);
      expect(point.longitude).toBeCloseTo(GOOGLE_POINTS[index].longitude, 5);
    });
  });

  it.each([
    ["an empty text", ""],
    ["a value cut in the middle", "_p~iF~ps|"],
    ["a character outside the alphabet", "_p~iF ~ps|U"],
  ])("keeps only the whole points of %s", (_name, encoded) => {
    expect(decodePolyline(encoded).length).toBeLessThanOrEqual(1);
  });
});

describe("parseRoute", () => {
  it("decodes the line of a valid answer", () => {
    expect(parseRoute(WALK, "walk")).toEqual({
      mode: "walk",
      durationSeconds: 754,
      distanceMeters: 950,
      path: expect.any(Array),
      steps: [],
    });
  });

  it("trims the transit texts and drops the empty ones", () => {
    const route = parseRoute(
      {
        ...WALK,
        mode: "transit",
        steps: [
          { kind: "walk", durationSeconds: 120, distanceMeters: 150 },
          {
            kind: "transit",
            vehicle: "BUS",
            line: " 12 ",
            headsign: "",
            arrivalStop: "Catedral",
            stopCount: 5,
            durationSeconds: 360,
            extra: "dropped",
          },
        ],
      },
      "transit"
    );

    expect(route?.steps).toEqual([
      { kind: "walk", durationSeconds: 120, distanceMeters: 150 },
      {
        kind: "transit",
        vehicle: "BUS",
        line: "12",
        headsign: undefined,
        departureStop: undefined,
        arrivalStop: "Catedral",
        departureTime: undefined,
        stopCount: 5,
        durationSeconds: 360,
      },
    ]);
  });

  it("accepts the corners of the map, the longest line and the most steps", () => {
    // (38.5, -120.2) → (90, 180) → (-90, -180)
    const corners = parseRoute({ ...WALK, polyline: "_p~iF~ps|U_riyH_yggx@~fsia@~ngtcA" }, "walk");
    const longest = parseRoute({ ...WALK, polyline: lineOfLength(MAX_POLYLINE_LENGTH) }, "walk");
    const most = parseRoute(
      { ...WALK, mode: "transit", steps: walkSteps(MAX_ROUTE_STEPS) },
      "transit"
    );

    expect(corners?.path).toEqual([
      { latitude: 38.5, longitude: -120.2 },
      { latitude: 90, longitude: 180 },
      { latitude: -90, longitude: -180 },
    ]);
    expect(longest?.path).toHaveLength((MAX_POLYLINE_LENGTH - 10) / 2 + 1);
    expect(most?.steps).toHaveLength(MAX_ROUTE_STEPS);
  });

  it.each([
    ["another mode", { ...WALK, mode: "drive" }],
    ["a negative duration", { ...WALK, durationSeconds: -1 }],
    ["a fractional distance", { ...WALK, distanceMeters: 9.5 }],
    ["a line of 1 point", { ...WALK, polyline: "_p~iF~ps|U" }],
    ["a line above the length limit", { ...WALK, polyline: lineOfLength(MAX_POLYLINE_LENGTH + 1) }],
    ["a point above latitude 90", { ...WALK, polyline: "_p~iF~ps|UariyH?" }],
    ["a point below latitude -90", { ...WALK, polyline: "_p~iF~ps|U`thoW?" }],
    ["a point above longitude 180", { ...WALK, polyline: "_p~iF~ps|U?ayggx@" }],
    ["a point below longitude -180", { ...WALK, polyline: "_p~iF~ps|U?`u~kJ" }],
    ["more steps than the limit", { ...WALK, steps: walkSteps(MAX_ROUTE_STEPS + 1) }],
    ["no steps list", { ...WALK, steps: undefined }],
    ["an unknown step", { ...WALK, steps: [{ kind: "fly", durationSeconds: 1 }] }],
    ["a walk step with no distance", { ...WALK, steps: [{ kind: "walk", durationSeconds: 1 }] }],
    ["a text body", "<html></html>"],
    ["a null body", null],
  ])("refuses an answer with %s", (_name, data) => {
    expect(parseRoute(data, "walk")).toBeNull();
  });
});

describe("requestRoute", () => {
  const ask = () => requestRoute(ORIGIN, 7, "walk", "pt-BR");

  it("sends only the position, the place, the mode and the locale with the session", async () => {
    mockPost.mockResolvedValue({ status: 200, data: WALK });

    await ask();

    expect(mockPost.mock.calls).toEqual([
      [
        "/routes",
        {
          origin: { latitude: -26.918437, longitude: -49.065931 },
          locationId: 7,
          mode: "walk",
          locale: "pt-BR",
        },
        { headers: { Authorization: "Bearer at-1" }, timeout: 60_000 },
      ],
    ]);
  });

  it("returns the route of a 200", async () => {
    mockPost.mockResolvedValue({ status: 200, data: WALK });

    await expect(ask()).resolves.toEqual({
      ok: true,
      route: expect.objectContaining({ mode: "walk", durationSeconds: 754 }),
    });
  });

  it.each([
    ["limit", 429, { reason: "limit" }],
    ["no_route", 404, { reason: "no_route" }],
    ["no_location", 404, { reason: "no_location" }],
  ])("returns %s when the server names it", async (reason, status, data) => {
    mockPost.mockRejectedValue(axiosError(status, data));

    await expect(ask()).resolves.toEqual({ ok: false, reason });
  });

  it.each([
    ["a 429 with another reason", 429, { reason: "host" }],
    ["a 404 with no body", 404, undefined],
    ["a 503", 503, { reason: "unavailable" }],
    ["a 400", 400, { message: "Invalid route request" }],
  ])("returns unavailable for %s", async (_name, status, data) => {
    mockPost.mockRejectedValue(axiosError(status, data));

    await expect(ask()).resolves.toEqual(UNAVAILABLE);
  });

  it("returns unavailable for a 200 with a bad body", async () => {
    mockPost.mockResolvedValue({ status: 200, data: { ...WALK, polyline: "" } });

    await expect(ask()).resolves.toEqual(UNAVAILABLE);
  });

  it("returns session when the session ended", async () => {
    store.clear();

    await expect(ask()).resolves.toEqual({ ok: false, reason: "session" });
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("logs only the status, never the position", async () => {
    mockPost.mockRejectedValue(axiosError(503, { reason: "unavailable" }));

    await ask();

    expect(log.mock.calls).toEqual([["Unable to draw the route /postRoute: 503"]]);
  });
});

describe("fitRoute", () => {
  const viewport: MapViewport = { width: 400, height: 800, top: 100, bottom: 300, padding: 24 };

  function project(latitude: number, longitude: number, camera: ReturnType<typeof fitRoute>) {
    const world = 256 * 2 ** camera.zoom;
    const y = (lat: number) => {
      const sin = Math.sin((lat * Math.PI) / 180);
      return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
    };
    return {
      x: viewport.width / 2 + ((longitude - camera.longitude) / 360) * world,
      y: viewport.height / 2 + (y(latitude) - y(camera.latitude)) * world,
    };
  }

  it("puts the whole route between the top bar and the sheet", () => {
    const path = [
      { latitude: -26.918, longitude: -49.066 },
      { latitude: -26.903, longitude: -49.078 },
      { latitude: -26.91, longitude: -49.05 },
    ];
    const camera = fitRoute(path, viewport);

    for (const point of path) {
      const { x, y } = project(point.latitude, point.longitude, camera);
      expect(x).toBeGreaterThanOrEqual(viewport.padding - 0.5);
      expect(x).toBeLessThanOrEqual(viewport.width - viewport.padding + 0.5);
      expect(y).toBeGreaterThanOrEqual(viewport.top + viewport.padding - 0.5);
      expect(y).toBeLessThanOrEqual(viewport.height - viewport.bottom - viewport.padding + 0.5);
    }
  });

  it("moves the camera south of the route when the sheet is taller than the top bar", () => {
    const path = [
      { latitude: -26.918, longitude: -49.066 },
      { latitude: -26.903, longitude: -49.078 },
    ];
    const even = fitRoute(path, { ...viewport, top: 200, bottom: 200 });
    const sheet = fitRoute(path, viewport);

    expect(even.latitude).toBeCloseTo(-26.9105, 3);
    expect(sheet.latitude).toBeLessThan(even.latitude);
  });

  it("keeps the zoom between 3 and 17", () => {
    expect(fitRoute([{ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0 }], viewport).zoom).toBe(17);
    expect(
      fitRoute([{ latitude: -60, longitude: -170 }, { latitude: 70, longitude: 170 }], viewport).zoom
    ).toBe(3);
  });

  it("keeps a usable zoom when the sheet covers almost all the screen", () => {
    const path = [
      { latitude: -26.918, longitude: -49.066 },
      { latitude: -26.903, longitude: -49.078 },
    ];
    const camera = fitRoute(path, { ...viewport, bottom: 760 });

    expect(Number.isFinite(camera.zoom)).toBe(true);
    expect(camera.zoom).toBeGreaterThan(10);
  });
});
