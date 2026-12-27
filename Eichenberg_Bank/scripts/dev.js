import { spawn } from "node:child_process";
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const children = [
  spawn(process.execPath, ["server/index.js"], { stdio: "inherit" }),
  spawn(npm, ["exec", "--", "vite"], {
    stdio: "inherit",
    shell: process.platform === "win32",
  }),
];
for (const s of ["SIGINT", "SIGTERM"])
  process.on(s, () => children.forEach((p) => p.kill()));
