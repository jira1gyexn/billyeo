"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { errMsg, money, RENTAL_STATUS, type Item } from "@/lib/constants";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import RequireAuth from "@/components/RequireAuth";

type Rental = {
  id: number; item_id: number; start_date: string; days: number; rental_fee: number; platform_fee: number; deposit: number;
  message: string; status: string; created_at: string; borrower_id: string; owner_id: string;
  items: { name: string; emoji: string } | null; borrower: { name: string } | null; owner: { name: string } | null;
};
const SEL = "*, items(name, emoji), borrower:profiles!rentals_borrower_id_fkey(name), owner:profiles!rentals_owner_id_fkey(name)";

function MyPage() {
  const { user, name } = useAuth(); const toast = useToast(); const router = useRouter();
  const [tab, setTab] = useState<"borrowed" | "lent" | "items">("borrowed");
  const [borrowed, setBorrowed] = useState<Rental[]>([]);
  const [lent, setLent] = useState<Rental[]>([]);
  const [myItems, setMyItems] = useState<Item[]>([]);

  const load = useCallback(async () => {
    if (!user) return;
    const sb = supabase();
    const [b, l, it] = await Promise.all([
      sb.from("rentals").select(SEL).eq("borrower_id", user.id).order("created_at", { ascending: false }),
      sb.from("rentals").select(SEL).eq("owner_id", user.id).order("created_at", { ascending: false }),
      sb.from("items").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }),
    ]);
    if (b.error || l.error || it.error) toast("불러오기 실패: " + (b.error || l.error || it.error)!.message);
    setBorrowed((b.data as Rental[]) || []); setLent((l.data as Rental[]) || []); setMyItems((it.data as Item[]) || []);
  }, [user, toast]);
  useEffect(() => { load(); }, [load]);

  const month = new Date().toISOString().slice(0, 7);
  const counted = (r: Rental) => (r.status === "accepted" || r.status === "returned") && r.start_date.slice(0, 7) === month;
  const paid = borrowed.filter(counted).reduce((a, r) => a + r.rental_fee + r.platform_fee, 0);
  const feePaid = borrowed.filter(counted).reduce((a, r) => a + r.platform_fee, 0);
  const earn = lent.filter(counted).reduce((a, r) => a + r.rental_fee, 0);
  const pending = lent.filter((r) => r.status === "requested").length;

  async function setStatus(id: number, status: string, okMsg: string) {
    const { error } = await supabase().rpc("set_rental_status", { p_rental_id: id, p_status: status });
    if (error) return toast(errMsg(error));
    toast(okMsg); load();
  }
  async function logout() { await supabase().auth.signOut(); toast("로그아웃 되었습니다"); router.push("/"); }

  const row = (r: Rental, mine: "borrower" | "owner") => (
    <div className="table-row" key={r.id}>
      <div className="row-emoji">{r.items?.emoji ?? "🏷️"}</div>
      <div>
        <Link href={`/items/${r.item_id}`} className="row-title">{r.items?.name ?? "(삭제된 물건)"}</Link>
        <div className="row-meta">
          {mine === "borrower" ? `빌려주는 분: ${r.owner?.name ?? "-"}` : `빌리는 분: ${r.borrower?.name ?? "-"}`} · {r.start_date}부터 {r.days}일 · <span className={`pill ${r.status}`}>{RENTAL_STATUS[r.status]}</span>
        </div>
        {r.message && <div className="row-meta" style={{ marginTop: 4 }}>💬 {r.message}</div>}
      </div>
      <div className="row-fee">
        {mine === "borrower" ? money(r.rental_fee + r.platform_fee) : money(r.rental_fee)}
        <div className="row-meta">보증금 {money(r.deposit)}</div>
      </div>
      <div className="row-actions">
        {mine === "owner" && r.status === "requested" && <>
          <button className="btn btn-primary btn-sm" onClick={() => setStatus(r.id, "accepted", "대여를 수락했어요")}>수락</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setStatus(r.id, "rejected", "요청을 거절했어요")}>거절</button>
        </>}
        {mine === "owner" && r.status === "accepted" && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(r.id, "returned", "반납 완료 처리했어요")}>반납 확인</button>}
        {mine === "borrower" && r.status === "requested" && <button className="btn btn-ghost btn-sm" onClick={() => setStatus(r.id, "cancelled", "요청을 취소했어요")}>요청 취소</button>}
        {mine === "borrower" && r.status === "returned" && <Link className="btn btn-ghost btn-sm" href={`/items/${r.item_id}`}>리뷰 쓰기</Link>}
      </div>
    </div>
  );

  return (
    <main className="mypage-wrap">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 className="display" style={{ fontSize: 26 }}>{name}님의 마이페이지</h2>
          <p style={{ color: "var(--ink-soft)", fontSize: 14, marginTop: 6 }}>내 대여 현황과 정산 내역이에요.</p>
        </div>
        <button className="btn btn-ghost" onClick={logout}>로그아웃</button>
      </div>

      <div className="summary-cards">
        <div className="summary-card"><div className="label">이번 달 내가 낸 대여료</div><div className="num">{money(paid)}</div></div>
        <div className="summary-card"><div className="label">이번 달 내가 받을 정산액</div><div className="num" style={{ color: "var(--teal-deep)" }}>{money(earn)}</div></div>
        <div className="summary-card"><div className="label">이번 달 낸 플랫폼 수수료 (10%)</div><div className="num" style={{ color: "var(--ink-soft)" }}>{money(feePaid)}</div></div>
      </div>

      <div className="mypage-tabs">
        <span className={`chip ${tab === "borrowed" ? "active" : ""}`} onClick={() => setTab("borrowed")}>내가 빌린 물건</span>
        <span className={`chip ${tab === "lent" ? "active" : ""}`} onClick={() => setTab("lent")}>받은 대여 요청{pending ? ` (${pending})` : ""}</span>
        <span className={`chip ${tab === "items" ? "active" : ""}`} onClick={() => setTab("items")}>내 등록 물건</span>
      </div>

      <div className="table-card">
        {tab === "borrowed" && (borrowed.length ? borrowed.map((r) => row(r, "borrower")) : <div className="empty">아직 빌린 물건이 없어요. 물건을 둘러보고 빌리기 요청을 보내보세요.</div>)}
        {tab === "lent" && (lent.length ? lent.map((r) => row(r, "owner")) : <div className="empty">아직 받은 대여 요청이 없어요.</div>)}
        {tab === "items" && (myItems.length ? myItems.map((i) => (
          <div className="table-row" key={i.id}>
            <div className="row-emoji">{i.emoji}</div>
            <div><Link href={`/items/${i.id}`} className="row-title">{i.name}</Link><div className="row-meta">{i.category} · {i.status === "available" ? "대여가능" : i.status === "rented" ? "대여중" : "숨김"}</div></div>
            <div className="row-fee">{money(i.price_per_day)}/일</div>
            <div className="row-actions"><Link className="btn btn-ghost btn-sm" href={`/items/${i.id}`}>관리</Link></div>
          </div>
        )) : <div className="empty">아직 등록한 물건이 없어요. <Link href="/items/new" style={{ textDecoration: "underline" }}>+ 물건 등록</Link>으로 첫 물건을 올려보세요.</div>)}
      </div>
    </main>
  );
}

export default function Page() { return <RequireAuth><MyPage /></RequireAuth>; }
