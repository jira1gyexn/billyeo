import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { ToastProvider } from "@/components/Toast";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "빌려드립니다 — 안 쓰는 물건, 필요한 사람에게",
  description: "캠핑용품부터 전동드릴까지 — 사지 말고 빌리세요. 개인 간 물건 대여 마켓플레이스.",
};

export const viewport: Viewport = { themeColor: "#F3ECE1" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preload" href="/fonts/OkDanDan-Bold.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;900&family=IBM+Plex+Mono:wght@500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthProvider>
          <ToastProvider>
            <Header />
            <div className="app-main">{children}</div>
            <footer>
              <div className="f-brand"><div className="tag-icon" /><span className="display">빌려드립니다</span></div>
              <div className="f-links"><Link href="/terms">이용약관</Link><Link href="/privacy">개인정보처리방침</Link></div>
              <p className="f-note">© 빌려드립니다 · 빌려드립니다는 통신판매중개자로서 거래 당사자가 아니며, 물건의 상태·대여 이행에 대한 책임은 각 회원에게 있습니다.</p>
            </footer>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
