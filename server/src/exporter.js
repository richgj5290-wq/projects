function csvEscape(value) {
  const s = String(value ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function questionResultLines(q) {
  const lines = [];
  if (q.type === "mc") {
    for (const opt of q.options) {
      lines.push([opt.text, q.aggregate.counts[opt.id] || 0]);
    }
  } else if (q.type === "rating") {
    for (let v = q.scale.min; v <= q.scale.max; v++) {
      lines.push([`Rating ${v}`, q.aggregate.bins[v] || 0]);
    }
    lines.push(["Mean", q.aggregate.mean.toFixed(2)]);
  } else if (q.type === "agree") {
    for (const b of q.aggregate.buckets) lines.push([b.label, b.count]);
    lines.push(["Mean (0-100)", q.aggregate.mean.toFixed(1)]);
  } else if (q.type === "text") {
    for (const w of q.aggregate.words) lines.push([w.text, w.count]);
  }
  return lines;
}

export function buildSummaryCsv(summary) {
  const rows = [["Session", summary.title], ["Code", summary.code], ["Exported", new Date().toISOString()], []];
  summary.questions.forEach((q, i) => {
    rows.push([`Q${i + 1}. ${q.prompt}`, `(${q.type}, ${q.aggregate.total} responses)`]);
    rows.push(["Answer / Word", "Count"]);
    for (const line of questionResultLines(q)) rows.push(line);
    if (q.type === "text" && q.rawResponses?.length) {
      rows.push([]);
      rows.push(["Raw responses"]);
      for (const r of q.rawResponses) rows.push([r.value]);
    }
    rows.push([]);
  });
  return rows.map((row) => row.map(csvEscape).join(",")).join("\n");
}
