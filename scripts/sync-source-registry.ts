import { SOURCES } from "../src/lib/sources";
import { createServiceSupabaseClient } from "../src/lib/supabase";

async function main() {
  const database = createServiceSupabaseClient();
  if (!database) throw new Error("Supabase service credentials are not configured.");
  const requestedIds = new Set(process.argv.slice(2));
  const fullSync = requestedIds.size === 0;
  const selected = fullSync ? SOURCES : SOURCES.filter((source) => requestedIds.has(source.id));
  if (!fullSync && selected.length !== requestedIds.size) throw new Error("Unknown source ID.");

  if (fullSync) {
    const { error: disableError } = await database
      .from("sources")
      .update({ enabled: false, priority: null })
      .neq("id", "");
    if (disableError) throw disableError;
  }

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
  const { error: upsertError } = await database.from("sources").upsert(rows, { onConflict: "id" });
  if (upsertError) throw upsertError;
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
