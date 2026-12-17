"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { avgRating, bgFor, errMsg, FEE_RATE, money, type Item } from "@/lib/constants";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import Stars from "@/components/Stars";
import Link from "next/link";
import { IconBack, IconChat } from "@/components/Icons";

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
  const showCta = !!item && user?.id !== item.owner_id;
  useEffect(() => {
    document.body.classList.toggle("has-cta", showCta);
    return () => document.body.classList.remove("has-cta");
  }, [showCta]);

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
  if (!item) return <main className="page-wide"><div className="empty">불러오는 중…</div></main>;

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
  const ownerName = item.profiles?.name ?? "알 수 없음";

  return (
    <main className="page-wide">
      <Link href="/" className="back-link"><IconBack /> 목록으로</Link>
      <div className="detail-grid">
        <div className="d-main">
          <div className="detail-thumb" style={{ background: bgFor(item.category) }}>
            {item.image_url ? <img src={item.image_url} alt={item.name} /> : item.emoji}
          </div>
          <div className="detail-info">
            <div className="cat">{item.category}{item.region ? ` · ${item.region}` : ""}</div>
            <h1>{item.name}</h1>
            <p className="desc">{item.description}</p>
            <div className="owner-row">
              <div className="user-avatar">{isOwner ? "나" : ownerName[0]}</div>
              <div>
                <div className="owner-name">{isOwner ? "내가 등록한 물건" : `${ownerName} 님`}</div>
                <div className="owner-sub">{r ? <><Stars rating={r.avg} size={12} /> {r.avg.toFixed(1)} · 리뷰 {r.count}개</> : "아직 받은 리뷰가 없어요"}</div>
              </div>
              {r && <div className="trust-badge">신뢰도 {Math.round((r.avg / 5) * 100)}%</div>}
            </div>
          </div>

        </div>

        <aside className="book-card">
          <div className="bc-head">
            <div className="bc-price">{money(item.price_per_day)}<small> /일</small></div>
            <span className={`status-stamp ${item.status}`}>{statusLabel}</span>
          </div>
          {!isOwner && (
            <>
              <div className="book-inputs">
                <div><label htmlFor="start">시작일</label><input id="start" type="date" value={start} min={today()} onChange={(e) => setStart(e.target.value)} /></div>
                <div><label htmlFor="days">대여 일수</label><input id="days" type="number" value={days} min={1} max={30} onChange={(e) => setDays(parseInt(e.target.value))} /></div>
              </div>
              <div className="book-note">
                <label htmlFor="note">메시지 (선택)</label>
                <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="빌려주는 분께 남길 말" />
              </div>
            </>
          )}
          <div className="fee-box">
            <div className="fee-row"><span>대여료 ({money(item.price_per_day)} × {d}일)</span><span className="val">{money(rentalTotal)}</span></div>
            <div className="fee-row"><span>보증금 (반납 시 환급)</span><span className="val">{money(item.deposit)}</span></div>
            <div className="fee-row"><span>플랫폼 수수료 (10%)</span><span className="val">{money(fee)}</span></div>
            <div className="fee-row total"><span>총 결제 예정</span><span className="val">{money(total)}</span></div>
          </div>
          <div className="detail-actions">
            {isOwner ? (
              <>
                <button className="btn btn-ghost" onClick={toggleHidden}>{item.status === "hidden" ? "다시 공개" : "숨기기"}</button>
                <button className="btn btn-danger" onClick={remove}>삭제</button>
              </>
            ) : (
              <>
                <button className="btn btn-ghost btn-lg" onClick={openChat}><IconChat /> 채팅</button>
                <button className="btn btn-primary btn-lg" onClick={requestRental} disabled={busy || item.status !== "available"}>
                  {item.status === "available" ? "빌리기 요청" : "지금은 대여중"}
                </button>
              </>
            )}
          </div>
          {!isOwner && <p className="book-hint">요청 후 빌려주는 분이 수락하면 대여가 확정돼요. 결제와 보증금은 지금은 당사자끼리 직접 정산해요.</p>}
        </aside>

        <div className="d-rev">
          <div className="review-section">
            <h4>리뷰 {reviews.length}개</h4>
            {reviews.length === 0 && <div className="review-empty">아직 리뷰가 없어요.</div>}
            {reviews.map((rv) => (
              <div className="review-item" key={rv.id}>
                <div className="review-head"><span>{rv.profiles?.name ?? "알 수 없음"}</span><Stars rating={rv.rating} /></div>
                <div className="review-comment">{rv.comment}</div>
              </div>
            ))}
            {reviewableRental && (
              <div className="review-form">
                <div className="star-input" role="radiogroup" aria-label="별점">
                  {[1, 2, 3, 4, 5].map((n) => <span key={n} role="radio" aria-checked={n === myRating} className={n <= myRating ? "active" : ""} onClick={() => setMyRating(n)}>★</span>)}
                </div>
                <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={500} placeholder="대여 경험을 남겨주세요" />
                <button className="btn btn-primary btn-sm" onClick={submitReview}>리뷰 등록</button>
              </div>
            )}
            {!isOwner && !reviewableRental && <div className="review-empty">리뷰는 이 물건을 빌리고 반납을 마친 분만 남길 수 있어요.</div>}
          </div>
        </div>
      </div>

      {!isOwner && (
        <div className="m-cta">
          <div className="p">{money(item.price_per_day)}<small> /일</small></div>
          <button className="btn btn-primary" onClick={requestRental} disabled={busy || item.status !== "available"}>
            {item.status === "available" ? `${d}일 빌리기 요청` : "지금은 대여중"}
          </button>
        </div>
      )}
    </main>
  );
}
