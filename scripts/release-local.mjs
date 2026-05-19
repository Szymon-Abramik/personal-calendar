import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const manifest = JSON.parse(await readFile(path.join(rootDir, "manifest.json"), "utf8"));
const pkg = JSON.parse(await readFile(path.join(rootDir, "package.json"), "utf8"));
const releaseDir = path.join(rootDir, "release", `${manifest.id}-${manifest.version}`);
const buildScript = process.argv[2] ?? "build";
const skipTest = process.argv.includes("--skip-test");
const sourceDir = buildScript === "docker:build" ? path.join(rootDir, "output") : rootDir;

execSync(`pnpm run ${buildScript}`, { cwd: rootDir, stdio: "inherit", env: { ...process.env, CI: "true" } });

if (!skipTest && pkg.scripts?.test) {
  execSync("pnpm run test", { cwd: rootDir, stdio: "inherit", env: { ...process.env, CI: "true" } });
}

await rm(path.join(rootDir, "release"), { recursive: true, force: true });
await mkdir(releaseDir, { recursive: true });

for (const file of ["manifest.json", "main.js", "styles.css", "versions.json"]) {
  if (existsSync(path.join(sourceDir, file))) {
    await cp(path.join(sourceDir, file), path.join(releaseDir, file));
  }
}

await writeFile(
  path.join(releaseDir, "RELEASE_FILES.txt"),
  "Upload manifest.json, main.js, styles.css and versions.json from this folder to a GitHub Release.\n",
  "utf8",
);

console.log(`Release files prepared in ${releaseDir}`);
