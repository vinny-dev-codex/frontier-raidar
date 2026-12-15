import { loadOfficialArticle, officialArticleKey } from "./article";
import { EditorialSkip, ModelResponseError } from "./deepseek";
import { discoverSource, type DiscoveredEntry } from "./discovery";
import { getPrivateEnv } from "./env";
import { buildKnowledgeDraft, createSearchDocuments } from "./pipeline";
import { createEnglishLocalization } from "./localization";
import { createSearchEmbeddings } from "./qwen";
import { startOfSingaporeDay } from "./singapore-time";
import { getSource, SOURCES } from "./sources";
import { createServiceSupabaseClient } from "./supabase";
import { fetchTranscriptTemporarily, fetchYouTubeCaptionsTemporarily } from "./transcript";
import { translateEvidenceBatchToChinese } from "./translation";
import type { ContentKind, Evidence, SourceDefinition, TranscriptSegment, TranscriptSource } from "./types";
import { dailyCardLimit, shouldExploreTopics, WORKFLOW_POLICY, type EditorialScreening } from "./workflow-policy";
import { dailyLongformCount, readLongformFeed } from "./longform-storage";

type Candidate = {
  entry: DiscoveredEntry;
  source: SourceDefinition;
  kind: ContentKind;
  transcriptSource: TranscriptSource;
  segments: TranscriptSegment[];
};

type UsageEvent = {
  provider: "deepseek" | "dashscope";
  model: string;
  operation: string;
  status: "succeeded" | "failed";
  promptTokens?: number | null;
  completionTokens?: number | null;
  totalTokens?: number | null;
  itemId?: string | null;
  errorSummary?: string | null;
};

function failureMessage(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 500) : "Unknown processing error";
}

export async function resolveOwnerId(database: NonNullable<ReturnType<typeof createServiceSupabaseClient>>) {
  const env = getPrivateEnv();
  if (env.OWNER_EMAIL) {
    const { data, error } = await database.auth.admin.listUsers({ page: 1, perPage: 100 });
    if (error) throw error;
    const owner = data.users.find((user) => user.email?.toLowerCase() === env.OWNER_EMAIL?.toLowerCase());
    if (!owner) throw new Error("OWNER_EMAIL did not match a Supabase user.");
    return owner.id;
  }

  const { data: existingItems, error: existingItemsError } = await database
    .from("knowledge_items")
    .select("user_id")
    .limit(10);
  if (existingItemsError) throw existingItemsError;
  const existingOwners = [...new Set((existingItems ?? []).map((item) => item.user_id))];
  if (existingOwners.length === 1) return existingOwners[0];

  const { data, error } = await database.auth.admin.listUsers({ page: 1, perPage: 100 });
  if (error) throw error;
  const owner = data.users.length === 1 ? data.users[0] : undefined;
  if (!owner) throw new Error("Set OWNER_EMAIL in GitHub Secrets when the Supabase project has more than one user.");
  return owner.id;
}

