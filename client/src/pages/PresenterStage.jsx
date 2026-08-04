import { useEffect, useState, useCallback } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { getSocket, emitAck } from "../lib/socket.js";
import { getPresenterToken, savePresenterToken } from "../lib/identity.js";
import Wordmark from "../components/Wordmark.jsx";
import JoinQRCode from "../components/JoinQRCode.jsx";
import ResultChart from "../components/charts/ResultChart.jsx";

export default function PresenterStage() {
  const { id } = useParams();
  const [params] = useSearchParams();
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
  const [session, setSession] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [aggregate, setAggregate] = useState(null);
  const [participantCount, setParticipantCount] = useState(0);

  const applyFullState = useCallback((state) => {
    setSession(state);
    const cur = state.questions.find((q) => q.id === state.currentQuestionId);
    setCurrentQuestion(cur && cur.status === "live" ? cur : null);
    setAggregate(cur?.aggregate || null);
  }, []);

  const join = useCallback(async () => {
    try {
      const res = await emitAck("presenter:join", { sessionId: id, token });
      applyFullState(res.state);
      setParticipantCount(res.participantCount);
      setPhase("ready");
    } catch (err) {
      setError(err.message);
      setPhase("error");
    }
  }, [id, token, applyFullState]);

  useEffect(() => {
    if (!token) return;
    const socket = getSocket();
    join();

    const onConnect = () => join();
    const onFull = (state) => applyFullState(state);
    const onUpdate = ({ questionId, aggregate: agg }) => {
      setCurrentQuestion((cur) => {
        if (cur && cur.id === questionId) setAggregate(agg);
        return cur;
      });
    };
    const onLive = ({ liveQuestion, status }) => {
      if (status === "ended") {
        setPhase("ended");
        return;
      }
      setCurrentQuestion(liveQuestion);
      setAggregate(null);
    };
    const onParticipants = ({ count }) => setParticipantCount(count);

    socket.on("connect", onConnect);
    socket.on("session:full", onFull);
    socket.on("question:update", onUpdate);
    socket.on("question:live", onLive);
    socket.on("participants:update", onParticipants);

    return () => {
      socket.off("connect", onConnect);
      socket.off("session:full", onFull);
      socket.off("question:update", onUpdate);
      socket.off("question:live", onLive);
      socket.off("participants:update", onParticipants);
    };
  }, [token, join, applyFullState]);

  async function closeQuestion() {
    if (!currentQuestion) return;
    await emitAck("presenter:closeQuestion", { sessionId: id, token, questionId: currentQuestion.id });
  }

  if (phase === "no-access" || phase === "error") {
    return (
      <FullBleed>
        <p className="error-banner">{error || "No presenter access found for this session."}</p>
      </FullBleed>
    );
  }

  if (phase === "connecting") {
    return (
      <FullBleed>
        <div className="spinner" />
      </FullBleed>
    );
  }

  if (phase === "ended") {
    return (
      <FullBleed>
        <Wordmark size="lg" />
        <h1 style={{ fontSize: 44, marginTop: 30 }}>Session Ended</h1>
      </FullBleed>
    );
  }

  return (
    <div className="screen screen--navy" style={{ padding: "48px 60px", position: "relative" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <Wordmark size="lg" tagline={session?.title} />
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 15, opacity: 0.55, letterSpacing: "0.05em", textTransform: "uppercase" }}>
            {participantCount} joined
          </div>
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", gap: 30 }}>
        {!currentQuestion && (
          <>
            <h1 style={{ fontSize: 46, maxWidth: 900 }}>Join at</h1>
            <div style={{ display: "flex", alignItems: "center", gap: 40, flexWrap: "wrap", justifyContent: "center" }}>
              <JoinQRCode code={session?.code} size={220} />
              <div style={{ textAlign: "left" }}>
                <p style={{ fontSize: 22, opacity: 0.65 }}>{window.location.host}/join</p>
                <p style={{ fontFamily: "var(--font-serif)", fontSize: 72, fontWeight: 700, letterSpacing: "0.08em", color: "var(--gold-400)" }}>
                  {session?.code}
                </p>
              </div>
            </div>
          </>
        )}

        {currentQuestion && (
          <div style={{ width: "100%", maxWidth: 1000 }}>
            <h1 style={{ fontSize: 42, marginBottom: 40, lineHeight: 1.25 }}>{currentQuestion.prompt}</h1>
            <ResultChart question={currentQuestion} aggregate={aggregate} stage />
          </div>
        )}
      </div>

      {currentQuestion && (
        <button
          className="btn btn--ghost btn--sm"
          style={{ position: "absolute", bottom: 30, right: 40, opacity: 0.6 }}
          onClick={closeQuestion}
        >
          Close Question
        </button>
      )}
    </div>
  );
}

function FullBleed({ children }) {
  return (
    <div className="screen screen--navy" style={{ alignItems: "center", justifyContent: "center", textAlign: "center" }}>
      {children}
    </div>
  );
}
