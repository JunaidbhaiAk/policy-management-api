import "dotenv/config";
import { ChildProcess, fork } from "node:child_process";
import path from "node:path";
import pidusage from "pidusage";

const appPath = path.join(__dirname, "app.js");
const cpuLimit = Number(process.env.CPU_LIMIT) || 70;
const cpuCheckMs = Number(process.env.CPU_CHECK_MS) || 5000;
const maxHighChecks = 3;

let app: ChildProcess;
let highChecks = 0;
let killTimer: NodeJS.Timeout | undefined;
let serverStopping = false;

function startApp() {
  highChecks = 0;
  // A timer meant for the old app must not kill the new one.
  clearTimeout(killTimer);
  killTimer = undefined;
  app = fork(appPath);
  console.log(`App started with pid ${app.pid}`);

  app.on("exit", (code, signal) => {
    console.log(`App stopped (code ${code}, signal ${signal})`);

    if (serverStopping) process.exit(0);
    setTimeout(startApp, 1000);
  });
}

function stopApp() {
  if (killTimer) return;

  // The empty callback ignores the error if the app has just exited.
  if (app.connected) app.send("shutdown", () => {});
  // A stuck app cannot read the message, so it is killed after 10 seconds.
  killTimer = setTimeout(() => app.kill("SIGKILL"), 10_000);
}

async function checkCpu() {
  const appHasExited = app.exitCode !== null || app.signalCode !== null;
  if (killTimer || appHasExited || !app.pid) return;

  try {
    const { cpu } = await pidusage(app.pid);
    highChecks = cpu >= cpuLimit ? highChecks + 1 : 0;
    console.log(`App CPU: ${cpu.toFixed(1)}% (high checks: ${highChecks}/${maxHighChecks})`);
  } catch (error) {
    // The app can exit while its CPU is being read.
    console.error("Could not read the app CPU:", error);
    return;
  }

  if (highChecks >= maxHighChecks) {
    console.log(`CPU stayed at ${cpuLimit}% or more, restarting the app`);
    stopApp();
  }
}

function stopServer() {
  serverStopping = true;
  const appHasExited = app.exitCode !== null || app.signalCode !== null;
  if (appHasExited) process.exit(0);
  stopApp();
}

if (!process.env.MONGO_URI) {
  console.error("MONGO_URI is missing. Set it in .env or in docker-compose.yml.");
  process.exit(1);
}

process.on("SIGINT", stopServer);
process.on("SIGTERM", stopServer);

startApp();
setInterval(checkCpu, cpuCheckMs);
