export default function Wordmark({ size = "md", tagline = "Live Audience Response" }) {
  return (
    <div className={`wordmark ${size === "lg" ? "wordmark--lg" : ""}`}>
      <div className="wordmark__badge" aria-hidden="true">
        US
      </div>
      <div className="wordmark__text">
        <span className="wordmark__name">University School</span>
        {tagline && <span className="wordmark__tagline">{tagline}</span>}
      </div>
    </div>
  );
}
