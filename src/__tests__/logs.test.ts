import fs from "fs";
import path from "path";
import ts from "typescript";
import { AxiosError } from "axios";
import * as SecureStore from "expo-secure-store";

import { getLocations } from "@services/community-cares";
import { getUserData } from "@services/github";

const mockGet = jest.fn();

jest.mock("axios", () => {
  const actual = jest.requireActual("axios");
  return { ...actual, create: () => ({ get: (...args: unknown[]) => mockGet(...args) }) };
});
jest.mock("../env", () => ({ env: { EXPO_PUBLIC_API: "https://api.example.test" } }));
jest.mock("expo-secure-store", () => ({ getItemAsync: jest.fn() }));

const SRC = path.resolve(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourceFiles(file);
    return /\.tsx?$/.test(entry.name) ? [file] : [];
  });
}

// A variable, an object or an array that goes to the console is printed with
// all its fields. An axios error keeps the request headers and body.
function wholeValuesLogged(file: string): string[] {
  const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === "console"
    ) {
      for (const argument of node.arguments) {
        if (ts.isIdentifier(argument) || ts.isObjectLiteralExpression(argument) || ts.isArrayLiteralExpression(argument)) {
          const { line } = source.getLineAndCharacterOfPosition(argument.getStart());
          found.push(`${path.relative(SRC, file)}:${line + 1} ${argument.getText()}`);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("logs", () => {
  it("send no whole value to the console in the app code", () => {
    const files = sourceFiles(SRC);

    expect(files.length).toBeGreaterThan(20);
    expect(files.flatMap(wholeValuesLogged)).toEqual([]);
  });

  it("keep only the status of a failed locations request", async () => {
    mockGet.mockRejectedValueOnce(
      new AxiosError(
        "Request failed with status code 503",
        "ERR_BAD_RESPONSE",
        { headers: { Authorization: "Bearer leaked.jwt" } } as never,
        undefined,
        { status: 503, data: {} } as never
      )
    );

    await expect(getLocations()).resolves.toBeUndefined();

    expect(consoleError.mock.calls).toEqual([["Unable to retrieve Locations data /getLocations: 503"]]);
  });

  it("keep only the error class of a failed token read", async () => {
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new TypeError("keystore entry gho_leaked"));

    await expect(getUserData()).resolves.toBeUndefined();

    expect(consoleError.mock.calls).toEqual([["Unexpected error in getUserData:", "TypeError"]]);
  });
});
