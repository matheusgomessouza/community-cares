import fs from "fs";
import path from "path";
import ts from "typescript";

const ROOT = path.resolve(__dirname, "../..");
const SRC = path.join(ROOT, "src");

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourceFiles(file);
    return /\.tsx?$/.test(entry.name) ? [file] : [];
  });
}

// Metro does not drop unused exports. An import from the index of these
// packages puts every icon (about 1.3 MB of bytecode) or every font file
// (18 Montserrat files) in the app.
const WHOLE_PACKAGES = ["lucide-react-native", "@expo-google-fonts/montserrat"];

function wholePackageImports(file: string, text = fs.readFileSync(file, "utf8")): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  source.forEachChild((node) => {
    if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) return;
    if (!WHOLE_PACKAGES.includes(node.moduleSpecifier.text)) return;
    if (node.importClause?.isTypeOnly) return;
    const { line } = source.getLineAndCharacterOfPosition(node.getStart());
    found.push(`${path.relative(SRC, file)}:${line + 1} ${node.moduleSpecifier.text}`);
  });
  return found;
}

describe("app size", () => {
  it("imports each icon and each font weight by its own path", () => {
    expect(sourceFiles(SRC).flatMap((file) => wholePackageImports(file))).toEqual([]);
  });

  it("finds an import of a whole package and skips a type import", () => {
    const text = [
      'import type { LucideIcon } from "lucide-react-native";',
      'import Bus from "lucide-react-native/icons/bus";',
      'import { Car } from "lucide-react-native";',
      'import { Montserrat_400Regular } from "@expo-google-fonts/montserrat";',
    ].join("\n");

    expect(wholePackageImports(path.join(SRC, "sample.tsx"), text)).toEqual([
      "sample.tsx:3 lucide-react-native",
      "sample.tsx:4 @expo-google-fonts/montserrat",
    ]);
  });

  // The internal APK has the native libraries of every ABI in 1 file. Real
  // phones use arm64-v8a and the emulator uses x86_64. The store bundle keeps
  // every ABI, because Google Play sends each phone only its own.
  it("builds the preview APK for arm64-v8a and x86_64 only", () => {
    const eas = JSON.parse(fs.readFileSync(path.join(ROOT, "eas.json"), "utf8"));

    expect(eas.build.preview.env.ORG_GRADLE_PROJECT_reactNativeArchitectures).toBe("arm64-v8a,x86_64");
    expect(JSON.stringify(eas.build.production)).not.toContain("reactNativeArchitectures");
  });
});
