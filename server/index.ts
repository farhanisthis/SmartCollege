import "dotenv/config";
import express, { type Request, Response, NextFunction } from "express";
import path from "node:path";
import fs from "node:fs";
import { registerRoutes } from "./routes";
import { uploadsDir } from "./services/fileUpload";

const app = express();
const production = process.env.NODE_ENV === "production";
const origins = (process.env.CORS_ORIGIN ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
if (!production) origins.push("http://localhost:5173", "http://127.0.0.1:5173");

app.use((req, res, next) => {
  const origin = req.headers.origin;
  res.vary("Origin");
  if (origin && !origins.includes(origin) && origin !== `${req.protocol}://${req.get("host")}`) {
    return res.status(403).json({ message: "Origin is not allowed" });
  }
  if (origin) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Access-Control-Allow-Credentials", "true");
    res.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Bypass-Tunnel-Reminder");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  if (req.path.startsWith("/api/")) {
    res.on("finish", () => {
      console.log(`${req.method} ${req.path} ${res.statusCode} in ${Date.now() - start}ms`);
    });
  }
  next();
});

async function start() {
  const server = await registerRoutes(app, origins);

  app.use("/uploads", (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ message: "Authentication required" });
    next();
  }, express.static(uploadsDir, {
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "sandbox");
      res.setHeader("Cache-Control", "private, no-store");
    },
  }));
  app.use(["/api", "/uploads"], (_req, res) => {
    res.status(404).json({ message: "Resource not found" });
  });

  const distPath = path.resolve("..", "client", "dist");
  const indexFile = path.join(distPath, "index.html");
  if (fs.existsSync(indexFile)) {
    app.use(express.static(distPath));
    app.get("*", (_req, res) => res.sendFile(indexFile));
  } else {
    app.get("/", (_req, res) => res.json({ status: "ok", message: "SmartCollege API Server is running" }));
  }

  app.use((error: { status?: number; statusCode?: number; message?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error);
    const status = error.status || error.statusCode || 500;
    if (status >= 500) console.error(error);
    res.status(status).json({ message: status >= 500 ? "Internal server error" : error.message });
  });

  const port = Number(process.env.PORT || 10000);
  server.listen(port, process.env.HOST || "0.0.0.0", () => console.log(`SmartCollege API listening on port ${port}`));
}

void start().catch((error) => {
  console.error("Failed to start SmartCollege:", error);
  process.exit(1);
});
