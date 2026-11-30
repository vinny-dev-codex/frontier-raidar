import { runLongformAutomation } from "../src/lib/longform-automation";
import { withLongformProductionLock } from "../src/lib/longform-production-lock";

const args = process.argv.slice(2);
const sample = args.includes("--sample");
const positional = args.filter((argument) => argument !== "--sample");
if (positional.length !== 0 && positional.length !== 2) throw new Error("Usage: npm run longform:automate -- [--sample] [source-id official-url]");
withLongformProductionLock(() => runLongformAutomation(positional.length ? { sourceId: positional[0], url: positional[1], sample } : undefined))
  .then((result) => console.log(JSON.stringify(result)))
  .catch((error) => { console.error(error instanceof Error ? error.message : "Longform generation failed."); process.exitCode = 1; });
