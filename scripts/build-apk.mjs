#!/usr/bin/env node
/** Compila o APK debug de forma cross-platform. */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const androidDir = resolve(process.cwd(), "android");
const wrapper = process.platform === "win32" ? "gradlew.bat" : "./gradlew";

if (!existsSync(androidDir)) {
  console.error("❌ Pasta android/ não existe. Rode: npm run cap:add");
  process.exit(1);
}

const sync = spawnSync("npx", ["cap", "sync", "android"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
if (sync.status !== 0) process.exit(sync.status ?? 1);

const build = spawnSync(wrapper, ["assembleDebug"], {
  stdio: "inherit",
  cwd: androidDir,
  shell: true,
});
if (build.status !== 0) process.exit(build.status ?? 1);

console.log("");
console.log("✅ APK gerado em android/app/build/outputs/apk/debug/app-debug.apk");
