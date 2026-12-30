// Servidor opcional para una sola persona. GitHub Pages no ejecuta este archivo.
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import { readBackup, limit } from "./src/storage.ts";

export function openBoard(path) {
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS board (id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL, goals TEXT NOT NULL)",
  );
  db.exec("INSERT OR IGNORE INTO board VALUES(1,0,'null')");
  const get = db.prepare("SELECT version,goals FROM board WHERE id=1");
  const replace = db.prepare(
    "UPDATE board SET goals=?,version=version+1 WHERE id=1 AND version=?",
  );
  return {
    read() {
      const row = get.get();
      return { version: row.version, goals: JSON.parse(row.goals) };
    },
    save(raw) {
      const { version, goals } = readBackup(raw);
      return replace.run(JSON.stringify(goals), version).changes === 1
        ? version + 1
        : null;
    },
    close() {
      db.close();
    },
  };
}
export function makeHandler(board, port) {
  const hosts = new Set(["127.0.0.1:" + port, "localhost:" + port]);
  if (
    process.env.CODESPACE_NAME &&
    process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN
  ) {
    hosts.add(
      process.env.CODESPACE_NAME +
        "-" +
        port +
        "." +
        process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN,
    );
  }
  const files = new Map([
    ["/index.html", "text/html"],
    ["/styles.css", "text/css"],
    ["/app.js", "text/javascript"],
    ["/favicon.svg", "image/svg+xml"],
    ["/favicon.png", "image/png"],
    ["/apple-touch-icon.png", "image/png"],
    ["/icon-192.png", "image/png"],
    ["/icon-512.png", "image/png"],
    ["/manifest.webmanifest", "application/manifest+json"],
  ]);
  return async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    const reply = (code, body) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const host = req.headers.host;
    if (
      !hosts.has(host) ||
      (req.headers["sec-fetch-site"] === "cross-site" &&
        req.url.startsWith("/api/"))
    )
      return reply(403, null);
    try {
      const path = req.url.split("?")[0] || "/";
      if (path === "/api/board") {
        if (req.method === "GET") return reply(200, board.read());
        if (req.method !== "PUT") return reply(405, null);
        if (
          !req.headers["content-type"]?.startsWith("application/json") ||
          !req.headers.origin ||
          ![...hosts].some(
            (h) =>
              req.headers.origin === "https://" + h ||
              req.headers.origin === "http://" + h,
          )
        )
          return reply(403, null);
        const chunks = [];
        let bytes = 0;
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > limit) return reply(413, null);
          chunks.push(chunk);
        }
        const raw = Buffer.concat(chunks).toString("utf8");
        try {
          readBackup(raw);
        } catch {
          return reply(400, null);
        }
        const version = board.save(raw);
        return version ? reply(200, { version }) : reply(409, null);
      }
      const file = path === "/" ? "/index.html" : path;
      if (req.method !== "GET" || !files.has(file)) return reply(404, null);
      const resource = new URL("." + file, import.meta.url);
      if (files.get(file) === "image/png") {
        res.writeHead(200, { "Content-Type": "image/png" });
        return res.end(readFileSync(resource));
      }
      let body = readFileSync(resource, "utf8");
      if (file === "/index.html")
        body = body
          .replace('data-storage="local"', 'data-storage="server"')
          .replace("connect-src 'none'", "connect-src 'self'");
      res.writeHead(200, {
        "Content-Type": files.get(file) + "; charset=utf-8",
      });
      res.end(body);
    } catch {
      reply(500, null);
    }
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const port = 3210;
  const folder = join(homedir(), ".mis-metas");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const db = openBoard(join(folder, "board.sqlite"));
  createServer(makeHandler(db, port)).listen(port, "127.0.0.1", () =>
    console.log(
      "Mis metas en http://127.0.0.1:" + port + " · Mantén el puerto privado.",
    ),
  );
}
