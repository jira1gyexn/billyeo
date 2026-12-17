import Link from "next/link";
import { avgRating, bgFor, money, type Item } from "@/lib/constants";

export const statusLabel = (s: string) => (s === "available" ? "대여가능" : s === "rented" ? "대여중" : "숨김");

export default function ItemCard({ item, idx }: { item: Item; idx: number }) {
  const rot = idx % 3 === 0 ? "-0.8deg" : idx % 3 === 1 ? "0.8deg" : "0.3deg";
  const r = avgRating(item.reviews);
  return (
    <Link href={`/items/${item.id}`} className="tag-card" style={{ transform: `rotate(${rot})` }}>
      <div className="hole" />
      <div className="tag-thumb" style={{ background: bgFor(item.category) }}>
        {item.image_url ? <img src={item.image_url} alt={item.name} /> : item.emoji}
        <span className={`thumb-badge ${item.status}`}>{statusLabel(item.status)}</span>
      </div>
      <div className="tag-body">
        <div className="cat">{item.region || item.category}</div>
        <h3>{item.name}</h3>
        <div className="price-row">
          <div className="price">{money(item.price_per_day)}<small>/일</small></div>
          <div className="rating-line">
            {r ? <><span className="star">★</span><span>{r.avg.toFixed(1)}</span><span>({r.count})</span></> : "리뷰 없음"}
          </div>
        </div>
      </div>
    </Link>
  );
}
