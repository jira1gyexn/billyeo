import Link from "next/link";
import { avgRating, bgFor, money, type Item } from "@/lib/constants";
import Stars from "./Stars";

export default function ItemCard({ item, idx }: { item: Item; idx: number }) {
  const rot = idx % 3 === 0 ? "-1deg" : idx % 3 === 1 ? "1deg" : "0.4deg";
  const r = avgRating(item.reviews);
  return (
    <Link href={`/items/${item.id}`} className="tag-card" style={{ transform: `rotate(${rot})` }}>
      <div className="hole" />
      <div className="tag-thumb" style={{ background: bgFor(item.category) }}>
        {item.image_url ? <img src={item.image_url} alt={item.name} /> : item.emoji}
      </div>
      <div className="tag-body">
        <div className="cat">{item.category}{item.region ? ` · ${item.region}` : ""}</div>
        <h3>{item.name}</h3>
        <div className="rating-line">
          {r ? <><Stars rating={r.avg} size={11} /> <span className="mono">{r.avg.toFixed(1)} ({r.count})</span></> : "아직 리뷰 없음"}
        </div>
        <div className="price-row">
          <div className="price">{money(item.price_per_day)}<small>/일</small></div>
          <div className={`status-stamp ${item.status}`}>{item.status === "available" ? "대여가능" : "대여중"}</div>
        </div>
      </div>
    </Link>
  );
}
