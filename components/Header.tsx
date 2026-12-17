"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";

export default function Header() {
  const { user, name } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const go = (href: string) => router.push(user ? href : `/login?next=${encodeURIComponent(href)}`);
  return (
    <header>
      <Link href="/" className="logo">
        <div className="tag-icon" />
        <span className="display">빌려드립니다</span>
      </Link>
      <nav>
        <Link href="/" className={`nav-link ${path === "/" ? "active" : ""}`}>둘러보기</Link>
        <a onClick={() => go("/chats")} className={`nav-link ${path.startsWith("/chats") ? "active" : ""}`}>채팅</a>
        <a onClick={() => go("/mypage")} className={`nav-link ${path === "/mypage" ? "active" : ""}`}>마이페이지</a>
      </nav>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button className="btn btn-primary" onClick={() => go("/items/new")}>+ 물건 등록</button>
        {user ? (
          <Link href="/mypage" className="user-badge" title="마이페이지로 이동">
            <div className="user-avatar">{name ? name[0] : "?"}</div>
            <span className="badge-name">{name}</span>
          </Link>
        ) : (
          <Link href="/login" className="btn btn-ghost">로그인</Link>
        )}
      </div>
    </header>
  );
}
