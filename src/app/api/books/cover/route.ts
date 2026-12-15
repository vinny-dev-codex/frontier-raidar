export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const url = /^\d{1,12}\.\d{1,12}$/.test(id)
    ? "https://pic.arkread.com/cover/ebook/f/" + id + ".jpg"
    : /^ol\d{1,12}$/.test(id) ? "https://covers.openlibrary.org/b/id/" + id.slice(2) + "-M.jpg?default=false" : null;
  if (!url) return new Response(null, { status: 400 });
  const response = await fetch(url, {
    redirect: id.startsWith("ol") ? "follow" : "error", next: { revalidate: 2592000 }, signal: AbortSignal.timeout(5000),
  }).catch(() => null);
  if (!response?.ok || !response.headers.get("content-type")?.startsWith("image/jpeg")) {
    return new Response(null, { status: 404 });
  }
  return new Response(response.body, { headers: {
    "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=2592000, stale-while-revalidate=86400",
  } });
}
