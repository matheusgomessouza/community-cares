const VALID = {
  EXPO_PUBLIC_CLIENT_ID: "client-id",
  EXPO_PUBLIC_GOOGLE_API_KEY: "maps-key",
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
  it("parses the 3 public values", () => {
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

  it("starts without the assistant flag", () => {
    expect(
      loadEnv({ ...VALID, EXPO_PUBLIC_ASSISTANT_ENABLED: undefined }).EXPO_PUBLIC_ASSISTANT_ENABLED
    ).toBeUndefined();
  });
});
