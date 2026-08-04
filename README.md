# University School — Live Response

A real-time audience response app for live seminars: presenter view for the
projector, audience view for phones/laptops. No accounts, no app install.

## Stack

- **Server**: Node.js, Express, Socket.IO. In-memory session store (no
  database) with CSV/JSON export. Single process, single deployable app.
- **Client**: React + Vite, React Router, `socket.io-client`, `react-qr-code`.
  Built into static assets the server hosts directly — one process, one port.
- **Real-time model**: audience submissions are written to the in-memory store
  immediately, but broadcasts to the room are batched on a 250ms server-side
  tick rather than firing per-response. A burst of 250 simultaneous votes
  produces one aggregate update, not 250 re-renders — this is what keeps the
  charts smooth at the high end of the 5–250 participant range.

## Project layout

```
server/   Express + Socket.IO backend (ESM)
  src/store.js        in-memory session/question/response model
  src/socket.js        socket event handlers + throttled broadcast loop
  src/routes.js         REST: create session, export/summary
  src/moderation.js    profanity filter for open-text submissions
  src/textAnalysis.js  word-cloud frequency aggregation
  src/exporter.js       CSV export builder
client/   React + Vite frontend
  src/pages/            Home, AudienceJoin, AudienceSession,
                         PresenterNew, PresenterDashboard, PresenterStage
  src/components/charts/  BarChart, WordCloud, Histogram, AgreeGauge
  src/styles/theme.css   brand system (navy / forest / gold, serif + sans)
```

## Running locally

Requires Node 18+.

```bash
npm install          # installs both workspaces
npm run dev           # server on :3000, Vite dev server on :5173 (proxies /api and /socket.io)
```

Open `http://localhost:5173`. Everything (create a session, join it from
another tab/device on the same network, vote) works from there.

## Running in production

```bash
npm install
npm run build          # builds client/dist
npm start                # serves the built client + API from one process on $PORT (default 3000)
```

This needs a host that runs a **persistent Node process** (Render, Fly.io,
Railway, a plain VPS, etc.) — not a serverless/edge platform, since
Socket.IO needs a long-lived connection. `PORT` is the only environment
variable it reads.

## How a session works

1. A presenter creates a session at `/new` → gets a 5-character join code, a
   QR code, and a **presenter token** stored in the browser's `localStorage`
   (no login — whoever holds the token/URL controls the session, on that
   device/browser).
2. Attendees go to `/join`, type the code (or scan the QR, which deep-links
   to `/join/<code>` and pre-fills it), and land straight in the live view —
   no name, no signup.
3. The presenter queues questions (multiple choice, open text, rating scale,
   or an agree/disagree slider) and taps **Go Live** on one at a time.
4. Votes stream in over WebSockets; the presenter's **Dashboard** (control
   panel) and **Stage** (the clean, large-type view meant for the projector,
   opened via "Open Stage" in a second tab/window) both update live.
5. **End Session** closes voting. Results stay viewable/exportable
   (CSV or JSON, per-question breakdown, plus raw text responses) for as
   long as the server process stays up — there's no long-term database, by
   design (session-scoped storage, per the brief).

## Question types

| Type | Audience control | Presenter visualization |
|---|---|---|
| Multiple choice | Tap an option | Animated horizontal bar chart |
| Open text | Short text field | Live-reflowing word cloud (frequency-sized, profanity-filtered) |
| Rating scale | Numbered buttons (configurable range, e.g. 1–10) | Histogram with mean marker |
| Agree/Disagree ("hot take") | Drag a slider 0–100 | Gauge with mean marker + 5-bucket distribution |

## Content moderation

Open-text submissions are checked against a built-in profanity/slur
blocklist (with basic leetspeak normalization) **before** they're stored —
a rejected submission never reaches the word cloud or any other attendee.
This is a pragmatic keyword filter, not a perfect one; there's no presenter
review queue in this version.

## Branding

No logo file was supplied, so the app uses a text-based wordmark (a
monogram badge + "University School" in small caps) defined in
`client/src/components/Wordmark.jsx` — swap in a real `<img>` logo there
when one's available. Colors and type are defined as CSS variables in
`client/src/styles/theme.css` (deep navy, forest green, brass/gold accent;
Source Serif 4 for headings, Inter for UI text).

## Known trade-offs

- **Single process, in-memory store**: simplest possible persistence model
  per the brief ("session-scoped store is fine"), but a server restart
  clears live/unexported session data. Export before restarting if that
  matters.
- **Presenter control is per-browser**: the presenter token lives in
  `localStorage`, not behind an account. Opening the dashboard from a
  different browser/device than the one that created the session won't
  have access unless you carry the token in the URL yourself.
- **`npm audit`** flags a moderate esbuild advisory (dev-server only, not
  present in the production build) and a high React Router advisory that
  applies to RSC/server-action mode — this app is a plain client-rendered
  SPA and uses neither, so it isn't exploitable here.
