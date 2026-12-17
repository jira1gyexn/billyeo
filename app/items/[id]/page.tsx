"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { avgRating, bgFor, errMsg, FEE_RATE, money, type Item } from "@/lib/constants";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import Stars from "@/components/Stars";

type Review = { id: number; rating: number; comment: string; created_at: string; rental_id: number; profiles: { name: string } | null };

const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

export default function ItemDetail() {
  const { id } = useParams<{ id: string }>();
  const itemId = parseInt(id);
  const { user } = useAuth(); const router = useRouter(); const toast = useToast();
  const [item, setItem] = useState<Item | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [days, setDays] = useState(2);
  const [start, setStart] = useState(today());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [reviewableRental, setReviewableRental] = useState<number | null>(null);
  const [myRating, setMyRating] = useState(0); const [comment, setComment] = useState("");

  const load = useCallback(async () => {
    const sb = supabase();
    const { data, error } = await sb.from("items").select("*, profiles(name)").eq("id", itemId).maybeSingle();
    if (error || !data) { setNotFound(true); return; }
    setItem(data as Item);
    const { data: rv } = await sb.from("reviews").select("id, rating, comment, created_at, rental_id, profiles(name)")
      .eq("item_id", itemId).order("created_at", { ascending: false });
    setReviews((rv as unknown as Review[]) || []);
  }, [itemId]);

  useEffect(() => { if (Number.isFinite(itemId)) load(); else setNotFound(true); }, [itemId, load]);

  // 반납 완료된 내 대여 중 아직 리뷰를 안 쓴 것 찾기
  useEffect(() => {
    if (!user || !item) { setReviewableRental(null); return; }
    supabase().from("rentals").select("id").eq("item_id", item.id).eq("borrower_id", user.id).eq("status", "returned")
      .then(({ data }) => {
        const done = new Set(reviews.map((r) => r.rental_id));
        setReviewableRental(data?.find((r) => !done.has(r.id))?.id ?? null);
      });
  }, [user, item, reviews]);

  if (notFound) return <main className="page"><div className="panel empty">물건을 찾을 수 없어요. 삭제되었거나 비공개일 수 있어요.</div></main>;
  if (!item) return <main className="page"><div className="empty">불러오는 중…</div></main>;

  const isOwner = user?.id === item.owner_id;
  const r = avgRating(reviews);
  const d = Math.min(30, Math.max(1, days || 1));
  const rentalTotal = item.price_per_day * d;
  const fee = Math.round(rentalTotal * FEE_RATE);
  const total = rentalTotal + fee + item.deposit;
  const needLogin = () => { toast("로그인 후 이용해주세요"); router.push(`/login?next=/items/${item.id}`); };

  async function requestRental() {
    if (!user) return needLogin();
    setBusy(true);
    try {
      const { error } = await supabase().from("rentals").insert({ item_id: item!.id, start_date: start, days: d, message: note.trim() });
      if (error) throw error;
      toast(`'${item!.name}' 대여 요청을 보냈어요! 마이페이지에서 진행 상황을 확인하세요.`);
      router.push("/mypage");
    } catch (e) { toast(errMsg(e)); } finally { setBusy(false); }
  }

  async function openChat() {
    if (!user) return needLogin();
    const sb = supabase();
    const { data: existing } = await sb.from("conversations").select("id").eq("item_id", item!.id).eq("borrower_id", user.id).maybeSingle();
    if (existing) return router.push(`/chats/${existing.id}`);
    const { data, error } = await sb.from("conversations").insert({ item_id: item!.id }).select("id").single();
    if (error) return toast(errMsg(error));
    router.push(`/chats/${data.id}`);
  }

  async function submitReview() {
    if (!myRating) return toast("별점을 선택해주세요");
    if (!comment.trim()) return toast("한줄평을 입력해주세요");
    const { error } = await supabase().from("reviews").insert({ item_id: item!.id, rental_id: reviewableRental, rating: myRating, comment: comment.trim() });
    if (error) return toast(errMsg(error));
    setMyRating(0); setComment(""); toast("리뷰가 등록됐어요. 감사해요!"); load();
  }

  async function toggleHidden() {
    const status = item!.status === "hidden" ? "available" : "hidden";
    const { error } = await supabase().from("items").update({ status }).eq("id", item!.id);
    if (error) return toast(errMsg(error));
    toast(status === "hidden" ? "목록에서 숨겼어요" : "다시 공개했어요"); load();
  }
  async function remove() {
    if (!confirm("정말 삭제할까요? 대여 기록과 리뷰도 함께 삭제돼요.")) return;
    const { error } = await supabase().from("items").delete().eq("id", item!.id);
    if (error) return toast(errMsg(error));
    toast("삭제했어요"); router.push("/mypage");
  }

  const statusLabel = item.status === "available" ? "대여가능" : item.status === "rented" ? "대여중" : "숨김";

  return (
    <main className="page" style={{ maxWidth: 560 }}>
      <div className="panel">
        <div className="detail-thumb" style={{ background: bgFor(item.category) }}>
          {item.image_url ? <img src={item.image_url} alt={item.name} /> : item.emoji}
        </div>
        <div className="detail-body">
          <div className="cat">{item.category}{item.region ? ` · ${item.region}` : ""}</div>
          <h2>{item.name}</h2>
          <p className="desc" style={{ whiteSpace: "pre-wrap" }}>{item.description}</p>

          <div className="owner-row">
            <div>
              <div className="owner-name">{isOwner ? "내가 등록한 물건" : `${item.profiles?.name ?? "알 수 없음"} 님의 물건`}</div>
              <div className="owner-sub">{r ? <><Stars rating={r.avg} size={12} /> {r.avg.toFixed(1)} · 리뷰 {r.count}개</> : "아직 받은 리뷰가 없어요"}</div>
            </div>
            {r && <div className="trust-badge">신뢰도 {Math.round((r.avg / 5) * 100)}%</div>}
          </div>

          {!isOwner && (
            <>
              <div className="qty-row">
                <label>시작일</label>
                <input type="date" value={start} min={today()} onChange={(e) => setStart(e.target.value)}
                  style={{ padding: "7px 10px", border: "1.5px solid var(--line)", borderRadius: 8, fontFamily: "inherit" }} />
                <label>일수</label>
                <input type="number" value={days} min={1} max={30} onChange={(e) => setDays(parseInt(e.target.value))} />
                <span className={`status-stamp ${item.status}`} style={{ marginLeft: "auto" }}>{statusLabel}</span>
              </div>
              <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="빌려주는 분께 남길 메시지 (선택)" />
              </div>
            </>
          )}

          <div className="fee-box">
            <div className="fee-row"><span>대여료 ({money(item.price_per_day)} × {d}일)</span><span className="val">{money(rentalTotal)}</span></div>
            <div className="fee-row"><span>보증금 (반납 시 환급)</span><span className="val">{money(item.deposit)}</span></div>
            <div className="fee-row"><span style={{ color: "var(--ink-soft)" }}>플랫폼 수수료 (10%)</span><span className="val" style={{ color: "var(--red)" }}>{money(fee)}</span></div>
            <div className="fee-row total"><span>총 결제 예정 금액</span><span className="val">{money(total)}</span></div>
          </div>

          <div className="detail-actions">
            {isOwner ? (
              <>
                <button className="btn btn-ghost" onClick={toggleHidden}>{item.status === "hidden" ? "다시 공개" : "목록에서 숨기기"}</button>
                <button className="btn btn-danger" onClick={remove}>삭제</button>
              </>
            ) : (
              <>
                <button className="btn btn-ghost" onClick={openChat}>💬 채팅하기</button>
                <button className="btn btn-primary" onClick={requestRental} disabled={busy || item.status !== "available"}>
                  {item.status === "available" ? "빌리기 요청" : "지금은 대여중"}
                </button>
              </>
            )}
          </div>
          {!isOwner && <p className="muted" style={{ marginTop: 10, fontSize: 12 }}>요청 후 빌려주는 분이 수락하면 대여가 확정돼요. 결제·보증금은 현재 당사자 간 직접 정산해요.</p>}

          <div className="review-section">
            <h4>리뷰 ({reviews.length})</h4>
            {reviews.length === 0 && <div className="review-empty">아직 리뷰가 없어요.</div>}
            {reviews.map((rv) => (
              <div className="review-item" key={rv.id}>
                <div className="review-head"><span>{rv.profiles?.name ?? "알 수 없음"}</span><Stars rating={rv.rating} /></div>
                <div className="review-comment">{rv.comment}</div>
              </div>
            ))}
            {reviewableRental && (
              <div className="review-form" style={{ marginTop: 12 }}>
                <div className="star-input">
                  {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= myRating ? "active" : ""} onClick={() => setMyRating(n)}>★</span>)}
                </div>
                <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={500} placeholder="대여 경험을 남겨주세요" />
                <button className="btn btn-ghost" onClick={submitReview}>리뷰 등록</button>
              </div>
            )}
            {!isOwner && !reviewableRental && <div className="review-empty" style={{ paddingBottom: 0 }}>리뷰는 이 물건을 빌리고 반납을 마친 분만 남길 수 있어요.</div>}
          </div>
        </div>
      </div>
    </main>
  );
}
