const VALID = {
  EXPO_PUBLIC_CLIENT_ID: "client-id",
  EXPO_PUBLIC_GOOGLE_API_KEY: "maps-key",
  EXPO_PUBLIC_API: "https://api.example.com",
};

function loadEnv(values: Record<string, string | undefined>) {
  const saved = { ...process.env };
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
  }
}

describe("env", () => {
  it("parses the 3 public values", () => {
    expect(loadEnv(VALID)).toEqual(VALID);
  });

  it.each(["not a url", ""])("refuses the API value %j", (api) => {
    expect(() => loadEnv({ ...VALID, EXPO_PUBLIC_API: api })).toThrow("EXPO_PUBLIC_API");
  });

  it("refuses a missing client id", () => {
    expect(() => loadEnv({ ...VALID, EXPO_PUBLIC_CLIENT_ID: undefined })).toThrow("EXPO_PUBLIC_CLIENT_ID");
  });
});
