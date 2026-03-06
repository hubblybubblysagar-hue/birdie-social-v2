import { spawnSync, spawn } from "node:child_process";

const PORT = Number(process.env.API_PORT ?? 5000);

function getPidsOnPortWindows(port) {
  const result = spawnSync("netstat", ["-ano"], { encoding: "utf8" });
  if (result.status !== 0) return [];

  const lines = result.stdout.split(/\r?\n/);
  const pids = new Set();

  for (const line of lines) {
    if (!line.includes("LISTENING")) continue;
    if (!line.includes(`:${port}`)) continue;

    const parts = line.trim().split(/\s+/);
    const pid = parts[parts.length - 1];
    if (pid && /^\d+$/.test(pid)) {
      pids.add(pid);
    }
  }

  return [...pids];
}

function killPidWindows(pid) {
  const result = spawnSync("taskkill", ["/PID", String(pid), "/F"], {
    encoding: "utf8",
    stdio: "pipe",
  });
  return result.status === 0;
}

function freePort(port) {
  if (process.platform !== "win32") {
    console.warn(`[dev:ui:clean] Unsupported platform: ${process.platform}`);
    return;
  }

  const pids = getPidsOnPortWindows(port);
  if (pids.length === 0) {
    console.log(`[dev:ui:clean] Port ${port} is free.`);
    return;
  }

  console.log(`[dev:ui:clean] Port ${port} is in use by PID(s): ${pids.join(", ")}.`);
  for (const pid of pids) {
    const killed = killPidWindows(pid);
    if (killed) {
      console.log(`[dev:ui:clean] Killed PID ${pid}.`);
    } else {
      console.warn(`[dev:ui:clean] Failed to kill PID ${pid}.`);
    }
  }
}

function startDevUi() {
  const child = spawn("npm run dev:ui", {
    stdio: "inherit",
    shell: true,
    env: process.env,
  });

  child.on("exit", (code) => {
    process.exit(code ?? 1);
  });
}

freePort(PORT);
startDevUi();
