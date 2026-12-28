import { createSearchEmbedding } from "./qwen";
import { createServiceSupabaseClient } from "./supabase";
import { rankRelatedCards } from "./assistant-retrieval";
import type { KnowledgeItemSummary } from "./types";
import { getPrivateEnv } from "./env";

async function rerankCandidates(query: string, candidates: KnowledgeItemSummary[], signal: AbortSignal): Promise<KnowledgeItemSummary[] | null> {
  const env = getPrivateEnv();
  if (!env.DASHSCOPE_API_KEY || candidates.length === 0) return null;
  try {
    const response = await fetch(new URL("/api/v1/services/rerank/text-rerank/text-rerank", env.DASHSCOPE_BASE_URL), {
      method: "POST", signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]),
      headers: { Authorization: `Bearer ${env.DASHSCOPE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "qwen3-rerank", input: { query: query.slice(0, 1500), documents: candidates.map(c => [c.title, c.summaryZh, c.english?.summary, ...c.tags].filter(Boolean).join(" ").slice(0, 1800)) }, parameters: { top_n: candidates.length, return_documents: false } }),
    });
    if (!response.ok) return null;
    const data = await response.json() as { output?: { results?: { index: number; relevance_score: number }[] } };
    const results = data.output?.results;
    if (!Array.isArray(results) || results.length !== candidates.length || new Set(results.map(row => row.index)).size !== candidates.length || results.some(row => !Number.isInteger(row.index) || row.index < 0 || row.index >= candidates.length || !Number.isFinite(row.relevance_score))) return null;
    return results.filter(row => Number.isInteger(row.index) && row.index >= 0 && row.index < candidates.length && typeof row.relevance_score === "number" && row.relevance_score >= 0.4).sort((a, b) => b.relevance_score - a.relevance_score).slice(0, 4).map(row => candidates[row.index]);
  } catch { return null; }
}

export async function findAssistantCards(items: KnowledgeItemSummary[], query: string, current?: KnowledgeItemSummary | null, options?: {
  signal: AbortSignal;
  loadSummaries: (ids?: string[], signal?: AbortSignal) => Promise<KnowledgeItemSummary[]>;
}): Promise<{ id: string }[]> {
  const fallback = async () => rankRelatedCards(options ? await options.loadSummaries(undefined, options.signal).catch(() => []) : items, query, current);
  const db = createServiceSupabaseClient();
  if (!query.trim()) return [];
  if (!db) return fallback();
  const signal = options ? AbortSignal.any([options.signal, AbortSignal.timeout(9000)]) : AbortSignal.timeout(9000);
  let embedding: number[] | null = null;
  try {
    embedding = (await createSearchEmbedding(query.slice(0, 2000), AbortSignal.any([signal, AbortSignal.timeout(2500)]))).embedding;
  } catch (error) {
    const detail = error instanceof Error && /Qwen embedding request failed with \d+\.|DASHSCOPE_API_KEY is not configured\.|Qwen returned invalid embeddings\./.test(error.message) ? error.message : error instanceof Error ? error.name : "unknown";
    console.warn("Assistant search: embedding unavailable; trying database keyword search:", detail);
  }
  try {
    const { data, error } = await db.rpc("assistant_hybrid_search", { query_text: query.slice(0, 2000), query_embedding: embedding ? JSON.stringify(embedding) : null, excluded_item: current?.id ?? null, match_count: 12 }).abortSignal(signal);
    if (error) throw error;
    const ids: { id: string }[] = (data ?? []).map((row: { item_id: string }) => ({ id: row.item_id }));
    if (!ids.length) return fallback();
    const summaries = options ? await options.loadSummaries(ids.map(item => item.id), signal) : items;
    const byId = new Map(summaries.map(item => [item.id, item]));
    const candidates = ids.flatMap((item: { id: string }) => { const card = byId.get(item.id); return card ? [card] : []; });
    const ranked = await rerankCandidates(query, candidates, signal);
    const selected = ranked ?? (options || candidates.length ? rankRelatedCards(candidates, query, current) : ids.slice(0, 3));
    return selected.length ? selected : fallback();
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : error instanceof Error ? error.name : "unknown";
    console.warn("Assistant search: database unavailable; using local keyword fallback:", code);
    return fallback();
  }
}
