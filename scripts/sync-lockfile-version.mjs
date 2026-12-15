import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const lockPath = join(root, "package-lock.json");
const lock = JSON.parse(readFileSync(lockPath, "utf8"));

lock.version = version;
if (lock.packages?.[""]) {
  lock.packages[""].version = version;
}

writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
console.log(`Synced package-lock.json version to ${version}`);
