import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getSocket, emitAck } from "../lib/socket.js";
import { getParticipantId } from "../lib/identity.js";
import Wordmark from "../components/Wordmark.jsx";
import ResultChart from "../components/charts/ResultChart.jsx";
import "../styles/audience.css";

const RATING_MAX_BUTTONS = 11;

export default function AudienceSession() {
  const { code } = useParams();
  const navigate = useNavigate();
  const participantId = useRef(getParticipantId()).current;

  const [phase, setPhase] = useState("connecting"); // connecting | error | waiting | live | ended
  const [error, setError] = useState("");
  const [session, setSession] = useState(null);
  const [liveQuestion, setLiveQuestion] = useState(null);
  const [aggregate, setAggregate] = useState(null);
  const [myAnswer, setMyAnswer] = useState(null);
  const [participantCount, setParticipantCount] = useState(0);
  const [textDraft, setTextDraft] = useState("");
  const [sliderDraft, setSliderDraft] = useState(50);
  const [savedFlash, setSavedFlash] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const flashTimer = useRef(null);

  const join = useCallback(async () => {
    try {
      const res = await emitAck("audience:join", { code, participantId });
      setSession(res.session);
      setLiveQuestion(res.liveQuestion);
      setMyAnswer(res.myAnswer);
      setParticipantCount(res.participantCount);
      if (res.liveQuestion?.type === "text" && typeof res.myAnswer === "string") setTextDraft(res.myAnswer);
      if (res.liveQuestion?.type === "agree" && typeof res.myAnswer === "number") setSliderDraft(res.myAnswer);
      setPhase(res.liveQuestion ? "live" : "waiting");
    } catch (err) {
      setError(err.message);
      setPhase("error");
    }
  }, [code, participantId]);

  useEffect(() => {
    const socket = getSocket();
    join();

    const onConnect = () => join();
    const onLive = ({ liveQuestion: lq, status }) => {
      if (status === "ended") {
        setPhase("ended");
        return;
      }
      setLiveQuestion(lq);
      setAggregate(null);
      setMyAnswer(null);
      setSubmitError("");
      setTextDraft("");
      setSliderDraft(50);
      setPhase(lq ? "live" : "waiting");
    };
    const onUpdate = ({ questionId, aggregate: agg }) => {
      setLiveQuestion((cur) => {
        if (cur && cur.id === questionId) setAggregate(agg);
        return cur;
      });
    };
    const onParticipants = ({ count }) => setParticipantCount(count);
    const onEnded = () => setPhase("ended");

    socket.on("connect", onConnect);
    socket.on("question:live", onLive);
    socket.on("question:update", onUpdate);
    socket.on("participants:update", onParticipants);
    socket.on("session:ended", onEnded);

    return () => {
      socket.off("connect", onConnect);
      socket.off("question:live", onLive);
      socket.off("question:update", onUpdate);
      socket.off("participants:update", onParticipants);
      socket.off("session:ended", onEnded);
    };
  }, [join]);

  function flashSaved() {
    setSavedFlash(true);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setSavedFlash(false), 1600);
  }

  async function submit(value) {
    setSubmitError("");
    try {
      await emitAck("response:submit", {
        sessionId: session.id,
        questionId: liveQuestion.id,
        participantId,
        value,
      });
      setMyAnswer(value);
      flashSaved();
    } catch (err) {
      setSubmitError(err.message);
    }
  }

  if (phase === "connecting") {
    return (
      <CenteredScreen>
        <div className="spinner" />
      </CenteredScreen>
    );
  }

  if (phase === "error") {
    return (
      <CenteredScreen>
        <Wordmark />
        <p className="error-banner" style={{ marginTop: 20 }}>
          {error}
        </p>
        <button className="btn btn--ghost" style={{ marginTop: 20 }} onClick={() => navigate("/join")}>
          Try another code
        </button>
      </CenteredScreen>
    );
  }

  if (phase === "ended") {
    return (
      <CenteredScreen>
        <Wordmark />
        <h1 style={{ fontSize: 26, marginTop: 22 }}>Session Ended</h1>
        <p style={{ opacity: 0.65, marginTop: 8 }}>Thanks for participating.</p>
      </CenteredScreen>
    );
  }

  return (
    <div className="screen screen--navy">
      <div className="container" style={{ paddingTop: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Wordmark tagline={session?.title} />
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, opacity: 0.6 }}>
            <span className="pulse-dot" /> {participantCount}
          </div>
        </div>
      </div>

      <div className="container" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 22 }}>
        {phase === "waiting" && (
          <div style={{ textAlign: "center" }}>
            <div className="spinner" style={{ margin: "0 auto 20px" }} />
            <h2 style={{ fontSize: 22 }}>Waiting for the next question&hellip;</h2>
            <p style={{ opacity: 0.6, marginTop: 8, fontSize: 14 }}>Keep this page open.</p>
          </div>
        )}

        {phase === "live" && liveQuestion && (
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 20 }}>
              <h2 style={{ fontSize: 21, lineHeight: 1.3 }}>{liveQuestion.prompt}</h2>
              <span className={`saved-badge ${savedFlash ? "saved-badge--show" : ""}`}>&#10003; Saved</span>
            </div>

            {liveQuestion.type === "mc" && (
              <div className="mc-options">
                {liveQuestion.options.map((opt) => (
                  <button
                    key={opt.id}
                    className={`mc-option ${myAnswer === opt.id ? "mc-option--selected" : ""}`}
                    onClick={() => submit(opt.id)}
                  >
                    {opt.text}
                  </button>
                ))}
              </div>
            )}

            {liveQuestion.type === "text" && (
              <div>
                <textarea
                  className="input"
                  rows={3}
                  maxLength={140}
                  placeholder="Type your answer&hellip;"
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
                  <span className="helptext">{textDraft.length}/140</span>
                  <button className="btn btn--primary" disabled={!textDraft.trim()} onClick={() => submit(textDraft.trim())}>
                    Submit
                  </button>
                </div>
              </div>
            )}

            {liveQuestion.type === "rating" && (
              <RatingPicker question={liveQuestion} myAnswer={myAnswer} onSubmit={submit} />
            )}

            {liveQuestion.type === "agree" && (
              <div>
                <div className="slider-value">{sliderDraft}</div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  className="slider-input"
                  value={sliderDraft}
                  onChange={(e) => setSliderDraft(Number(e.target.value))}
                  onMouseUp={() => submit(sliderDraft)}
                  onTouchEnd={() => submit(sliderDraft)}
                />
                <div className="scale-endlabels">
                  <span>Strongly Disagree</span>
                  <span>Strongly Agree</span>
                </div>
              </div>
            )}

            {submitError && (
              <p className="error-banner" style={{ marginTop: 14 }}>
                {submitError}
              </p>
            )}

            {myAnswer !== null && aggregate && (
              <div style={{ marginTop: 26, paddingTop: 22, borderTop: "1px solid rgba(250,247,239,0.12)" }}>
                <p className="helptext" style={{ marginBottom: 10 }}>Live results</p>
                <ResultChart question={liveQuestion} aggregate={aggregate} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function RatingPicker({ question, myAnswer, onSubmit }) {
  const { min, max, minLabel, maxLabel } = question.scale;
  const values = [];
  for (let v = min; v <= max; v++) values.push(v);
  return (
    <div>
      <div className="scale-options">
        {values.slice(0, RATING_MAX_BUTTONS).map((v) => (
          <button
            key={v}
            className={`scale-option ${myAnswer === v ? "scale-option--selected" : ""}`}
            onClick={() => onSubmit(v)}
          >
            {v}
          </button>
        ))}
      </div>
      {(minLabel || maxLabel) && (
        <div className="scale-endlabels">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
    </div>
  );
}

function CenteredScreen({ children }) {
  return (
    <div className="screen screen--navy">
      <div className="container" style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
        {children}
      </div>
    </div>
  );
}
