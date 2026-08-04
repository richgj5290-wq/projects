import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import Wordmark from "../components/Wordmark.jsx";

export default function AudienceJoin() {
  const { code: codeFromUrl } = useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState(codeFromUrl ? codeFromUrl.toUpperCase() : "");

  function handleSubmit(e) {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) return;
    navigate(`/audience/${clean}`);
  }

  return (
    <div className="screen screen--navy">
      <div className="container" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 32 }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 26 }}>
            <Wordmark />
          </div>
          <h1 style={{ fontSize: 26 }}>Enter Session Code</h1>
          <p style={{ opacity: 0.65, marginTop: 8, fontSize: 15 }}>Given by your presenter, or scanned from the QR code.</p>
        </div>

        <form onSubmit={handleSubmit} className="card" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <input
            className="input input--code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
            placeholder="ABCDE"
            autoFocus
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
          />
          <button type="submit" className="btn btn--primary btn--lg btn--block grow-tap" disabled={code.trim().length < 4}>
            Join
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
