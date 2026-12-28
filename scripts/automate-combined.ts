import { runDailyAutomation } from "../src/lib/automation";
import { dailyLongformCount, runLongformAutomation } from "../src/lib/longform-automation";
import { readLongformFeed } from "../src/lib/longform-storage";
import { dailyCardLimit } from "../src/lib/workflow-policy";
import { withLongformProductionLock } from "../src/lib/longform-production-lock";

async function main() {
  const configured = process.env.DAILY_PROCESS_LIMIT;
  const totalLimit = dailyCardLimit(configured);
  const results: unknown[] = [];
  let longformFailure: unknown;
  let originalFailure: unknown;
  try {
    const before = dailyLongformCount(await readLongformFeed().catch((error) => { throw new Error("Reading the longform feed before production failed", { cause: error }); }));
    if (totalLimit - before > 0) {
      console.log("Starting original card production.");
      process.env.DAILY_PROCESS_LIMIT = String(Math.min(1, totalLimit - before));
      try { results.push({ original: await runDailyAutomation() }); }
      catch (error) { originalFailure = error; }
    }
    process.env.DAILY_PROCESS_LIMIT = String(totalLimit);
    console.log("Starting longform card production.");
    try { results.push({ longform: await runLongformAutomation() }); }
    catch (error) { longformFailure = error; }
    const after = dailyLongformCount(await readLongformFeed());
    if (totalLimit - after > 0) {
      console.log("Checking remaining original card allowance.");
      process.env.DAILY_PROCESS_LIMIT = String(totalLimit - after);
      results.push({ remainingOriginal: await runDailyAutomation() });
    }
    console.log(JSON.stringify(results));
    const failures = [originalFailure && new Error("Original card production failed", { cause: originalFailure }), longformFailure && new Error("Longform production failed", { cause: longformFailure })].filter(Boolean);
    if (failures.length) throw new AggregateError(failures, "Combined automation failed");
  } finally {
    if (configured === undefined) delete process.env.DAILY_PROCESS_LIMIT;
    else process.env.DAILY_PROCESS_LIMIT = configured;
  }
}
withLongformProductionLock(main).catch((error) => { console.error("Combined automation error:", error); process.exitCode = 1; });
