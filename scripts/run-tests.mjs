import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const testsDir = path.join(rootDir, ".test-dist", "tests");
const entries = await fs.readdir(testsDir);
const testFiles = entries
  .filter((entry) => entry.endsWith(".test.js"))
  .map((entry) => path.join(testsDir, entry));

if (testFiles.length === 0) {
  throw new Error(`No compiled test files found in ${testsDir}`);
}

const child = spawn(process.execPath, ["--test", ...testFiles], {
  cwd: rootDir,
  stdio: "inherit",
});

child.on("exit", (code) => {
  process.exit(code ?? 1);
});
