/**
 * Runs once when the server starts. Checks hourly whether this month's fee
 * challans are due (Settings → auto monthly fees) and raises them once.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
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
    setTimeout(check, 15_000);
    setTimeout(lateFees, 30_000);
    setInterval(check, 60 * 60 * 1000).unref?.();
    setInterval(lateFees, 6 * 60 * 60 * 1000).unref?.();
  }
}
