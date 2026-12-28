import { SOURCES } from "../src/lib/sources";
import { createServiceSupabaseClient } from "../src/lib/supabase";

async function main() {
  const database = createServiceSupabaseClient();
  if (!database) throw new Error("Supabase service credentials are not configured.");
  const requestedIds = new Set(process.argv.slice(2));
  const fullSync = requestedIds.size === 0;
  const selected = fullSync ? SOURCES : SOURCES.filter((source) => requestedIds.has(source.id));
  if (!fullSync && selected.length !== requestedIds.size) throw new Error("Unknown source ID.");

  const rows = selected.map((source) => ({
    id: source.id,
    name: source.name,
    category: source.category,
    homepage: source.homepage,
    enabled: source.enabled,
    phase: source.phase,
    priority: source.priority,
    youtube_channel_id: source.discovery.youtubeChannelId,
    publication_policy: source.publicationPolicy,
  }));
  // Most days the registry is already correct. Avoid disabling every source
  // and rewriting it when there is no change, especially on unstable networks.
  let needsSync = true;
  if (fullSync) {
    const { data: current, error } = await database.from("sources")
      .select("id,name,category,homepage,enabled,phase,priority,youtube_channel_id,publication_policy")
      .eq("enabled", true);
    if (error) throw error;
    const byId = new Map((current ?? []).map((row) => [row.id, row]));
    needsSync = byId.size !== rows.length || rows.some((row) => {
      const existing = byId.get(row.id);
      return !existing || Object.entries(row).some(([key, value]) =>
        (existing[key as keyof typeof existing] ?? null) !== (value ?? null));
    });
  }
  if (needsSync) {
    if (fullSync) {
      const { error: disableError } = await database.from("sources")
        .update({ enabled: false, priority: null }).neq("id", "");
      if (disableError) throw disableError;
    }
    const { error: upsertError } = await database.from("sources").upsert(rows, { onConflict: "id" });
    if (upsertError) throw upsertError;
  }
  if (!fullSync) {
    console.log(JSON.stringify({ ok: true, addedOrUpdated: rows.map(({ id }) => id) }));
    return;
  }

  const { error: releaseError } = await database
    .from("knowledge_items")
    .update({ status: "ready", unavailable_reason_zh: null, updated_at: new Date().toISOString() })
    .in("source_id", ["huberman-lab", "wayde-ai"])
    .eq("status", "pending_review");
  if (releaseError) throw releaseError;

  const { data: enabled, error: verifyError } = await database
    .from("sources")
    .select("id")
    .eq("enabled", true);
  if (verifyError) throw verifyError;
  const actualIds = new Set((enabled ?? []).map((source) => source.id));
  const expectedIds = new Set(SOURCES.map((source) => source.id));
  const exactMatch = actualIds.size === expectedIds.size && [...expectedIds].every((id) => actualIds.has(id));
  if (!exactMatch) throw new Error(`Source sync verification failed: expected ${expectedIds.size}, found ${actualIds.size}.`);

  console.log(JSON.stringify({ ok: true, enabledSources: actualIds.size }));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
