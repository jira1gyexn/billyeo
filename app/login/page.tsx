"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { errMsg } from "@/lib/constants";
import { useToast } from "@/components/Toast";

function LoginForm() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [pw, setPw] = useState("");
  const [agree, setAgree] = useState(false);
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const router = useRouter(); const params = useSearchParams(); const toast = useToast();
  const nextRaw = params.get("next") || "/";
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/";

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    if (!email || !pw) return setMsg("이메일과 비밀번호를 입력해주세요");
    setBusy(true);
    try {
      const sb = supabase();
      if (mode === "signup") {
        if (!name.trim()) return setMsg("이름(닉네임)을 입력해주세요");
        if (pw.length < 8) return setMsg("비밀번호는 8자 이상으로 해주세요");
        if (!agree) return setMsg("이용약관과 개인정보처리방침에 동의해주세요");
        const { data, error } = await sb.auth.signUp({
          email: email.trim(), password: pw,
          options: { data: { name: name.trim() }, emailRedirectTo: `${location.origin}${next}` },
        });
        if (error) throw error;
        if (!data.session) { setMsg(""); toast("인증 메일을 보냈어요. 메일의 링크를 누르면 가입이 완료돼요."); setMode("login"); return; }
        toast(`${name.trim()}님, 가입을 환영해요!`);
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) throw error;
        toast("환영합니다!");
      }
      router.replace(next);
    } catch (err) { setMsg(errMsg(err)); } finally { setBusy(false); }
  }

  return (
    <main className="page" style={{ maxWidth: 900 }}>
      <div className="panel auth-split">
      <div className="auth-art">
        <div className="art-tag" />
        <h3>사지 말고<br />빌려 쓰는<br />우리 동네 물건</h3>
        <ul><li>하루 단위로 필요한 만큼만</li><li>보증금은 반납하면 환급</li><li>반납한 사람만 남기는 진짜 리뷰</li></ul>
      </div>
      <form className="form-body" onSubmit={submit}>
        <h2 className="display">{mode === "login" ? "로그인" : "회원가입"}</h2>
        <p className="sub">빌리고 빌려주려면 로그인이 필요해요.</p>
        <div className="auth-tabs">
          <div className={`auth-tab ${mode === "login" ? "active" : ""}`} onClick={() => { setMode("login"); setMsg(""); }}>로그인</div>
          <div className={`auth-tab ${mode === "signup" ? "active" : ""}`} onClick={() => { setMode("signup"); setMsg(""); }}>회원가입</div>
        </div>
        {mode === "signup" && (
          <div className="field"><label>이름(닉네임)</label><input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder="홍길동" /></div>
        )}
        <div className="field"><label>이메일</label><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" placeholder="you@example.com" /></div>
        <div className="field"><label>비밀번호</label><input value={pw} onChange={(e) => setPw(e.target.value)} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="8자 이상" /></div>
        {mode === "signup" && (
          <label className="check-row">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>(필수) <a href="/terms" target="_blank" style={{ textDecoration: "underline" }}>이용약관</a> 및 <a href="/privacy" target="_blank" style={{ textDecoration: "underline" }}>개인정보처리방침</a>에 동의합니다</span>
          </label>
        )}
        <div className="auth-msg">{msg}</div>
        <button className="btn btn-primary btn-lg" style={{ width: "100%" }} disabled={busy}>{busy ? "처리 중…" : mode === "login" ? "로그인" : "회원가입"}</button>
      </form>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
