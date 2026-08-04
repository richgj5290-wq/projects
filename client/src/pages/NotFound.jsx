import { Link } from "react-router-dom";
import Wordmark from "../components/Wordmark.jsx";

export default function NotFound() {
  return (
    <div className="screen screen--cream">
      <div className="container" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 24, textAlign: "center" }}>
        <Wordmark />
        <h1 style={{ fontSize: 26 }}>Page not found</h1>
        <Link to="/" className="btn btn--navy">
          Back home
        </Link>
      </div>
    </div>
  );
}
