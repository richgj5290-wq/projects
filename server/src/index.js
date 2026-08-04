import express from "express";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { router as apiRouter } from "./routes.js";
import { attachSocket } from "./socket.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, "../../client/dist");

const app = express();
app.use(express.json({ limit: "32kb" }));

app.use("/api", apiRouter);
app.get("/healthz", (req, res) => res.json({ ok: true }));

app.use(express.static(CLIENT_DIST));
app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(CLIENT_DIST, "index.html"));
});

const server = http.createServer(app);
attachSocket(server);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`University School Response server listening on port ${PORT}`);
});
