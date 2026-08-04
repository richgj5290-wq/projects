import { nanoid } from "nanoid";
import { generateJoinCode, normalizeCode } from "./codeGen.js";
import { moderateText } from "./moderation.js";
import { buildWordCloud } from "./textAnalysis.js";

const sessions = new Map(); // sessionId -> Session
const codeIndex = new Map(); // joinCode -> sessionId

const MAX_QUESTIONS_PER_SESSION = 100;
const AGREE_LABELS = ["Strongly Disagree", "Disagree", "Neutral", "Agree", "Strongly Agree"];

export class ValidationError extends Error {}

function assert(condition, message) {
  if (!condition) throw new ValidationError(message);
}

export function createSession(title) {
  const id = nanoid(12);
  let code;
  do {
    code = generateJoinCode();
  } while (codeIndex.has(code));

  const session = {
    id,
    code,
    title: String(title || "Untitled Session").slice(0, 120),
    createdAt: Date.now(),
    status: "active",
    presenterToken: nanoid(32),
    questionOrder: [],
    questions: new Map(),
    currentQuestionId: null,
    participants: new Set(),
    dirty: false,
  };
  sessions.set(id, session);
  codeIndex.set(code, id);
  return session;
}

export function getSession(id) {
  return sessions.get(id);
}

export function getSessionByCode(code) {
  const id = codeIndex.get(normalizeCode(code));
  return id ? sessions.get(id) : undefined;
}

export function requirePresenter(session, token) {
  assert(session, "Session not found");
  assert(session.presenterToken === token, "Invalid presenter token");
}

export function endSession(session) {
  session.status = "ended";
  if (session.currentQuestionId) {
    const q = session.questions.get(session.currentQuestionId);
    if (q && q.status === "live") closeQuestionInternal(q);
  }
  session.currentQuestionId = null;
}

export function addParticipant(session, participantId) {
  session.participants.add(participantId);
}

function newOptionList(rawOptions) {
  const opts = (Array.isArray(rawOptions) ? rawOptions : [])
    .map((o) => String(o || "").trim())
    .filter(Boolean)
    .slice(0, 8);
  assert(opts.length >= 2, "Multiple choice needs at least 2 options");
  return opts.map((text) => ({ id: nanoid(6), text: text.slice(0, 80) }));
}

export function addQuestion(session, input) {
  assert(session.status === "active", "Session has ended");
  assert(session.questionOrder.length < MAX_QUESTIONS_PER_SESSION, "Too many questions");
  const type = input.type;
  assert(["mc", "text", "rating", "agree"].includes(type), "Unknown question type");
  const prompt = String(input.prompt || "").trim().slice(0, 240);
  assert(prompt.length > 0, "Question prompt is required");

  const question = {
    id: nanoid(10),
    sessionId: session.id,
    type,
    prompt,
    status: "queued",
    createdAt: Date.now(),
    liveAt: null,
    closedAt: null,
    responses: new Map(),
  };

  if (type === "mc") {
    question.options = newOptionList(input.options);
  } else if (type === "rating") {
    let min = Number.isFinite(input.scaleMin) ? Math.trunc(input.scaleMin) : 1;
    let max = Number.isFinite(input.scaleMax) ? Math.trunc(input.scaleMax) : 10;
    min = Math.max(0, Math.min(min, 8));
    max = Math.max(min + 1, Math.min(max, 10));
    question.scale = {
      min,
      max,
      minLabel: String(input.minLabel || "").slice(0, 40),
      maxLabel: String(input.maxLabel || "").slice(0, 40),
    };
  } else if (type === "agree") {
    question.scale = { min: 0, max: 100, labels: AGREE_LABELS };
  }

  session.questions.set(question.id, question);
  session.questionOrder.push(question.id);
  return question;
}

export function deleteQuestion(session, questionId) {
  const q = session.questions.get(questionId);
  assert(q, "Question not found");
  assert(q.status === "queued", "Only queued questions can be removed");
  session.questions.delete(questionId);
  session.questionOrder = session.questionOrder.filter((id) => id !== questionId);
}

function closeQuestionInternal(question) {
  question.status = "closed";
  question.closedAt = Date.now();
}

export function setQuestionLive(session, questionId) {
  const q = session.questions.get(questionId);
  assert(q, "Question not found");
  assert(q.status !== "closed", "Question already closed");

  if (session.currentQuestionId && session.currentQuestionId !== questionId) {
    const prev = session.questions.get(session.currentQuestionId);
    if (prev && prev.status === "live") closeQuestionInternal(prev);
  }

  q.status = "live";
  q.liveAt = q.liveAt || Date.now();
  session.currentQuestionId = questionId;
  session.dirty = true;
  return q;
}

