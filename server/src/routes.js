import { Router } from "express";
import {
  createSession,
  getSession,
  requirePresenter,
  sessionSummary,
  ValidationError,
} from "./store.js";
import { buildSummaryCsv } from "./exporter.js";

export const router = Router();

router.post("/sessions", (req, res) => {
  const session = createSession(req.body?.title);
  res.status(201).json({
    session: {
      id: session.id,
      code: session.code,
      title: session.title,
      presenterToken: session.presenterToken,
      createdAt: session.createdAt,
    },
  });
});

router.get("/sessions/:id/export", (req, res) => {
  const session = getSession(req.params.id);
  try {
    requirePresenter(session, req.query.token);
  } catch {
    return res.status(403).json({ error: "Invalid or missing presenter token" });
  }
  const summary = sessionSummary(session);
  const format = req.query.format === "csv" ? "csv" : "json";
  const filenameBase = `${session.code}-results`;

  if (format === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.csv"`);
    return res.send(buildSummaryCsv(summary));
  }
  res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.json"`);
  res.json(summary);
});

router.get("/sessions/:id/summary", (req, res) => {
  const session = getSession(req.params.id);
  try {
    requirePresenter(session, req.query.token);
  } catch {
    return res.status(403).json({ error: "Invalid or missing presenter token" });
  }
  res.json(sessionSummary(session));
});

// eslint-disable-next-line no-unused-vars
router.use((err, req, res, next) => {
  if (err instanceof ValidationError) {
    return res.status(400).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});
