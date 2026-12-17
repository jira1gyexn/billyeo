"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { errMsg } from "@/lib/constants";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import RequireAuth from "@/components/RequireAuth";

type Msg = { id: number; sender_id: string; body: string; created_at: string };
type Conv = { id: number; item_id: number; owner_id: string; items: { name: string } | null; borrower: { name: string } | null; owner: { name: string } | null };

function ChatRoom() {
  const { id } = useParams<{ id: string }>(); const convId = parseInt(id);
  const { user } = useAuth(); const toast = useToast();
  const [conv, setConv] = useState<Conv | null>(null); const [missing, setMissing] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]); const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sb = supabase();
    sb.from("conversations")
      .select("id, item_id, owner_id, items(name), borrower:profiles!conversations_borrower_id_fkey(name), owner:profiles!conversations_owner_id_fkey(name)")
      .eq("id", convId).maybeSingle()
      .then(({ data }) => (data ? setConv(data as unknown as Conv) : setMissing(true)));
    sb.from("messages").select("id, sender_id, body, created_at").eq("conversation_id", convId).order("created_at")
      .then(({ data }) => setMsgs((data as Msg[]) || []));

    const ch = sb.channel(`conv-${convId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${convId}` },
        (p) => setMsgs((m) => (m.some((x) => x.id === (p.new as Msg).id) ? m : [...m, p.new as Msg])))
      .subscribe();
    return () => { sb.removeChannel(ch); };
  }, [convId]);

  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim(); if (!body) return;
    setText("");
    const { data, error } = await supabase().from("messages").insert({ conversation_id: convId, body }).select("id, sender_id, body, created_at").single();
    if (error) { toast(errMsg(error)); setText(body); return; }
    setMsgs((m) => (m.some((x) => x.id === data.id) ? m : [...m, data as Msg]));
  }

  if (missing) return <main className="page"><div className="panel empty">채팅방을 찾을 수 없어요.</div></main>;
  const other = conv ? (user?.id === conv.owner_id ? conv.borrower?.name : conv.owner?.name) : "";

  return (
    <main className="page">
      <div className="panel">
        <div style={{ padding: "16px 18px", borderBottom: "1.5px solid var(--line)" }}>
          <div style={{ fontWeight: 700 }}>{other} 님과의 채팅</div>
          {conv && <Link href={`/items/${conv.item_id}`} className="muted" style={{ textDecoration: "underline" }}>{conv.items?.name ?? "(삭제된 물건)"}</Link>}
        </div>
        <div className="chat-box" ref={box}>
          {msgs.length === 0 && <div className="muted" style={{ textAlign: "center", margin: "auto" }}>첫 메시지를 보내보세요 👋</div>}
          {msgs.map((m) => {
            const me = m.sender_id === user?.id;
            return (
              <div key={m.id}>
                <div className={`chat-bubble ${me ? "me" : "owner"}`} style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{m.body}</div>
                <div className={`chat-time ${me ? "me" : ""}`}>{new Date(m.created_at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}</div>
              </div>
            );
          })}
        </div>
        <form className="chat-input-row" style={{ padding: 12, marginTop: 0 }} onSubmit={send}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="메시지를 입력하세요" />
          <button className="btn btn-primary">전송</button>
        </form>
      </div>
      <p className="muted" style={{ marginTop: 10, fontSize: 12 }}>⚠️ 외부 메신저나 계좌로 선입금을 요구하는 경우 사기일 수 있어요.</p>
    </main>
  );
}
export default function Page() { return <RequireAuth><ChatRoom /></RequireAuth>; }
