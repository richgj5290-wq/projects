import "../../styles/charts.css";

export default function BarChart({ options, aggregate, stage = false }) {
  const counts = aggregate?.counts || {};
  const total = aggregate?.total || 0;
  const max = Math.max(1, ...options.map((o) => counts[o.id] || 0));
  const leadingId = total > 0 ? options.reduce((a, b) => ((counts[b.id] || 0) > (counts[a.id] || 0) ? b : a)).id : null;

  return (
    <div className={`chart ${stage ? "chart--stage" : ""}`}>
      <div className="chart__meta">
        <span>{total} response{total === 1 ? "" : "s"}</span>
      </div>
      <div className={`barchart ${stage ? "barchart--stage" : ""}`}>
        {options.map((opt) => {
          const count = counts[opt.id] || 0;
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          const widthPct = total > 0 ? Math.max(2, (count / max) * 100) : 0;
          const leading = opt.id === leadingId && count > 0;
          return (
            <div key={opt.id}>
              <div className="barrow__top">
                <span className="barrow__label">{opt.text}</span>
                <span className="barrow__stat">
                  {count} · {pct}%
                </span>
              </div>
              <div className="barrow__track">
                <div
                  className={`barrow__fill ${leading ? "barrow__fill--leading" : ""}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
