import "../../styles/charts.css";

const PALETTE = ["a", "b", "c", "d"];

export default function WordCloud({ aggregate, stage = false }) {
  const words = aggregate?.words || [];
  const total = aggregate?.total || 0;
  const minSize = stage ? 1.3 : 0.85;
  const maxSize = stage ? 4.6 : 2.1;
  const maxCount = Math.max(1, ...words.map((w) => w.count));

  return (
    <div className={`chart ${stage ? "chart--stage" : ""}`}>
      <div className="chart__meta">
        <span>{total} response{total === 1 ? "" : "s"}</span>
      </div>
      <div className="wordcloud">
        {words.length === 0 && <div className="wordcloud__empty">Waiting for responses&hellip;</div>}
        {words.map((w, i) => {
          const scale = Math.sqrt(w.count / maxCount);
          const size = minSize + scale * (maxSize - minSize);
          return (
            <span
              key={w.text}
              className={`wordcloud__word wordcloud__word--${PALETTE[i % PALETTE.length]}`}
              style={{ fontSize: `${size}rem` }}
              title={`${w.count} time${w.count === 1 ? "" : "s"}`}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </div>
  );
}
