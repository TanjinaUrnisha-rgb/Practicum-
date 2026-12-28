import { createRequire } from "node:module";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(
  new URL("../backend/package.json", import.meta.url),
);
const ts = require("typescript");
const issues = [];
let checked = 0;

function projectPath(file) {
  return relative(root, file).split(sep).join("/");
}

function boundary(source, target) {
  if (
    source.startsWith("backend/src/modules/") &&
    target.startsWith("backend/src/app/")
  ) {
    return "feature modules depend on app composition";
  }
  const stockFiles = [
    "backend/src/modules/inventory/stock-posting.ts",
    "backend/src/modules/inventory/stock-rules.ts",
  ];
  if (
    stockFiles.includes(source) &&
    target.startsWith("backend/src/modules/") &&
    !target.startsWith("backend/src/modules/inventory/")
  ) {
    return "stock posting depends on another feature";
  }
  if (
    source === "frontend/src/app/workspace-provider.tsx" &&
    target.startsWith("frontend/src/features/")
  ) {
    return "workspace provider depends on a feature page";
  }
  if (
    source.includes("/src/shared/") &&
    /\/src\/(app|modules|features)\//.test(target)
  ) {
    return "shared layer depends on app or feature code";
  }
}

for (const project of ["backend", "frontend"]) {
  const directory = resolve(root, project);
  const config = ts.readConfigFile(
    resolve(directory, "tsconfig.json"),
    ts.sys.readFile,
  );
  if (config.error)
    throw new Error(
      ts.flattenDiagnosticMessageText(config.error.messageText, "\n"),
    );
  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    directory,
  );
  for (const file of parsed.fileNames) {
    const source = projectPath(file);
    if (!source.startsWith(project + "/src/")) continue;
    checked++;
    const ast = ts.createSourceFile(
      file,
      ts.sys.readFile(file),
      ts.ScriptTarget.Latest,
      true,
    );
    for (const specifier of ts.preProcessFile(ast.text, true, true)
      .importedFiles) {
      if (!specifier.fileName.startsWith(".")) continue;
      const target = ts.resolveModuleName(
        specifier.fileName,
        file,
        parsed.options,
        ts.sys,
      ).resolvedModule;
      if (!target) continue; // TypeScript and Vite check missing imports.
      const destination = projectPath(target.resolvedFileName);
      const violation = boundary(source, destination);
      if (violation)
        issues.push(source + " -> " + destination + ": " + violation);
    }
  }
}

if (issues.length) {
  console.error(issues.join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    `Inventory boundaries passed (${checked} TypeScript source files).`,
  );
}
