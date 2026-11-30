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
    const before = dailyLongformCount(await readLongformFeed());
    if (totalLimit - before > 0) {
      process.env.DAILY_PROCESS_LIMIT = String(Math.min(1, totalLimit - before));
      try { results.push({ original: await runDailyAutomation() }); }
      catch (error) { originalFailure = error; }
    }
    process.env.DAILY_PROCESS_LIMIT = String(totalLimit);
    try { results.push({ longform: await runLongformAutomation() }); }
    catch (error) { longformFailure = error; }
    const after = dailyLongformCount(await readLongformFeed());
    if (totalLimit - after > 0) {
      process.env.DAILY_PROCESS_LIMIT = String(totalLimit - after);
      results.push({ remainingOriginal: await runDailyAutomation() });
    }
    console.log(JSON.stringify(results));
    if (longformFailure) throw longformFailure;
    if (originalFailure) throw originalFailure;
  } finally {
    if (configured === undefined) delete process.env.DAILY_PROCESS_LIMIT;
    else process.env.DAILY_PROCESS_LIMIT = configured;
  }
}
withLongformProductionLock(main).catch((error) => { console.error(error instanceof Error ? error.message : "Combined automation failed."); process.exitCode = 1; });
