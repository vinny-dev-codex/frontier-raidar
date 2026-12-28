// Retry only safe reads. Replaying writes after a lost response can duplicate work.
export async function reliableFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
  if (method !== "GET" && method !== "HEAD") return fetch(input, init);
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(input, init);
      if (attempt >= 2 || ![429, 502, 503, 504].includes(response.status) || init?.signal?.aborted) return response;
      await response.body?.cancel();
    } catch (error) {
      if (attempt >= 2 || init?.signal?.aborted) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
  }
}
