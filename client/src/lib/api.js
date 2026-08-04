async function request(path, options) {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export function createSession(title) {
  return request("/sessions", { method: "POST", body: JSON.stringify({ title }) });
}

export function fetchSummary(sessionId, token) {
  return request(`/sessions/${sessionId}/summary?token=${encodeURIComponent(token)}`);
}

export function exportUrl(sessionId, token, format) {
  return `/api/sessions/${sessionId}/export?token=${encodeURIComponent(token)}&format=${format}`;
}
