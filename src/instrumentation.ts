import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

let migrationsStarted = false;

function runReleaseMigrations() {
  // An installed Windows server runs migrations from its signed updater before activating a
  // release. Running them here too could apply one twice, so only unmanaged runs (dev) do it.
  if (migrationsStarted || !process.env.MONGODB_URI || process.env.SCHOOL_RELEASE_VERSION) return;
  const runner = path.join(process.cwd(), "scripts", "migrations", "run.js");
  if (!existsSync(runner)) return;
  migrationsStarted = true;
  const child = spawn(process.execPath, [runner, "up"], {
    cwd: process.cwd(),
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => { output += String(chunk); });
  child.stderr.on("data", (chunk) => { output += String(chunk); });
  child.on("error", (error) => {
    migrationsStarted = false;
    console.error("[migrations] could not start:", error.message);
  });
  child.on("exit", (code) => {
    if (code === 0) {
      if (output.trim()) console.log(output.trim());
      return;
    }
    migrationsStarted = false;
    console.error("[migrations] failed; will retry on next request/startup cycle.\n" + output.trim());
  });
}

/**
 * Runs once when the server starts. Checks hourly whether this month's fee
 * challans are due (Settings ? auto monthly fees) and raises them once.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    runReleaseMigrations();
    const { feeBillingService } = await import("@/backend/services/feeBilling.service");
    const check = () =>
      feeBillingService.runAutoIfDue().catch((e: Error) => {
        console.error("[fees] automatic billing check failed:", e.message);
      });
    const lateFees = async () => {
      const { feeService } = await import("@/backend/services/fee.service");
      feeService.applyLateFeesIfEnabled().then((r) => {
        if (r?.updated) console.log(`[fees] automatic late fees: ${r.updated} voucher(s), ${r.charged} charged`);
      }).catch((e: Error) => console.error("[fees] automatic late-fee run failed:", e.message));
    };
    const checkPayroll = async () => {
      try {
        const { hrService } = await import("@/backend/services/hr.service");
        await hrService.runAutoPayrollIfDue();
      } catch (e) {
        console.error("[hr] automatic payroll check failed:", e);
      }
    };
    setTimeout(check, 15_000);
    setTimeout(checkPayroll, 45_000);
    setInterval(checkPayroll, 60 * 60 * 1000).unref?.();
    setTimeout(lateFees, 30_000);
    setInterval(check, 60 * 60 * 1000).unref?.();
    setInterval(lateFees, 6 * 60 * 60 * 1000).unref?.();
  }
}
