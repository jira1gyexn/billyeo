"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { CATEGORIES, type Item } from "@/lib/constants";
import ItemCard from "@/components/ItemCard";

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
        <span className="eyebrow mono">전국 어디서나 · 대여 마켓플레이스</span>
        <h1>안 쓰는 물건, <span className="accent display">빌려주고</span><br />필요한 물건, <span className="accent display">빌려쓰고</span></h1>
        <p>캠핑용품부터 전동드릴까지 — 사지 말고 빌리세요. 거래는 채팅으로, 결제는 안전하게.</p>
        <form className="search-tag" onSubmit={(e) => { e.preventDefault(); setQuery(q); }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} type="text" placeholder="어떤 물건을 찾으세요? (예: 텐트, 드릴, 프로젝터)" />
          <button className="btn btn-primary">검색</button>
        </form>
        <div className="categories">
          {["전체", ...CATEGORIES].map((c) => (
            <span key={c} className={`chip ${c === cat ? "active" : ""}`} onClick={() => setCat(c)}>{c}</span>
          ))}
        </div>
      </section>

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
    </main>
  );
}