async function canProcessToday(database: NonNullable<ReturnType<typeof createServiceSupabaseClient>>, userId: string, now = new Date()) {
  const { data: quota, error: quotaError } = await database.rpc("database_quota_status");
  if (quotaError) throw quotaError;
  const quotaStatus = Array.isArray(quota) ? quota[0] : quota;
  if (quotaStatus?.warning) {
    throw new Error(`Supabase database warning threshold reached (${quotaStatus.database_bytes} bytes).`);
  }

  const startOfDay = startOfSingaporeDay(now);
  const longformToday = dailyLongformCount(await readLongformFeed(), now);
  const dailyLimit = Math.max(0, Math.min(dailyCardLimit(process.env.DAILY_PROCESS_LIMIT), WORKFLOW_POLICY.maximumDailyCards - longformToday));
  const { count, error } = await database
    .from("processing_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "succeeded")
    .not("item_id", "is", null)
    .gte("updated_at", startOfDay.toISOString());
  if (error) throw error;
  return { allowed: (count ?? 0) < dailyLimit, completedToday: count ?? 0, dailyLimit };
}

async function prepareCandidate(entry: DiscoveredEntry, source: SourceDefinition): Promise<Candidate | undefined> {
  if (entry.transcriptUrls.length > 0) {
    const transcriptSource: TranscriptSource = {
      kind: "RSS",
      label: `${source.name} official Podcast RSS transcript`,
      platform: entry.platform,
      url: entry.transcriptUrls[0],
      hasTimestamps: entry.transcriptUrls[0].toLowerCase().includes(".vtt"),
      verified: true,
    };
    const segments = await fetchTranscriptTemporarily(transcriptSource);
    if (segments.length === 0) return undefined;
    return { entry, source, kind: "podcast", transcriptSource, segments };
  }

  if (entry.platform === "YouTube") {
    if (entry.durationSeconds !== undefined && entry.durationSeconds < 8 * 60) return undefined;
    const captions = await fetchYouTubeCaptionsTemporarily(entry.externalId, source.captionLanguage);
    if (!captions) return undefined;
    const sourceCharacters = captions.segments.reduce((total, segment) => total + segment.text.length, 0);
    if (sourceCharacters < 2_000) return undefined;
    return {
      entry,
      source,
      kind: "video",
      transcriptSource: captions.transcriptSource,
      segments: captions.segments,
    };
  }

  if (entry.platform === "Official Website" && source.kinds.includes("article")) {
    const article = await loadOfficialArticle(entry.canonicalUrl, source.homepage);
    if (!article.canonicalUrl || !article.title || article.segments.length === 0) return undefined;
    return {
      entry: {
        ...entry,
        externalId: officialArticleKey(new URL(article.canonicalUrl)),
        title: article.title,
        canonicalUrl: article.canonicalUrl,
        publishedAt: article.publishedAt ?? entry.publishedAt,
      },
      source,
      kind: "article",
      transcriptSource: {
        kind: "OS",
        label: `${source.name} official article body`,
        platform: "Official Website",
        url: article.canonicalUrl,
        hasTimestamps: false,
        verified: true,
      },
      segments: article.segments,
    };
  }

  return undefined;
}

async function isAlreadyHandled(
  database: NonNullable<ReturnType<typeof createServiceSupabaseClient>>,
  userId: string,
  entry: DiscoveredEntry,
  screening: EditorialScreening = "core",
) {
  const { data: item, error } = await database
    .from("knowledge_items")
    .select("id, status")
    .eq("user_id", userId)
    .eq("source_id", entry.sourceId)
    .eq("external_id", entry.externalId)
    .maybeSingle();
  if (error) throw error;
  if (item?.status === "ready" || item?.status === "pending_review") return true;

  const { data: attempt, error: attemptError } = await database
    .from("processing_attempts")
    .select("status,item_id")
    .eq("user_id", userId)
    .eq("source_id", entry.sourceId)
    .eq("external_id", entry.externalId)
    .maybeSingle();
  if (attemptError) throw attemptError;
  // A prior core rejection can still be a fit for exploration.
  if (attempt?.status === "succeeded" && attempt.item_id === null) return screening === "core";
  return attempt?.status === "failed" && process.env.FORCE_RETRY !== "true";
}

function reviewCandidate(candidate: Candidate, editorialScreening: EditorialScreening) {
  return buildKnowledgeDraft({
    title: candidate.entry.title,
    sourceName: candidate.source.name,
    sourceKind: candidate.transcriptSource.kind,
    segments: candidate.segments,
    editorialScreening,
  });
}

async function recordAutomationUsage(
  database: NonNullable<ReturnType<typeof createServiceSupabaseClient>>,
  userId: string,
  event: UsageEvent,
  attemptId?: string,
) {
  const { error } = await database.from("model_usage_events").insert({
    user_id: userId,
    attempt_id: attemptId ?? null,
    item_id: event.itemId ?? null,
    provider: event.provider,
    model: event.model,
    operation: event.operation,
    status: event.status,
    prompt_tokens: event.promptTokens ?? null,
    completion_tokens: event.completionTokens ?? null,
    total_tokens: event.totalTokens ?? null,
    error_summary: event.errorSummary ?? null,
  });
  if (error) throw error;
}

async function reviewExplorationCandidate(
  database: NonNullable<ReturnType<typeof createServiceSupabaseClient>>,
  userId: string,
  candidate: Candidate,
) {
  try {
    return await reviewCandidate(candidate, "exploration");
  } catch (error) {
    if (!(error instanceof EditorialSkip || error instanceof ModelResponseError)) throw error;
    await recordAutomationUsage(database, userId, {
      provider: "deepseek",
      model: error instanceof EditorialSkip ? error.model : getPrivateEnv().DEEPSEEK_MODEL,
      operation: "topic_exploration",
      status: error instanceof EditorialSkip ? "succeeded" : "failed",
      promptTokens: error.usage?.promptTokens,
      completionTokens: error.usage?.completionTokens,
      totalTokens: error.usage?.totalTokens,
      errorSummary: error instanceof ModelResponseError ? failureMessage(error) : undefined,
    });
    if (error instanceof EditorialSkip) return undefined;
    throw error;
  }
}

async function processCandidate(
  database: NonNullable<ReturnType<typeof createServiceSupabaseClient>>,
  userId: string,
  candidate: Candidate,
  explorationDraft?: Awaited<ReturnType<typeof reviewCandidate>>,
) {
  const { entry, kind, transcriptSource, segments } = candidate;
  const { data: attempt, error: attemptError } = await database
    .from("processing_attempts")
    .upsert({
      user_id: userId,
      source_id: entry.sourceId,
      external_id: entry.externalId,
      status: "processing",
      manual_retry_required: false,
      error_summary: null,
    }, { onConflict: "user_id,source_id,external_id" })
    .select("id")
    .single();
  if (attemptError) throw attemptError;

  const recordUsage = (event: UsageEvent) => recordAutomationUsage(database, userId, event, attempt.id);

  let itemId: string | undefined;
  try {
    let draft: Awaited<ReturnType<typeof buildKnowledgeDraft>>;
    try {
      draft = explorationDraft ?? await reviewCandidate(candidate, "core");
    } catch (error) {
      if (error instanceof EditorialSkip) {
        await recordUsage({
          provider: "deepseek",
          model: error.model,
          operation: "editorial_screening",
          status: "succeeded",
          promptTokens: error.usage.promptTokens,
          completionTokens: error.usage.completionTokens,
          totalTokens: error.usage.totalTokens,
        });
        const { error: skipError } = await database
          .from("processing_attempts")
          .update({ item_id: null, status: "succeeded", updated_at: new Date().toISOString() })
          .eq("id", attempt.id);
        if (skipError) throw skipError;
        return undefined;
      }
      const usage = error instanceof ModelResponseError ? error.usage : undefined;
      await recordUsage({
        provider: "deepseek",
        model: getPrivateEnv().DEEPSEEK_MODEL,
        operation: "knowledge_extraction",
        status: "failed",
        promptTokens: usage?.promptTokens,
        completionTokens: usage?.completionTokens,
        totalTokens: usage?.totalTokens,
        errorSummary: failureMessage(error),
      });
      throw error;
    }
    await recordUsage({
      provider: "deepseek",
      model: draft.model,
      operation: explorationDraft ? "topic_exploration" : "knowledge_extraction",
      status: "succeeded",
      promptTokens: draft.modelUsage.promptTokens,
      completionTokens: draft.modelUsage.completionTokens,
      totalTokens: draft.modelUsage.totalTokens,
    });

    const { data: item, error: itemError } = await database
      .from("knowledge_items")
      .upsert({
        user_id: userId,
        source_id: entry.sourceId,
        external_id: entry.externalId,
        title: entry.title,
        canonical_url: entry.canonicalUrl,
        kind,
        status: "pending_review",
        published_at: entry.publishedAt ?? null,
        summary_zh: draft.summaryZh,
        unavailable_reason_zh: null,
        tags: draft.tags,
        people: draft.people,
        companies: draft.companies,
        terms: draft.terms,
        retry_count: 0,
        next_transcript_check_at: null,
      }, { onConflict: "user_id,source_id,external_id" })
      .select("id")
      .single();
    if (itemError) throw itemError;
    itemId = item.id;

    const cleanup = await Promise.all([
      database.from("search_documents").delete().eq("item_id", itemId),
      database.from("knowledge_item_localizations").delete().eq("item_id", itemId),
      database.from("visuals").delete().eq("item_id", itemId),
      database.from("analyses").delete().eq("item_id", itemId),
      database.from("claims").delete().eq("item_id", itemId),
      database.from("transcript_sources").delete().eq("item_id", itemId),
      database.from("platform_versions").delete().eq("item_id", itemId),
    ]);
    for (const result of cleanup) if (result.error) throw result.error;

    const { error: versionError } = await database.from("platform_versions").insert({
      item_id: itemId,
      platform: entry.platform,
      url: entry.canonicalUrl,
      duration_seconds: entry.durationSeconds ?? null,
      published_at: entry.publishedAt ?? null,
      match_score: 1,
      match_status: "exact",
    });
    if (versionError) throw versionError;

    const { error: transcriptError } = await database.from("transcript_sources").insert({
      item_id: itemId,
      source_kind: transcriptSource.kind,
      label: transcriptSource.label,
      platform: transcriptSource.platform,
      url: transcriptSource.url,
      has_timestamps: transcriptSource.hasTimestamps,
      verified: true,
      selected: true,
    });
    if (transcriptError) throw transcriptError;

    const { data: storedClaims, error: claimsError } = await database
      .from("claims")
      .insert(draft.claims.map((claim, position) => ({
        item_id: itemId,
        claim_code: claim.id,
        position: position + 1,
        title_zh: claim.titleZh,
        information_type: claim.informationType,
        assessment_zh: claim.assessmentZh,
      })))
      .select("id, claim_code");
    if (claimsError) throw claimsError;

    const claimIds = new Map(storedClaims.map((claim) => [claim.claim_code, claim.id]));
    const evidenceRows = draft.claims.flatMap((claim) => claim.evidence.map((evidence: Evidence) => ({
      claim_id: claimIds.get(claim.id),
      evidence_code: evidence.id,
      relation: evidence.relation,
      locator: evidence.locator,
      speaker: evidence.speaker,
      source_kind: evidence.sourceKind,
      quote: evidence.quote,
    })));
    if (evidenceRows.some((row) => !row.claim_id)) throw new Error("A claim could not be linked to its evidence.");
    const { data: storedEvidence, error: evidenceError } = await database
      .from("evidence")
      .insert(evidenceRows)
      .select("id,evidence_code,quote");
    if (evidenceError) throw evidenceError;

    let translations: Awaited<ReturnType<typeof translateEvidenceBatchToChinese>>;
    try {
      translations = await translateEvidenceBatchToChinese(storedEvidence, candidate.source.captionLanguage);
    } catch (error) {
      const usage = error instanceof ModelResponseError ? error.usage : undefined;
      await recordUsage({
        provider: "deepseek",
        model: getPrivateEnv().DEEPSEEK_MODEL,
        operation: "evidence_translation",
        status: "failed",
        itemId,
        promptTokens: usage?.promptTokens,
        completionTokens: usage?.completionTokens,
        totalTokens: usage?.totalTokens,
        errorSummary: failureMessage(error),
      });
      throw error;
    }
    const { error: translationError } = await database.from("evidence_translations").upsert(
      storedEvidence.map((evidence) => ({
        evidence_id: evidence.id,
        translation_zh: translations.translations.get(evidence.id)!,
        model: translations.model,
      })),
      { onConflict: "evidence_id" },
    );
    if (translationError) throw translationError;
    if (translations.model !== "original-zh") await recordUsage({
      provider: "deepseek",
      model: translations.model,
      operation: "evidence_translation",
      status: "succeeded",
      itemId,
      promptTokens: translations.usage.promptTokens,
      completionTokens: translations.usage.completionTokens,
      totalTokens: translations.usage.totalTokens,
    });

    const { error: analysisError } = await database.from("analyses").insert({
      item_id: itemId,
      why_zh: draft.analysis.whyZh,
      horizontal_zh: draft.analysis.horizontalZh,
      cross_disciplinary_zh: draft.analysis.crossDisciplinaryZh,
      application_zh: draft.analysis.applicationZh,
      personal_zh: draft.analysis.personalZh,
      memory_zh: draft.analysis.memoryZh,
    });
    if (analysisError) throw analysisError;

    const { error: visualsError } = await database.from("visuals").insert({
      item_id: itemId,
      timeline: draft.visuals.timeline,
      tree: draft.visuals.tree,
      comparison: draft.visuals.comparison,
    });
    if (visualsError) throw visualsError;

    const searchRows = [];
    const documents = createSearchDocuments(draft);
    for (let index = 0; index < documents.length; index += 20) {
      const batch = documents.slice(index, index + 20);
      const embeddingResult = await createSearchEmbeddings(batch.map((document) => document.content));
      await recordUsage({
        provider: "dashscope",
        model: getPrivateEnv().QWEN_EMBEDDING_MODEL,
        operation: "embedding",
        status: "succeeded",
        itemId,
        promptTokens: embeddingResult.usage.promptTokens,
        totalTokens: embeddingResult.usage.totalTokens,
      });
      searchRows.push(...batch.map((document, batchIndex) => ({
        item_id: itemId,
        document_type: document.documentType,
        reference_id: document.referenceId,
        content: document.content,
        embedding: embeddingResult.embeddings[batchIndex],
      })));
    }
    const { error: searchError } = await database.from("search_documents").insert(searchRows);
    if (searchError) throw searchError;

    const { error: publishError } = await database
      .from("knowledge_items")
      .update({
        status: "ready",
        unavailable_reason_zh: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", itemId);
    if (publishError) throw publishError;

    let englishLocalization: "ready" | "deferred" = "ready";
    try {
      const localized = await createEnglishLocalization({
        title: entry.title,
        summaryZh: draft.summaryZh,
        tags: draft.tags,
        claims: draft.claims,
        analysis: draft.analysis,
        visuals: draft.visuals,
      });
      const { error: localizationError } = await database.from("knowledge_item_localizations").upsert({
        item_id: itemId,
        locale: "en",
        content: localized.localization,
        model: localized.model,
        source_updated_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }, { onConflict: "item_id,locale" });
      if (localizationError) throw localizationError;
      try {
        await recordUsage({
          provider: "deepseek",
          model: localized.model,
          operation: "english_localization",
          status: "succeeded",
          itemId,
          promptTokens: localized.usage.promptTokens,
          completionTokens: localized.usage.completionTokens,
          totalTokens: localized.usage.totalTokens,
        });
      } catch {
        // Usage logging must never retract an otherwise valid English cache.
      }
    } catch (error) {
      englishLocalization = "deferred";
      const usage = error instanceof ModelResponseError ? error.usage : undefined;
      try {
        await recordUsage({
          provider: "deepseek",
          model: getPrivateEnv().DEEPSEEK_MODEL,
          operation: "english_localization",
          status: "failed",
          itemId,
          promptTokens: usage?.promptTokens,
          completionTokens: usage?.completionTokens,
          totalTokens: usage?.totalTokens,
          errorSummary: failureMessage(error),
        });
      } catch {
        // English is optional; even its diagnostic logging cannot block Chinese publication.
      }
    }

    const { error: completeError } = await database
      .from("processing_attempts")
      .update({ item_id: itemId, status: "succeeded", manual_retry_required: false, error_summary: null, updated_at: new Date().toISOString() })
      .eq("id", attempt.id);
    if (completeError) throw completeError;

    return {
      itemId,
      title: entry.title,
      status: "ready",
      editorialMode: explorationDraft ? "exploration" : "core",
      segments: segments.length,
      claims: draft.claims.length,
      evidence: storedEvidence.length,
      englishLocalization,
    };
  } catch (error) {
    const message = failureMessage(error);
    if (itemId) {
      await database.from("knowledge_items").update({
        status: "processing_failed",
        unavailable_reason_zh: "自动处理失败，等待人工复核。",
        updated_at: new Date().toISOString(),
      }).eq("id", itemId);
    }
    await database.from("processing_attempts").update({
      item_id: itemId ?? null,
      status: "failed",
      manual_retry_required: true,
      error_summary: message,
      updated_at: new Date().toISOString(),
    }).eq("id", attempt.id);
    throw error;
  }
}

export async function publishOfficialSourceArticle(sourceId: string, articleUrl: string) {
  const source = getSource(sourceId);
  if (!source?.enabled || !source.kinds.includes("article")) throw new Error("Choose an enabled article source.");
  const database = createServiceSupabaseClient();
  if (!database) throw new Error("Supabase service credentials are not configured.");
  const userId = await resolveOwnerId(database);
  const requestedUrl = new URL(articleUrl);
  const candidate = await prepareCandidate({
    externalId: officialArticleKey(requestedUrl),
    sourceId,
    title: "",
    canonicalUrl: requestedUrl.href,
    platform: "Official Website",
    transcriptUrls: [],
  }, source);
  if (!candidate) throw new Error("The publisher did not provide a public article body.");

  const { data: existingItem, error } = await database.from("knowledge_items")
    .select("id, title, status").eq("user_id", userId).eq("source_id", sourceId)
    .eq("external_id", candidate.entry.externalId).maybeSingle();
  if (error) throw error;
  if (existingItem?.status === "ready") return { itemId: existingItem.id, title: existingItem.title, status: "already_published" };
  if (await isAlreadyHandled(database, userId, candidate.entry)) throw new Error("This article was previously reviewed or requires manual retry.");
  const quota = await canProcessToday(database, userId);
  if (!quota.allowed) throw new Error("The daily card limit has already been reached.");
  const result = await processCandidate(database, userId, candidate);
  if (!result) throw new Error("The article did not pass editorial screening.");
  return result;
}

export async function runDailyAutomation() {
  const now = new Date();
  const database = createServiceSupabaseClient();
  if (!database) throw new Error("Supabase service credentials are not configured.");
  const userId = await resolveOwnerId(database);
  const quota = await canProcessToday(database, userId, now);
  if (!quota.allowed) return { ok: true, status: "daily_limit_reached", ...quota };

  const enabledSources = SOURCES.filter((source) => source.enabled).toSorted((a, b) => a.priority - b.priority);
  const discovery = await Promise.allSettled(
    enabledSources.map(async (source): Promise<{ source: SourceDefinition; entries: DiscoveredEntry[] }> => ({
      source,
      entries: await discoverSource(source, Number(process.env.DISCOVERY_LIMIT ?? "10")),
    })),
  );
  const failures = discovery
    .filter((result): result is PromiseRejectedResult => result.status === "rejected")
    .map((result) => failureMessage(result.reason));
  const remaining = quota.dailyLimit - quota.completedToday;
  const processed = [];
  let editorialReviews = 0;
  let editorialSkips = 0;
  let modelResponseFailures = 0;
  const fulfilled = discovery.filter((result): result is PromiseFulfilledResult<{ source: SourceDefinition; entries: DiscoveredEntry[] }> => result.status === "fulfilled");
  const largestSourceBatch = Math.max(0, ...fulfilled.map((result) => result.value.entries.length));

  // Consider one entry per source in each round, in the established source order.
  const queue = Array.from({ length: largestSourceBatch }, (_, entryIndex) =>
    fulfilled.flatMap(({ value: { source, entries } }) => entries[entryIndex] ? [{ source, entry: entries[entryIndex] }] : []),
  ).flat();
  const passes: { mode: EditorialScreening; entries: typeof queue }[] = [{ mode: "core", entries: queue }];
  if (shouldExploreTopics(now, quota.completedToday)) {
    const publishedTime = (entry: DiscoveredEntry) => Date.parse(entry.publishedAt ?? "") || 0;
    passes.unshift({
      mode: "exploration",
      entries: queue.toSorted((left, right) => publishedTime(right.entry) - publishedTime(left.entry)),
    });
  }
  const explorationSources = new Set<string>();
  const prepared = new Map<DiscoveredEntry, Candidate>();

  for (const { mode, entries } of passes) {
    for (const { entry, source } of entries) {
      if (editorialReviews >= WORKFLOW_POLICY.maximumEditorialReviewsPerRun) break;
      if (mode === "exploration") {
        if (explorationSources.size >= WORKFLOW_POLICY.maximumExplorationReviewsPerRun) break;
        if (explorationSources.has(source.id)) continue;
      }
      if (await isAlreadyHandled(database, userId, entry, mode)) continue;
      try {
        const candidate = prepared.get(entry) ?? await prepareCandidate(entry, source);
        if (!candidate) continue;
        if (candidate.entry.externalId !== entry.externalId && await isAlreadyHandled(database, userId, candidate.entry, mode)) continue;
        editorialReviews += 1;
        let explorationDraft;
        if (mode === "exploration") {
          explorationSources.add(source.id);
          prepared.set(entry, candidate);
          explorationDraft = await reviewExplorationCandidate(database, userId, candidate);
          if (!explorationDraft) {
            editorialSkips += 1;
            continue;
          }
        }
        const item = await processCandidate(database, userId, candidate, explorationDraft);
        if (!item) {
          editorialSkips += 1;
          continue;
        }
        processed.push(item);
        if (processed.length >= remaining) {
          return { ok: true, status: "processed", items: processed, editorialSkips, ...quota, discoveryFailures: failures };
        }
        if (mode === "exploration") break;
      } catch (error) {
        failures.push(`${entry.sourceId}: ${failureMessage(error)}`);
        if (error instanceof ModelResponseError) {
          modelResponseFailures += 1;
          // A malformed provider response is item-specific. Two such failures are enough
          // evidence to stop spending model calls for this run, but the daily job itself
          // remains healthy and can try fresh source items on the next schedule.
          if (modelResponseFailures >= 2) {
            return {
              ok: true,
              status: processed.length > 0 ? "processed_with_model_failures" : "model_response_deferred",
              items: processed,
              editorialSkips,
              ...quota,
              discoveryFailures: failures,
            };
          }
          continue;
        }
        if (error instanceof Error && (error.message.startsWith("Transcript fetch failed") || error.message.startsWith("Official article fetch failed"))) continue;
        throw error;
      }
    }
  }

  return {
    ok: true,
    status: processed.length > 0 ? "processed" : editorialSkips > 0 ? "no_editorial_match" : "no_eligible_verified_source",
    items: processed,
    editorialSkips,
    ...quota,
    discoveryFailures: failures,
  };
}
