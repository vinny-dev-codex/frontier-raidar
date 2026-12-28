import { notFound } from "next/navigation";
import { createAccountClient } from "@/lib/account-server";
import { getPrivateEnv } from "@/lib/env";
import { createServiceSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function FeedbackPage() {
  const owner = getPrivateEnv().OWNER_EMAIL?.toLowerCase();
  const auth = await createAccountClient();
  const user = auth ? (await auth.auth.getUser()).data.user : null;
  if (!owner || !user?.email_confirmed_at || user.email?.toLowerCase() !== owner) notFound();

  const db = createServiceSupabaseClient();
  const result = db ? await db.from("assistant_feedback")
    .select("response_id, category, note, snapshot, status, created_at")
    .order("created_at", { ascending: false }).limit(50) : null;

  return <main>
    <h1>阅读助手反馈</h1>
    {!result || result.error ? <p role="alert">反馈库暂不可用。</p> :
      result.data.length === 0 ? <p>暂无反馈。</p> : result.data.map(row => <details key={row.response_id}>
        <summary>{row.created_at} · {row.category} · {row.status}</summary>
        <p>{row.note}</p>
        <h2>用户问题</h2><p style={{ whiteSpace: "pre-wrap" }}>{row.snapshot.question}</p>
        <h2>用户提交的回答快照</h2><p style={{ whiteSpace: "pre-wrap" }}>{row.snapshot.answer}</p>
        <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{JSON.stringify({
          cardId: row.snapshot.cardId, webRequested: row.snapshot.webRequested,
          webStatus: row.snapshot.webStatus, citations: row.snapshot.citations,
        }, null, 2)}</pre>
      </details>)}
  </main>;
}
