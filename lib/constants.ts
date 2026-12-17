export const CATEGORIES = [
  "디지털/가전", "가구/인테리어", "유아동/유아도서", "생활/가공식품", "여성의류", "여성잡화",
  "뷰티/미용", "남성패션/잡화", "스포츠/레저", "게임/취미", "도서/티켓/음반", "반려동물용품", "기타 중고물품",
];
export const EMOJIS = ["⛺", "🛠️", "📽️", "🎈", "🚲", "👶", "🎸", "📷", "🏕️", "🔧", "🎮", "⚽"];
export const FEE_RATE = 0.1;

const BG: Record<string, string> = {
  "디지털/가전": "#E7ECF5", "가구/인테리어": "#F3E9DC", "유아동/유아도서": "#FDF0DC",
  "생활/가공식품": "#E9F2E0", "여성의류": "#FBE7E0", "여성잡화": "#F6E5EE",
  "뷰티/미용": "#FDE8EF", "남성패션/잡화": "#E4EEE9", "스포츠/레저": "#E4F0EE",
  "게임/취미": "#EDE7F6", "도서/티켓/음반": "#EAF0F5", "반려동물용품": "#F3ECE0", "기타 중고물품": "#EFEFEF",
};
export const bgFor = (cat: string) => BG[cat] || "#F1F4EF";
export const money = (n: number) => n.toLocaleString("ko-KR") + "원";

export const RENTAL_STATUS: Record<string, string> = {
  requested: "요청됨", accepted: "대여중", rejected: "거절됨", cancelled: "취소됨", returned: "반납완료",
};

export type Item = {
  id: number; owner_id: string; name: string; category: string; emoji: string; image_url: string | null;
  price_per_day: number; deposit: number; description: string; region: string;
  status: "available" | "rented" | "hidden"; created_at: string;
  profiles?: { name: string } | null; reviews?: { rating: number }[];
};

export function avgRating(reviews?: { rating: number }[]) {
  if (!reviews || reviews.length === 0) return null;
  return { avg: reviews.reduce((a, r) => a + r.rating, 0) / reviews.length, count: reviews.length };
}

export function errMsg(e: unknown): string {
  const m = (e as { message?: string })?.message || String(e);
  if (m.includes("Invalid login credentials")) return "이메일 또는 비밀번호가 올바르지 않아요";
  if (m.includes("User already registered")) return "이미 가입된 이메일이에요";
  if (m.includes("Password should be")) return "비밀번호는 6자 이상이어야 해요";
  if (m.includes("Email not confirmed")) return "이메일 인증을 먼저 완료해주세요 (메일함을 확인해주세요)";
  return m;
}
