import { Link } from "react-router-dom";
import Wordmark from "../components/Wordmark.jsx";

export default function Home() {
  return (
    <div className="screen screen--navy">
      <div className="container" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 40 }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 22 }}>
            <Wordmark size="lg" />
          </div>
          <h1 style={{ fontSize: 34, marginBottom: 10 }}>Live Seminar Response</h1>
          <p style={{ opacity: 0.72, fontSize: 16, maxWidth: 420, margin: "0 auto" }}>
            Real-time polling, word clouds, and live results for University School seminars and lectures.
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Link to="/join" className="btn btn--primary btn--lg btn--block grow-tap">
            Join a Session
          </Link>
          <Link to="/new" className="btn btn--ghost btn--lg btn--block grow-tap">
            I'm Presenting
          </Link>
        </div>
      </div>
      <div style={{ textAlign: "center", padding: 24, opacity: 0.45, fontSize: 12, letterSpacing: "0.04em" }}>
        No login required for attendees
      </div>
    </div>
  );
}
