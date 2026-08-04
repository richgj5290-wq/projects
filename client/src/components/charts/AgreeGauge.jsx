import "../../styles/charts.css";

export default function AgreeGauge({ aggregate, stage = false }) {
  const total = aggregate?.total || 0;
  const mean = aggregate?.mean ?? 50;
  const buckets = aggregate?.buckets || [];
  const maxBucket = Math.max(1, ...buckets.map((b) => b.count));

  return (
    <div className={`chart ${stage ? "chart--stage" : ""}`}>
      <div className="chart__meta">
        <span>{total} response{total === 1 ? "" : "s"}</span>
      </div>
      <div className={`gauge ${stage ? "gauge--stage" : ""}`}>
        <div className="gauge__track">
          <div className="gauge__marker" style={{ left: `${mean}%` }}>
            <span className="gauge__marker-label">{total ? Math.round(mean) : "—"}</span>
          </div>
        </div>
        <div className="gauge__endlabels">
          <span>Strongly Disagree</span>
          <span>Strongly Agree</span>
        </div>
        <div className="gauge__buckets">
          {buckets.map((b) => (
            <div key={b.label} className="gauge__bucket">
              <span className="histogram__count">{b.count}</span>
              <div
                className="gauge__bucket-bar"
                style={{ height: `${total > 0 ? Math.max(2, (b.count / maxBucket) * 100) : 0}%` }}
              />
              <span className="gauge__bucket-label">{b.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
