import { isWordBlocked } from "./moderation.js";

const STOPWORDS = new Set([
  "a","an","the","and","or","but","if","then","so","to","of","in","on","at",
  "for","with","without","is","are","was","were","be","been","being","it",
  "its","this","that","these","those","i","you","he","she","we","they",
  "me","him","her","us","them","my","your","his","their","our","as","by",
  "from","not","no","yes","do","does","did","have","has","had","can","could",
  "will","would","should","just","very","really","also","about","into",
  "up","down","out","over","under","again","more","most","some","such",
  "than","too","s","t","re","ve","ll","d","m",
]);

/**
 * Aggregates raw open-text submissions into ranked word-cloud entries.
 * Recomputed from scratch on each throttle tick (cheap at session-sized
 * response counts) rather than maintained incrementally, keeping the
 * aggregation logic simple and easy to trust.
 */
export function buildWordCloud(texts, limit = 50) {
  const counts = new Map();
  for (const raw of texts) {
    const words = String(raw)
      .toLowerCase()
      .split(/[^a-z0-9']+/)
      .filter(Boolean);
    for (const word of words) {
      const trimmed = word.replace(/^'+|'+$/g, "");
      if (trimmed.length < 2) continue;
      if (STOPWORDS.has(trimmed)) continue;
      if (isWordBlocked(trimmed)) continue;
      counts.set(trimmed, (counts.get(trimmed) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([text, count]) => ({ text, count }))
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text))
    .slice(0, limit);
}
