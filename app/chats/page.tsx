"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import RequireAuth from "@/components/RequireAuth";

type Conv = {
  id: number; last_message_at: string; borrower_id: string; owner_id: string;
  items: { name: string; emoji: string } | null; borrower: { name: string } | null; owner: { name: string } | null;
};

function ChatList() {
  const { user } = useAuth();
  const [convs, setConvs] = useState<Conv[] | null>(null);
  useEffect(() => {
    supabase().from("conversations")
      .select("id, last_message_at, borrower_id, owner_id, items(name, emoji), borrower:profiles!conversations_borrower_id_fkey(name), owner:profiles!conversations_owner_id_fkey(name)")
      .order("last_message_at", { ascending: false })
      .then(({ data }) => setConvs((data as unknown as Conv[]) || []));
  }, []);
  return (
    <main className="page">
      <div className="page-head"><div><h2 className="display">채팅</h2><p>물건을 빌리고 빌려주는 분들과 나눈 대화예요.</p></div></div>
      <div className="table-card">
        {convs === null && <div className="empty">불러오는 중…</div>}
        {convs?.length === 0 && <div className="empty">아직 채팅이 없어요. 물건 상세에서 &apos;채팅하기&apos;를 눌러보세요.</div>}
        {convs?.map((c) => {
          const other = user?.id === c.owner_id ? c.borrower?.name : c.owner?.name;
          return (
            <Link href={`/chats/${c.id}`} className="chat-list-row" key={c.id}>
              <div className="row-emoji">{c.items?.emoji ?? "🏷️"}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{other ?? "알 수 없음"} <span className="muted">· {c.items?.name ?? "(삭제된 물건)"}</span></div>
                <div className="row-meta muted" style={{ fontSize: 12 }}>{new Date(c.last_message_at).toLocaleString("ko-KR")}</div>
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
export default function Page() { return <RequireAuth><ChatList /></RequireAuth>; }
