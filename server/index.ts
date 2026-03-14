import express, { type Request, Response, NextFunction } from "express";
import cors from "cors";
import { randomUUID } from "crypto";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";

const app = express();

const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? "http://localhost:5173,http://localhost:5000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const mobileAllowedOrigins = (process.env.ALLOWED_MOBILE_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const corsAllowList = [...new Set([...allowedOrigins, ...mobileAllowedOrigins])];
const isProduction = process.env.NODE_ENV === "production";

function isDevelopmentMobileOrigin(origin: string): boolean {
  // In local Expo Go / LAN testing, origin is often http://<local-ip>:<port>.
  // Keep production strict by only allowing this in non-production.
  return /^(https?:\/\/)(localhost|127\.0\.0\.1|(\d{1,3}\.){3}\d{1,3})(:\d+)?$/i.test(origin);
}

function isDevelopmentCloudflareTunnelOrigin(origin: string): boolean {
  // Cloudflare quick tunnels use random subdomains under trycloudflare.com.
  // Allow only in non-production so temporary demo links work without manual allowlist edits.
  return /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i.test(origin);
}

app.use(
  cors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // Native app requests can legitimately omit the Origin header.
      if (!origin) {
        callback(null, true);
        return;
      }
      if (corsAllowList.includes(origin)) {
        callback(null, true);
        return;
      }
      if (!isProduction && isDevelopmentMobileOrigin(origin)) {
        callback(null, true);
        return;
      }
      if (!isProduction && isDevelopmentCloudflareTunnelOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowedHeaders: ["Origin", "X-Requested-With", "Content-Type", "Accept", "Authorization"],
  }),
);

// Increase request size limits to handle large image uploads
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: false, limit: '100mb' }));

app.get("/api/health", (_req, res) => {
  res.status(200).json({ ok: true, service: "birdie-social-api" });
});

// Add request logging to debug size issues
// Enhanced logging middleware with request size debugging
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  const requestIdHeader = req.headers["x-request-id"];
  const requestId =
    typeof requestIdHeader === "string" && requestIdHeader.trim()
      ? requestIdHeader.trim()
      : randomUUID();
  let capturedJsonResponse: Record<string, any> | undefined = undefined;
  res.setHeader("x-request-id", requestId);

  // Log request size for debugging
  if (req.headers['content-length']) {
    const contentLength = parseInt(req.headers['content-length']);
    if (contentLength > 1024 * 1024) { // Log if over 1MB
      log(`Large request: ${req.method} ${path} - ${Math.round(contentLength / (1024 * 1024))}MB`);
    }
  }

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      const event: Record<string, unknown> = {
        requestId,
        method: req.method,
        path,
        statusCode: res.statusCode,
        durationMs: duration,
      };
      if (capturedJsonResponse && !path.includes("/api/user") && !path.includes("/api/auth")) {
        event.response = capturedJsonResponse;
      }
      log(JSON.stringify(event));
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    log(`error ${status}: ${message}`);
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on port 5000
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = Number(process.env.API_PORT ?? 5000);
  // Bind to 0.0.0.0 to allow connections from mobile devices on the same network
  const host = '0.0.0.0';
  server.listen(port, host, () => {
    log(`serving on ${host}:${port}`);
  });
})();
