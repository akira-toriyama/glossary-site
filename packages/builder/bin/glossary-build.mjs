#!/usr/bin/env node
// Shim that boots the TS entrypoint via tsx (avoids requiring callers to install tsx globally).
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.resolve(here, "..", "src", "cli.ts");

const child = spawn(process.execPath, ["--import", "tsx", target, ...process.argv.slice(2)], {
  stdio: "inherit",
});
child.on("exit", (code, signal) => {
  // A child that a signal killed has no exit code.
  if (signal) console.error(`glossary-build: the builder was killed by ${signal}`);
  process.exit(code ?? 1);
});
