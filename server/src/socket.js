import { Server } from "socket.io";
import {
  getSession,
  getSessionByCode,
  requirePresenter,
  addParticipant,
  addQuestion,
  deleteQuestion,
  setQuestionLive,
  closeQuestion,
  endSession,
  submitResponse,
  publicQuestion,
  computeAggregate,
  participantAnswer,
  sessionState,
  listActiveSessions,
} from "./store.js";

const BROADCAST_INTERVAL_MS = 250;
const MIN_SUBMIT_GAP_MS = 150;

// sessionId -> Set of connected audience socket ids. Tracked here (not in
// store.js) because "currently on the call" is a live transport concern,
// not session/response data.
const connectedAudience = new Map();

function roomOf(sessionId) {
  return `s:${sessionId}`;
}
function mgmtRoomOf(sessionId) {
  return `s:${sessionId}:mgmt`;
}

function audienceCount(sessionId) {
  return connectedAudience.get(sessionId)?.size || 0;
}

export function attachSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: "*" },
  });

  function broadcastMgmt(session) {
    io.to(mgmtRoomOf(session.id)).emit("session:full", sessionState(session));
  }

  function broadcastLive(session) {
    const q = session.currentQuestionId ? session.questions.get(session.currentQuestionId) : null;
    io.to(roomOf(session.id)).emit("question:live", {
      liveQuestion: q && q.status === "live" ? publicQuestion(q) : null,
      status: session.status,
    });
  }

  function withPresenter(handler) {
    return (payload, ack) => {
      try {
        const session = getSession(payload?.sessionId);
        requirePresenter(session, payload?.token);
        const result = handler(session, payload) || {};
        ack?.({ ok: true, ...result });
      } catch (err) {
        ack?.({ ok: false, error: err.message || "Request failed" });
      }
    };
  }

  io.on("connection", (socket) => {
    socket.on("audience:join", ({ code, participantId } = {}, ack) => {
      try {
        const session = getSessionByCode(code);
        if (!session) return ack?.({ ok: false, error: "That code didn't match a session." });
        if (session.status !== "active") return ack?.({ ok: false, error: "This session has ended." });
        if (!participantId) return ack?.({ ok: false, error: "Missing participant id." });

        addParticipant(session, participantId);
        socket.join(roomOf(session.id));
        socket.data.sessionId = session.id;
        socket.data.participantId = participantId;
        socket.data.role = "audience";

        if (!connectedAudience.has(session.id)) connectedAudience.set(session.id, new Set());
        connectedAudience.get(session.id).add(socket.id);

        const liveQ =
          session.currentQuestionId && session.questions.get(session.currentQuestionId);

        ack?.({
          ok: true,
          session: { id: session.id, title: session.title, status: session.status },
          liveQuestion: liveQ && liveQ.status === "live" ? publicQuestion(liveQ) : null,
          myAnswer: liveQ ? participantAnswer(liveQ, participantId) : null,
          participantCount: audienceCount(session.id),
        });

        io.to(roomOf(session.id)).emit("participants:update", { count: audienceCount(session.id) });
      } catch (err) {
        ack?.({ ok: false, error: err.message || "Could not join session." });
      }
    });

    socket.on("presenter:join", ({ sessionId, token } = {}, ack) => {
      try {
        const session = getSession(sessionId);
        requirePresenter(session, token);
        socket.join(roomOf(session.id));
        socket.join(mgmtRoomOf(session.id));
        socket.data.sessionId = session.id;
        socket.data.role = "presenter";
        ack?.({ ok: true, state: sessionState(session), participantCount: audienceCount(session.id) });
      } catch (err) {
        ack?.({ ok: false, error: err.message || "Could not join as presenter." });
      }
    });

    socket.on("response:submit", ({ sessionId, questionId, participantId, value } = {}, ack) => {
      try {
        const now = Date.now();
        if (socket.data.lastSubmitAt && now - socket.data.lastSubmitAt < MIN_SUBMIT_GAP_MS) {
          return ack?.({ ok: false, error: "Please slow down a moment." });
        }
        socket.data.lastSubmitAt = now;

        const session = getSession(sessionId);
        if (!session) return ack?.({ ok: false, error: "Session not found." });
        const stored = submitResponse(session, questionId, participantId, value);
        ack?.({ ok: true, value: stored });
      } catch (err) {
        ack?.({ ok: false, error: err.message || "Could not submit response." });
      }
    });

    socket.on(
      "presenter:addQuestion",
      withPresenter((session, payload) => {
        const q = addQuestion(session, payload.question);
        broadcastMgmt(session);
        return { question: publicQuestion(q) };
      })
    );

    socket.on(
      "presenter:deleteQuestion",
      withPresenter((session, payload) => {
        deleteQuestion(session, payload.questionId);
        broadcastMgmt(session);
      })
    );

    socket.on(
      "presenter:setLive",
      withPresenter((session, payload) => {
        setQuestionLive(session, payload.questionId);
        broadcastMgmt(session);
        broadcastLive(session);
      })
    );

    socket.on(
      "presenter:closeQuestion",
      withPresenter((session, payload) => {
        closeQuestion(session, payload.questionId);
        broadcastMgmt(session);
        broadcastLive(session);
      })
    );

    socket.on(
      "presenter:endSession",
      withPresenter((session) => {
        endSession(session);
        broadcastMgmt(session);
        broadcastLive(session);
        io.to(roomOf(session.id)).emit("session:ended", {});
      })
    );

    socket.on("disconnect", () => {
      const sid = socket.data.sessionId;
      if (sid && socket.data.role === "audience") {
        connectedAudience.get(sid)?.delete(socket.id);
        io.to(roomOf(sid)).emit("participants:update", { count: audienceCount(sid) });
      }
    });
  });

  // Throttled aggregate broadcast: recomputed at a fixed cadence rather than
  // per-response so a 250-respondent burst produces one update tick, not
  // 250 re-renders on the presenter's screen.
  setInterval(() => {
    for (const session of listActiveSessions()) {
      if (!session.dirty || !session.currentQuestionId) continue;
      const q = session.questions.get(session.currentQuestionId);
      if (!q) continue;
      session.dirty = false;
      io.to(roomOf(session.id)).emit("question:update", {
        questionId: q.id,
        aggregate: computeAggregate(q),
      });
      io.to(mgmtRoomOf(session.id)).emit("question:update", {
        questionId: q.id,
        aggregate: computeAggregate(q),
      });
    }
  }, BROADCAST_INTERVAL_MS);

  return io;
}
