import { transformFileSync } from "@babel/core";
import path from "path";

const VALID = {
  EXPO_PUBLIC_CLIENT_ID: "client-id",
  EXPO_PUBLIC_API: "https://api.example.com",
};

const globals = global as unknown as { __DEV__: boolean };

function loadEnv(values: Record<string, string | undefined>, { dev = true } = {}) {
  const saved = { ...process.env };
  const savedDev = globals.__DEV__;
  globals.__DEV__ = dev;
  for (const [key, value] of Object.entries(values)) {
    // process.env turns undefined into the string "undefined".
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    let loaded: typeof import("../env") | undefined;
    jest.isolateModules(() => {
      loaded = jest.requireActual<typeof import("../env")>("../env");
    });
    return loaded!.env;
  } finally {
    process.env = saved;
    globals.__DEV__ = savedDev;
  }
}

describe("env", () => {
  it("parses the 2 required public values", () => {
    expect(loadEnv(VALID)).toEqual(VALID);
  });

  it.each(["not a url", ""])("refuses the API value %j", (api) => {
    expect(() => loadEnv({ ...VALID, EXPO_PUBLIC_API: api })).toThrow("EXPO_PUBLIC_API");
  });

  it("accepts an https API address in a release build", () => {
    expect(loadEnv(VALID, { dev: false })).toEqual(VALID);
  });

  it.each(["http://api.example.com", "ftp://api.example.com"])(
    "refuses the API value %j in a release build",
    (api) => {
      expect(() => loadEnv({ ...VALID, EXPO_PUBLIC_API: api }, { dev: false })).toThrow("EXPO_PUBLIC_API");
    }
  );

  it("accepts a local http server in a dev build", () => {
    expect(loadEnv({ ...VALID, EXPO_PUBLIC_API: "http://10.0.2.2:8080" }).EXPO_PUBLIC_API).toBe(
      "http://10.0.2.2:8080"
    );
  });

  it("refuses an API value that is not http or https in a dev build", () => {
    expect(() => loadEnv({ ...VALID, EXPO_PUBLIC_API: "mailto:team@example.com" })).toThrow("EXPO_PUBLIC_API");
  });

  it("refuses a missing client id", () => {
    expect(() => loadEnv({ ...VALID, EXPO_PUBLIC_CLIENT_ID: undefined })).toThrow("EXPO_PUBLIC_CLIENT_ID");
  });

  it.each(["true", "", "yes"])("keeps the assistant flag %j", (flag) => {
    expect(loadEnv({ ...VALID, EXPO_PUBLIC_ASSISTANT_ENABLED: flag }).EXPO_PUBLIC_ASSISTANT_ENABLED).toBe(flag);
  });

  // The native map reads its key from app.json, so the JS does not need one.
  it("starts without a Google Maps key and does not keep one", () => {
    const loaded = loadEnv({ ...VALID, EXPO_PUBLIC_GOOGLE_API_KEY: "maps-key" });
    expect(loaded).toEqual(VALID);
    expect(() => loadEnv({ ...VALID, EXPO_PUBLIC_GOOGLE_API_KEY: undefined })).not.toThrow();
  });

  it("starts without the assistant flag", () => {
    expect(
      loadEnv({ ...VALID, EXPO_PUBLIC_ASSISTANT_ENABLED: undefined }).EXPO_PUBLIC_ASSISTANT_ENABLED
    ).toBeUndefined();
  });
});

describe("env in a release bundle", () => {
  // Jest reads the real process.env. Only the Metro transform of a release
  // build shows which values the bundle keeps.
  function releaseCode(values: Record<string, string>) {
    const saved = { ...process.env };
    Object.assign(process.env, values);
    try {
      const root = path.resolve(__dirname, "../..");
      return transformFileSync(path.join(root, "src/env.ts"), {
        cwd: root,
        root,
        configFile: path.join(root, "babel.config.js"),
        babelrc: false,
        caller: { name: "metro", bundler: "metro", platform: "android", isDev: false },
      } as Parameters<typeof transformFileSync>[1])!.code!;
    } finally {
      process.env = saved;
    }
  }

  it("writes the 3 public values into the bundle", () => {
    const values = {
      EXPO_PUBLIC_CLIENT_ID: "release-client-7731",
      EXPO_PUBLIC_API: "https://release-7731.example.com",
      EXPO_PUBLIC_ASSISTANT_ENABLED: "release-flag-7731",
    };
    const code = releaseCode(values);
    for (const value of Object.values(values)) expect(code).toContain(value);
  });

  it("does not write a Google Maps key into the bundle", () => {
    const code = releaseCode({ EXPO_PUBLIC_GOOGLE_API_KEY: "release-maps-7731" });
    expect(code).not.toContain("EXPO_PUBLIC_GOOGLE_API_KEY");
    expect(code).not.toContain("release-maps-7731");
  });
});