export function closeQuestion(session, questionId) {
  const q = session.questions.get(questionId);
  assert(q, "Question not found");
  closeQuestionInternal(q);
  if (session.currentQuestionId === questionId) session.currentQuestionId = null;
  return q;
}

export function submitResponse(session, questionId, participantId, rawValue) {
  const q = session.questions.get(questionId);
  assert(q, "Question not found");
  assert(q.status === "live", "Question is not currently live");
  assert(participantId, "Missing participant id");

  let value;
  if (q.type === "mc") {
    const validIds = new Set(q.options.map((o) => o.id));
    assert(validIds.has(rawValue), "Invalid option");
    value = rawValue;
  } else if (q.type === "text") {
    const result = moderateText(rawValue);
    assert(result.allowed, "Response not allowed");
    value = result.text;
  } else if (q.type === "rating") {
    const num = Math.trunc(Number(rawValue));
    assert(Number.isFinite(num) && num >= q.scale.min && num <= q.scale.max, "Value out of range");
    value = num;
  } else if (q.type === "agree") {
    const num = Math.round(Number(rawValue));
    assert(Number.isFinite(num) && num >= 0 && num <= 100, "Value out of range");
    value = num;
  }

  q.responses.set(participantId, { value, submittedAt: Date.now() });
  session.dirty = true;
  addParticipant(session, participantId);
  return value;
}

export function publicQuestion(question) {
  const base = {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    status: question.status,
  };
  if (question.type === "mc") base.options = question.options;
  if (question.type === "rating" || question.type === "agree") base.scale = question.scale;
  return base;
}

export function computeAggregate(question) {
  if (question.type === "mc") {
    const counts = {};
    for (const opt of question.options) counts[opt.id] = 0;
    for (const r of question.responses.values()) {
      if (counts[r.value] === undefined) counts[r.value] = 0;
      counts[r.value]++;
    }
    return { type: "mc", total: question.responses.size, counts, options: question.options };
  }
  if (question.type === "text") {
    const texts = [...question.responses.values()].map((r) => r.value);
    return { type: "text", total: texts.length, words: buildWordCloud(texts) };
  }
  if (question.type === "rating") {
    const bins = {};
    for (let v = question.scale.min; v <= question.scale.max; v++) bins[v] = 0;
    let sum = 0;
    let n = 0;
    for (const r of question.responses.values()) {
      bins[r.value] = (bins[r.value] || 0) + 1;
      sum += r.value;
      n++;
    }
    return {
      type: "rating",
      total: n,
      bins,
      mean: n ? sum / n : 0,
      min: question.scale.min,
      max: question.scale.max,
      minLabel: question.scale.minLabel,
      maxLabel: question.scale.maxLabel,
    };
  }
  if (question.type === "agree") {
    const bucketCounts = [0, 0, 0, 0, 0];
    let sum = 0;
    let n = 0;
    for (const r of question.responses.values()) {
      const idx = Math.min(4, Math.floor(r.value / 20));
      bucketCounts[idx]++;
      sum += r.value;
      n++;
    }
    return {
      type: "agree",
      total: n,
      mean: n ? sum / n : 50,
      buckets: AGREE_LABELS.map((label, i) => ({ label, count: bucketCounts[i] })),
    };
  }
  return { type: question.type, total: question.responses.size };
}

export function participantAnswer(question, participantId) {
  const r = question.responses.get(participantId);
  return r ? r.value : null;
}

export function sessionState(session) {
  return {
    id: session.id,
    code: session.code,
    title: session.title,
    status: session.status,
    createdAt: session.createdAt,
    currentQuestionId: session.currentQuestionId,
    participantCount: session.participants.size,
    questions: session.questionOrder.map((qid) => {
      const q = session.questions.get(qid);
      return {
        ...publicQuestion(q),
        aggregate: q.status === "queued" ? null : computeAggregate(q),
      };
    }),
  };
}

export function sessionSummary(session) {
  return {
    id: session.id,
    code: session.code,
    title: session.title,
    status: session.status,
    createdAt: session.createdAt,
    questions: session.questionOrder.map((qid) => {
      const q = session.questions.get(qid);
      return {
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        status: q.status,
        options: q.options,
        scale: q.scale,
        aggregate: computeAggregate(q),
        rawResponses:
          q.type === "text"
            ? [...q.responses.values()].map((r) => ({ value: r.value, submittedAt: r.submittedAt }))
            : undefined,
      };
    }),
  };
}

export function listActiveSessions() {
  return [...sessions.values()].filter((s) => s.status === "active");
}
