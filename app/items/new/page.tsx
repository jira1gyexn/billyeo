"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { CATEGORIES, EMOJIS, errMsg } from "@/lib/constants";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import RequireAuth from "@/components/RequireAuth";
import { IconPlus } from "@/components/Icons";

function NewItemForm() {
  const { user } = useAuth(); const router = useRouter(); const toast = useToast();
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [name, setName] = useState(""); const [category, setCategory] = useState(CATEGORIES[0]);
  const [price, setPrice] = useState(""); const [deposit, setDeposit] = useState("");
  const [region, setRegion] = useState(""); const [desc, setDesc] = useState("");
  const [file, setFile] = useState<File | null>(null); const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);

  function pickFile(f: File | null) {
    if (f && f.size > 5 * 1024 * 1024) { toast("사진은 5MB 이하만 올릴 수 있어요"); return; }
    setFile(f); setPreview(f ? URL.createObjectURL(f) : "");
  }

  async function submit() {
    const p = parseInt(price); const d = parseInt(deposit) || 0;
    if (!name.trim() || !p) return toast("물건 이름과 대여료를 입력해주세요");
    if (p < 100) return toast("대여료는 100원 이상이어야 해요");
    setBusy(true);
    try {
      const sb = supabase();
      let image_url: string | null = null;
      if (file && user) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
        const path = `${user.id}/${Date.now()}.${ext}`;
        const up = await sb.storage.from("item-images").upload(path, file, { contentType: file.type });
        if (up.error) throw up.error;
        image_url = sb.storage.from("item-images").getPublicUrl(path).data.publicUrl;
      }
      const { data, error } = await sb.from("items").insert({
        name: name.trim(), category, emoji, image_url, price_per_day: p, deposit: d,
        region: region.trim(), description: desc.trim() || "등록된 물건이에요.",
      }).select("id").single();
      if (error) throw error;
      toast(`'${name.trim()}' 등록 완료!`);
      router.push(`/items/${data.id}`);
    } catch (e) { toast("등록 실패: " + errMsg(e)); } finally { setBusy(false); }
  }

  return (
    <main className="page" style={{ maxWidth: 560 }}>
      <div className="panel form-body">
        <h2 className="display">내 물건 등록하기</h2>
        <p className="sub">간단히 정보를 입력하면 목록에 바로 올라가요.</p>
        <div className="field">
          <label>사진 (선택)</label>
          {preview ? (
            <div>
              <img src={preview} alt="미리보기" className="photo-preview" />
              <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => pickFile(null)}>사진 지우기</button>
            </div>
          ) : (
            <label className="upload-box">
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => pickFile(e.target.files?.[0] || null)} />
              <span className="up-ic"><IconPlus /></span>
              <b>사진 올리기</b>
              <span>JPG·PNG·WEBP, 5MB 이하 · 사진이 있으면 더 잘 빌려져요</span>
            </label>
          )}
        </div>
        {!file && (
          <div className="field">
            <label>사진 대신 쓸 아이콘</label>
            <div className="emoji-picker">
              {EMOJIS.map((em) => <div key={em} className={`emoji-opt ${em === emoji ? "selected" : ""}`} onClick={() => setEmoji(em)}>{em}</div>)}
            </div>
          </div>
        )}
        <div className="field"><label>물건 이름</label><input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="예: 캠핑용 화로대" /></div>
        <div className="field-row">
          <div className="field"><label>카테고리</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </div>
          <div className="field"><label>거래 지역</label><input value={region} onChange={(e) => setRegion(e.target.value)} maxLength={40} placeholder="예: 서울 마포구" /></div>
        </div>
        <div className="field-row">
          <div className="field"><label>일일 대여료 (원)</label><input value={price} onChange={(e) => setPrice(e.target.value)} type="number" min={100} placeholder="10000" /></div>
          <div className="field"><label>보증금 (원)</label><input value={deposit} onChange={(e) => setDeposit(e.target.value)} type="number" min={0} placeholder="30000" /></div>
        </div>
        <div className="field"><label>설명</label><textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} maxLength={1000} placeholder="상태와 특징, 구성품을 적어주세요" /></div>
        <button className="btn btn-primary btn-lg" style={{ width: "100%" }} onClick={submit} disabled={busy}>{busy ? "등록 중…" : "등록 완료"}</button>
      </div>
    </main>
  );
}

export default function NewItemPage() { return <RequireAuth><NewItemForm /></RequireAuth>; }
