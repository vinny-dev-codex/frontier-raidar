import { mkdir, open, readFile, unlink } from "node:fs/promises";
import path from "node:path";

export async function withLongformProductionLock<T>(run: () => Promise<T>): Promise<T> {
  const root = "E:\\AI\\Codex\\FrontierRadar\\status";
  await mkdir(root, { recursive: true });
  const filename = path.join(root, "longform-production.lock");
  let handle;
  try { handle = await open(filename, "wx"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    const pid = Number(await readFile(filename, "utf8"));
    if (!Number.isInteger(pid) || pid < 1) throw new Error("Invalid production lock; inspect it before retrying.");
    try { process.kill(pid, 0); }
    catch (probeError) {
      if ((probeError as NodeJS.ErrnoException).code === "ESRCH") {
        await unlink(filename);
        return withLongformProductionLock(run);
      }
      throw probeError;
    }
    throw new Error("A card-production process is already running.");
  }
  try {
    await handle.writeFile(String(process.pid));
    return await run();
  } finally {
    await handle.close();
    await unlink(filename);
  }
}
