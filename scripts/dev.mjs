import { spawn } from "node:child_process";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const children = [];
const apiPort = Number(process.env.PORT ?? 4100);
const frontendPort = Number(process.env.FRONTEND_PORT ?? 5174);

function stopServers() {
  for (const child of children) child.kill();
}

function startServer(args, folder, env) {
  const child = spawn(process.execPath, args, {
    cwd: join(root, folder),
    stdio: "inherit",
    env: { ...process.env, ...env },
    windowsHide: true,
  });
  children.push(child);
  child.on("exit", (code) => {
    if (code) {
      stopServers();
      process.exitCode = code;
    }
  });
  return child;
}

async function waitForApi(api) {
  const healthUrl = `http://127.0.0.1:${apiPort}/health`;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (api.exitCode !== null) return false;
    try {
      const health = await fetch(healthUrl, {
        signal: AbortSignal.timeout(500),
      });
      if (health.ok) return true;
    } catch {
      // Retry while the backend is starting.
    }
    await delay(100);
  }
  return false;
}

const api = startServer(["--import", "tsx", "src/server.ts"], "backend", {
  APP_ORIGIN: process.env.APP_ORIGIN ?? `http://127.0.0.1:${frontendPort}`,
  ...(process.argv.includes("--demo") ? { APP_MODE: "demo" } : {}),
});
if (await waitForApi(api)) {
  startServer(["node_modules/vite/bin/vite.js"], "frontend", {
    API_INTERNAL_ORIGIN:
      process.env.API_INTERNAL_ORIGIN ?? `http://127.0.0.1:${apiPort}`,
  });
} else {
  console.error("The API did not start. Check its startup message.");
  api.kill();
  process.exitCode = 1;
}
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, stopServers);
}
