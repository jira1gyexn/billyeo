export default function Stars({ rating, size = 13 }: { rating: number; size?: number }) {
  return (
    <span aria-label={`별점 ${rating.toFixed(1)}`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} style={{ fontSize: size, color: i <= Math.round(rating) ? "var(--amber)" : "var(--line)" }}>★</span>
      ))}
    </span>
  );
}
