"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { IconChat, IconHome, IconPlus, IconUser } from "./Icons";

export default function Header() {
  const { user, name } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const href = (h: string) => (user ? h : `/login?next=${encodeURIComponent(h)}`);
  const isHome = path === "/" || path.startsWith("/items/") && path !== "/items/new";
  const tabs = [
    { h: "/", l: "둘러보기", a: isHome, i: <IconHome /> },
    { h: href("/items/new"), l: "등록", a: path === "/items/new", i: <span className="ic"><IconPlus /></span>, plus: true },
    { h: href("/chats"), l: "채팅", a: path.startsWith("/chats"), i: <IconChat /> },
    { h: href("/mypage"), l: "마이", a: path === "/mypage", i: <IconUser /> },
  ];
  return (
    <>
      <header>
        <Link href="/" className="logo"><div className="tag-icon" /><span className="display">빌려드립니다</span></Link>
        <nav>
          <Link href="/" className={`nav-link ${isHome ? "active" : ""}`}>둘러보기</Link>
          <Link href={href("/chats")} className={`nav-link ${path.startsWith("/chats") ? "active" : ""}`}>채팅</Link>
          <Link href={href("/mypage")} className={`nav-link ${path === "/mypage" ? "active" : ""}`}>마이페이지</Link>
        </nav>
        <div className="hdr-right">
          <button className="btn btn-primary" onClick={() => router.push(href("/items/new"))}><IconPlus /> 물건 등록</button>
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
      <nav className="tab-bar" aria-label="하단 메뉴">
        {tabs.map((t) => (
          <Link key={t.l} href={t.h} className={`${t.a ? "active" : ""} ${t.plus ? "plus" : ""}`}>{t.i}<span>{t.l}</span></Link>
        ))}
      </nav>
    </>
  );
}
