import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import Wordmark from "../components/Wordmark.jsx";
import { createSession } from "../lib/api.js";
import { savePresenterToken } from "../lib/identity.js";

export default function PresenterNew() {
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { session } = await createSession(title.trim() || "Untitled Seminar");
      savePresenterToken(session.id, session.presenterToken);
      navigate(`/presenter/${session.id}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div className="screen screen--navy">
      <div className="container" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 32 }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 26 }}>
            <Wordmark />
          </div>
          <h1 style={{ fontSize: 26 }}>New Session</h1>
          <p style={{ opacity: 0.65, marginTop: 8, fontSize: 15 }}>Give your seminar a name attendees will recognize.</p>
        </div>

        <form onSubmit={handleSubmit} className="card" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div className="field">
            <label htmlFor="title">Session Title</label>
            <input
              id="title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Junior Seminar &mdash; Civic Life"
              autoFocus
              maxLength={120}
            />
          </div>
          {error && <p className="error-banner">{error}</p>}
          <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={loading}>
            {loading ? "Creating&hellip;" : "Create Session"}
          </button>
        </form>

        <div style={{ textAlign: "center" }}>
          <Link to="/" className="link-quiet">
            &larr; Back
          </Link>
        </div>
      </div>
    </div>
  );
}
