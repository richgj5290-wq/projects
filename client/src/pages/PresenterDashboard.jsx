import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate, useSearchParams, Link } from "react-router-dom";
import { getSocket, emitAck } from "../lib/socket.js";
import { getPresenterToken, savePresenterToken } from "../lib/identity.js";
import { exportUrl } from "../lib/api.js";
import Wordmark from "../components/Wordmark.jsx";
import JoinQRCode from "../components/JoinQRCode.jsx";
import ResultChart from "../components/charts/ResultChart.jsx";
import "../styles/presenter.css";

const TYPES = [
  { key: "mc", label: "Multiple Choice" },
  { key: "text", label: "Open Text" },
  { key: "rating", label: "Rating Scale" },
  { key: "agree", label: "Agree / Disagree" },
];

export default function PresenterDashboard() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const urlToken = params.get("token");
  const [token] = useState(() => {
    if (urlToken) {
      savePresenterToken(id, urlToken);
      return urlToken;
    }
    return getPresenterToken(id);
  });

  const [phase, setPhase] = useState(token ? "connecting" : "no-access");
  const [error, setError] = useState("");
  const [state, setState] = useState(null);
  const [participantCount, setParticipantCount] = useState(0);
  const [copyLabel, setCopyLabel] = useState("Copy Link");

  const joinedRef = useRef(false);

  const join = useCallback(async () => {
    try {
      const res = await emitAck("presenter:join", { sessionId: id, token });
      setState(res.state);
      setParticipantCount(res.participantCount);
      setPhase("ready");
    } catch (err) {
      setError(err.message);
      setPhase("error");
    }
  }, [id, token]);

  useEffect(() => {
    if (!token) return;
    const socket = getSocket();
    join();

    const onConnect = () => join();
    const onFull = (fullState) => setState(fullState);
    const onUpdate = ({ questionId, aggregate }) => {
      setState((prev) =>
        prev
          ? { ...prev, questions: prev.questions.map((q) => (q.id === questionId ? { ...q, aggregate } : q)) }
          : prev
      );
    };
    const onParticipants = ({ count }) => setParticipantCount(count);

    socket.on("connect", onConnect);
    socket.on("session:full", onFull);
    socket.on("question:update", onUpdate);
    socket.on("participants:update", onParticipants);

    return () => {
      socket.off("connect", onConnect);
      socket.off("session:full", onFull);
      socket.off("question:update", onUpdate);
      socket.off("participants:update", onParticipants);
    };
  }, [token, join]);

  async function addQuestion(question) {
    await emitAck("presenter:addQuestion", { sessionId: id, token, question });
  }
  async function goLive(questionId) {
    await emitAck("presenter:setLive", { sessionId: id, token, questionId });
  }
  async function closeQuestion(questionId) {
    await emitAck("presenter:closeQuestion", { sessionId: id, token, questionId });
  }
  async function deleteQuestion(questionId) {
    await emitAck("presenter:deleteQuestion", { sessionId: id, token, questionId });
  }
  async function endSession() {
    if (!confirm("End this session? Attendees will be disconnected from live voting.")) return;
    await emitAck("presenter:endSession", { sessionId: id, token });
  }

  function copyJoinLink() {
    const url = `${window.location.origin}/join/${state.code}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopyLabel("Copied!");
      setTimeout(() => setCopyLabel("Copy Link"), 1500);
    });
  }

  function openStage() {
    window.open(`/presenter/${id}/stage?token=${encodeURIComponent(token)}`, "_blank", "noopener");
  }

  if (phase === "no-access") {
    return (
      <CenteredMessage>
        <h1 style={{ fontSize: 22 }}>No presenter access found</h1>
        <p style={{ opacity: 0.65, marginTop: 8 }}>
          Open this dashboard from the device/browser that created the session, or use the link it gave you.
        </p>
        <Link to="/new" className="btn btn--navy" style={{ marginTop: 20 }}>
          Create a new session
        </Link>
      </CenteredMessage>
    );
  }

  if (phase === "connecting") {
    return (
      <CenteredMessage>
        <div className="spinner" />
      </CenteredMessage>
    );
  }

  if (phase === "error") {
    return (
      <CenteredMessage>
        <p className="error-banner">{error}</p>
      </CenteredMessage>
    );
  }

  return (
    <div className="screen screen--cream">
      <div className="dash-header">
        <Wordmark tagline={state.title} />
        <div className="dash-actions" style={{ alignItems: "center" }}>
          <span style={{ fontSize: 13, opacity: 0.6 }}>{participantCount} joined</span>
          <button className="dash-code" onClick={copyJoinLink} title="Copy join link">
            {state.code}
          </button>
          <button className="btn btn--sm btn--ghost" onClick={copyJoinLink}>
            {copyLabel}
          </button>
          <button className="btn btn--sm btn--navy" onClick={openStage}>
            Open Stage &#8599;
          </button>
          {state.status === "active" && (
            <button className="btn btn--sm btn--danger" onClick={endSession}>
              End Session
            </button>
          )}
        </div>
      </div>

      <div className="dash-body">
        {state.status === "ended" && (
          <div className="error-banner" style={{ background: "rgba(198,161,91,0.15)", borderColor: "rgba(198,161,91,0.4)", color: "#8a6a2c" }}>
            This session has ended. Results below are final and exportable.
          </div>
        )}

        <div className="card" style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap" }}>
          <JoinQRCode code={state.code} size={110} />
          <div>
            <p style={{ fontWeight: 700, fontFamily: "var(--font-serif)", fontSize: 18 }}>Attendees join at</p>
            <p style={{ opacity: 0.65, marginTop: 4 }}>
              {window.location.origin}/join &mdash; code <strong>{state.code}</strong>
            </p>
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <a className="btn btn--sm btn--ghost" href={exportUrl(id, token, "csv")}>
                Export CSV
              </a>
              <a className="btn btn--sm btn--ghost" href={exportUrl(id, token, "json")}>
                Export JSON
              </a>
            </div>
          </div>
        </div>

        {state.status === "active" && <AddQuestionForm onAdd={addQuestion} />}

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {state.questions.length === 0 && <div className="empty-state">No questions yet &mdash; add one above.</div>}
          {state.questions.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              sessionActive={state.status === "active"}
              onGoLive={() => goLive(q.id)}
              onClose={() => closeQuestion(q.id)}
              onDelete={() => deleteQuestion(q.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function AddQuestionForm({ onAdd }) {
  const [type, setType] = useState("mc");
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [scaleMin, setScaleMin] = useState(1);
  const [scaleMax, setScaleMax] = useState(10);
  const [minLabel, setMinLabel] = useState("");
  const [maxLabel, setMaxLabel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function updateOption(i, value) {
    setOptions((prev) => prev.map((o, idx) => (idx === i ? value : o)));
  }
  function addOption() {
    setOptions((prev) => (prev.length < 8 ? [...prev, ""] : prev));
  }
  function removeOption(i) {
    setOptions((prev) => prev.filter((_, idx) => idx !== i));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!prompt.trim()) return setError("Enter a question prompt.");
    const question = { type, prompt: prompt.trim() };
    if (type === "mc") {
      const clean = options.map((o) => o.trim()).filter(Boolean);
      if (clean.length < 2) return setError("Add at least 2 options.");
      question.options = clean;
    }
    if (type === "rating") {
      question.scaleMin = Number(scaleMin);
      question.scaleMax = Number(scaleMax);
      question.minLabel = minLabel.trim();
      question.maxLabel = maxLabel.trim();
    }
    setSubmitting(true);
    try {
      await onAdd(question);
      setPrompt("");
      setOptions(["", ""]);
      setMinLabel("");
      setMaxLabel("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <p style={{ fontWeight: 700, fontFamily: "var(--font-serif)", fontSize: 18, marginBottom: 14 }}>Add a Question</p>
      <div className="type-tabs">
        {TYPES.map((t) => (
          <button
            type="button"
            key={t.key}
            className={`type-tab ${type === t.key ? "type-tab--active" : ""}`}
            onClick={() => setType(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="field">
        <label>Prompt</label>
        <input className="input" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Ask your question&hellip;" maxLength={240} />
      </div>

      {type === "mc" && (
        <div className="field">
          <label>Options</label>
          {options.map((opt, i) => (
            <div className="option-row" key={i}>
              <input
                className="input"
                value={opt}
                onChange={(e) => updateOption(i, e.target.value)}
                placeholder={`Option ${i + 1}`}
                maxLength={80}
              />
              {options.length > 2 && (
                <button type="button" className="icon-btn" onClick={() => removeOption(i)} aria-label="Remove option">
                  &#10005;
                </button>
              )}
            </div>
          ))}
          {options.length < 8 && (
            <button type="button" className="btn btn--sm btn--ghost" onClick={addOption} style={{ marginTop: 4 }}>
              + Add Option
            </button>
          )}
        </div>
      )}

      {type === "rating" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <div className="field">
            <label>Min value</label>
            <input type="number" className="input" value={scaleMin} onChange={(e) => setScaleMin(e.target.value)} min={0} max={8} />
          </div>
          <div className="field">
            <label>Max value</label>
            <input type="number" className="input" value={scaleMax} onChange={(e) => setScaleMax(e.target.value)} min={1} max={10} />
          </div>
          <div className="field">
            <label>Low-end label (optional)</label>
            <input className="input" value={minLabel} onChange={(e) => setMinLabel(e.target.value)} placeholder="e.g. Not confident" />
          </div>
          <div className="field">
            <label>High-end label (optional)</label>
            <input className="input" value={maxLabel} onChange={(e) => setMaxLabel(e.target.value)} placeholder="e.g. Very confident" />
          </div>
        </div>
      )}

      {type === "agree" && <p className="helptext">Attendees will drag a slider from Strongly Disagree to Strongly Agree.</p>}

      {error && (
        <p className="error-banner" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}

      <button type="submit" className="btn btn--forest" style={{ marginTop: 16 }} disabled={submitting}>
        {submitting ? "Adding&hellip;" : "Add to Queue"}
      </button>
    </form>
  );
}

function QuestionCard({ question, sessionActive, onGoLive, onClose, onDelete }) {
  const typeLabel = TYPES.find((t) => t.key === question.type)?.label || question.type;
  return (
    <div className="q-card">
      <div className="q-card__top">
        <div>
          <p className="q-card__prompt">{question.prompt}</p>
          <p className="q-card__type">{typeLabel}</p>
        </div>
        <StatusBadge status={question.status} />
      </div>

      {question.aggregate && question.aggregate.total > 0 && (
        <ResultChart question={question} aggregate={question.aggregate} />
      )}
      {question.aggregate && question.aggregate.total === 0 && question.status !== "queued" && (
        <p className="helptext">No responses yet.</p>
      )}

      {sessionActive && (
        <div className="q-card__controls">
          {question.status === "queued" && (
            <>
              <button className="btn btn--sm btn--primary" onClick={onGoLive}>
                Go Live
              </button>
              <button className="btn btn--sm btn--ghost" onClick={onDelete}>
                Remove
              </button>
            </>
          )}
          {question.status === "live" && (
            <button className="btn btn--sm btn--navy" onClick={onClose}>
              Close Question
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }) {
  if (status === "live") return <span className="badge badge--live">Live</span>;
  if (status === "closed") return <span className="badge badge--closed">Closed</span>;
  return <span className="badge badge--queued">Queued</span>;
}

function CenteredMessage({ children }) {
  return (
    <div className="screen screen--cream">
      <div className="container" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        {children}
      </div>
    </div>
  );
}
