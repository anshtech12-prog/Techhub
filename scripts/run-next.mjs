import { spawn } from "node:child_process";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const nextBin = resolve(process.cwd(), "node_modules/next/dist/bin/next");

const existingNodeOptions = process.env.NODE_OPTIONS || "";
const [major, minor] = process.versions.node.split(".").map(Number);
const supportsSystemCa = major > 22 || (major === 22 && minor >= 15);

const env = { ...process.env };
if (supportsSystemCa && !existingNodeOptions.includes("--use-system-ca")) {
  env.NODE_OPTIONS = `${existingNodeOptions} --use-system-ca`.trim();
}

const child = spawn(process.execPath, [nextBin, ...args], {
  stdio: "inherit",
  env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
