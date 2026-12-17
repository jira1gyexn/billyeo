"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { CATEGORIES, type Item } from "@/lib/constants";
import ItemCard from "@/components/ItemCard";
import { IconSearch } from "@/components/Icons";

export default function Home() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cat, setCat] = useState("전체");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      let req = supabase()
        .from("items")
        .select("*, profiles(name), reviews(rating)")
        .neq("status", "hidden")
        .order("created_at", { ascending: false })
        .limit(120);
      if (cat !== "전체") req = req.eq("category", cat);
      const safe = query.replace(/[%_,()\\]/g, " ").trim();
      if (safe) req = req.ilike("name", `%${safe}%`);
      const { data, error } = await req;
      if (cancelled) return;
      if (error) setError(error.message); else { setError(""); setItems((data as Item[]) || []); }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [cat, query]);

  // 입력 중에는 300ms 디바운스
  useEffect(() => { const t = setTimeout(() => setQuery(q), 300); return () => clearTimeout(t); }, [q]);

  const title = useMemo(() => (query ? `'${query}' 검색 결과` : cat === "전체" ? "지금 빌릴 수 있는 물건" : cat), [query, cat]);

  return (
    <main>
      <section className="hero">
        <div>
          <span className="eyebrow">이웃과 나누는 물건 대여</span>
          <h1>안 쓰는 물건, <span className="accent">빌려주고</span><br />필요한 물건, <span className="accent">빌려쓰고</span></h1>
          <p>캠핑용품부터 전동드릴까지 — 사지 말고 빌리세요. 대화는 채팅으로, 대여는 요청과 수락으로 간단하게.</p>
          <form className="search-tag" onSubmit={(e) => { e.preventDefault(); setQuery(q); }}>
            <IconSearch />
            <input value={q} onChange={(e) => setQ(e.target.value)} type="text" placeholder="어떤 물건을 찾으세요? (예: 텐트, 드릴)" aria-label="물건 검색" />
            <button className="btn btn-primary">검색</button>
          </form>
          <div className="hero-points"><span>하루 단위 대여</span><span>보증금은 반납 시 환급</span><span>반납한 사람만 남기는 리뷰</span></div>
        </div>
        <div className="hero-art" aria-hidden="true">
          {[["⛺", "캠핑 텐트", "15,000", "#DFE8DF"], ["📷", "미러리스 카메라", "25,000", "#E6E9E4"], ["🛠️", "전동드릴 세트", "8,000", "#F1E3D0"]].map(([e, n, p, bg]) => (
            <div className="mini-tag" key={n}><div className="mt-thumb" style={{ background: bg }}>{e}</div><b>{n}</b><div className="mt-price">{p}원<small>/일</small></div></div>
          ))}
          <div className="stamp">대여중</div>
        </div>
      </section>

      <div className="cat-wrap">
        <div className="categories">
          {["전체", ...CATEGORIES].map((c) => (
            <span key={c} role="button" tabIndex={0} className={`chip ${c === cat ? "active" : ""}`} onClick={() => setCat(c)} onKeyDown={(e) => e.key === "Enter" && setCat(c)}>{c}</span>
          ))}
        </div>
      </div>

      <div className="section-title">
        <h2 className="display">{title}</h2>
        <span>{loading ? "불러오는 중…" : `${items.length}개`}</span>
      </div>
      <div className="grid">
        {error && <div className="empty" style={{ gridColumn: "1/-1" }}>목록을 불러오지 못했어요: {error}</div>}
        {!loading && !error && items.length === 0 && (
          <div style={{ gridColumn: "1/-1", textAlign: "center", padding: "50px 20px", color: "var(--ink-soft)" }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🏷️</div>
            <div style={{ fontWeight: 700, color: "var(--ink)", marginBottom: 6 }}>{query ? "검색 결과가 없어요" : "아직 등록된 물건이 없어요"}</div>
            <div style={{ fontSize: 13, marginBottom: 18 }}>안 쓰는 물건을 가장 먼저 올려보세요.</div>
            <Link className="btn btn-primary" href="/items/new">+ 물건 등록하기</Link>
          </div>
        )}
        {items.map((i, idx) => <ItemCard key={i.id} item={i} idx={idx} />)}
      </div>

      <section className="how">
        <div className="how-inner">
          <h2 className="display">이렇게 빌려요</h2>
          <div className="how-steps">
            <div className="how-step"><b>찾고 물어보기</b><span>필요한 물건을 찾아 채팅으로 상태와 거래 장소를 확인해요.</span></div>
            <div className="how-step"><b>빌리기 요청</b><span>날짜와 일수를 정해 요청하면, 빌려주는 분이 수락해요.</span></div>
            <div className="how-step"><b>반납하고 리뷰</b><span>쓰고 돌려주면 보증금을 돌려받고, 리뷰로 신뢰를 쌓아요.</span></div>
          </div>
        </div>
      </section>

      <section className="lend-cta">
        <div className="lend-inner">
          <div>
            <h2 className="display">안 쓰는 물건, 빌려주고 용돈 벌어요</h2>
            <p>사진 한 장과 하루 대여료만 정하면 바로 올라가요.</p>
          </div>
          <Link className="btn btn-lg" href="/items/new">물건 등록하기</Link>
        </div>
      </section>
    </main>
  );
}
