import "../../styles/charts.css";

export default function Histogram({ aggregate, stage = false }) {
  const bins = aggregate?.bins || {};
  const min = aggregate?.min ?? 1;
  const max = aggregate?.max ?? 10;
  const total = aggregate?.total || 0;
  const mean = aggregate?.mean || 0;
  const values = [];
  for (let v = min; v <= max; v++) values.push(v);
  const maxCount = Math.max(1, ...values.map((v) => bins[v] || 0));

  return (
    <div className={`chart ${stage ? "chart--stage" : ""}`}>
      <div className="chart__meta">
        <span>{total} response{total === 1 ? "" : "s"}</span>
        {aggregate?.minLabel || aggregate?.maxLabel ? (
          <span>
            {aggregate.minLabel} &rarr; {aggregate.maxLabel}
          </span>
        ) : null}
      </div>
      <div className={`histogram ${stage ? "histogram--stage" : ""}`}>
        {values.map((v) => {
          const count = bins[v] || 0;
          const heightPct = total > 0 ? Math.max(2, (count / maxCount) * 100) : 0;
          return (
            <div key={v} className="histogram__col">
              <span className="histogram__count">{count}</span>
              <div className="histogram__bar" style={{ height: `${heightPct}%` }} />
              <span className="histogram__value">{v}</span>
            </div>
          );
        })}
      </div>
      <div className="histogram__mean">Average: {total ? mean.toFixed(1) : "—"}</div>
    </div>
  );
}
