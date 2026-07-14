import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import passport from "passport";
import helmet from "helmet";
import compression from "compression";
import rateLimit from "express-rate-limit";
import { envVars } from "./app/config/env.js";
import prisma from "../src/app/prisma/client.js";
import paymentRoutes from "./app/modules/payment/payment.route.js";
import { notFound } from "./app/middleware/notFound.js";
import { globalErrorHandler } from "./app/middleware/globalErrorHandeler.js";
import { router } from "./app/router/index.js";
import "./app/config/passport.config.js";

const app = express();

// ─────────────────────────────────────────────────────────────────────────────
// Stripe Webhook — RAW BODY must come FIRST before any body parsers
// ─────────────────────────────────────────────────────────────────────────────
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  paymentRoutes,
);

// ─────────────────────────────────────────────────────────────────────────────
// Security Middlewares
// ─────────────────────────────────────────────────────────────────────────────

// 1. Helmet — sets various HTTP security headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }, // Allow uploads to be loaded cross-origin
    contentSecurityPolicy: false, // Disable CSP — configure separately if needed
  })
);

// 2. Compression — gzip/deflate responses
app.use(compression());

// 3. CORS — strict allowlist
const ALLOWED_ORIGINS = [
  envVars.FRONT_END_URL,
  "https://aminpass.com",
  "https://api.aminpass.com",
  "https://dashboard.aminpass.com",
  ...(envVars.NODE_ENV === "development"
    ? ["http://localhost:3000", "http://localhost:5173", "http://localhost:8001"]
    : []),
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);

      if (
        ALLOWED_ORIGINS.includes(origin) ||
        (envVars.NODE_ENV === "development" && origin.startsWith("http://localhost"))
      ) {
        return callback(null, true);
      }

      callback(new Error(`CORS policy: Origin '${origin}' not allowed`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "Accept",
      "accesstoken",      // Custom token header used by Flutter app
    ],
  })
);

// 4. Global API rate limiter (safety net — Nginx handles per-route limiting)
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500,                  // 500 requests per window per IP
  standardHeaders: true,     // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false,
  message: {
    success: false,
    status: 429,
    message: "Too many requests from this IP, please try again later.",
  },
  skip: (req) => {
    // Skip rate limiting for health check
    return req.path === "/" || req.path === "/health";
  },
});
app.use("/api", globalLimiter);

// Stricter limiter for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,                   // 20 auth attempts per 15 min
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    status: 429,
    message: "Too many authentication attempts. Please try again in 15 minutes.",
  },
});
app.use("/api/auth", authLimiter);
app.use("/api/customer/auth", authLimiter);
app.use("/api/staff/auth", authLimiter);

// ─────────────────────────────────────────────────────────────────────────────
// Body Parsers & Cookie
// ─────────────────────────────────────────────────────────────────────────────
app.use(cookieParser());
app.use(express.json({ strict: true, limit: "10mb" }));
app.use(express.urlencoded({ extended: false, limit: "10mb" }));

// JSON parse error handler — must be immediately after body parser
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      status: 400,
      message: "Invalid JSON payload",
      detail: err.message,
    });
  }
  next(err);
});

// ─────────────────────────────────────────────────────────────────────────────
// Passport
// ─────────────────────────────────────────────────────────────────────────────
app.use(passport.initialize());

// ─────────────────────────────────────────────────────────────────────────────
// Inject Prisma into request (available as req.prisma in all controllers)
// ─────────────────────────────────────────────────────────────────────────────
app.use((req, _res, next) => {
  req.prisma = prisma;
  next();
});

// ─────────────────────────────────────────────────────────────────────────────
// API Routes
// ─────────────────────────────────────────────────────────────────────────────
app.use("/api", router);

// ─────────────────────────────────────────────────────────────────────────────
// Static Files — User Uploads
// ─────────────────────────────────────────────────────────────────────────────
app.use("/uploads", express.static("uploads", {
  maxAge: "1d",                  // Browser cache for 1 day
  etag: true,
  lastModified: true,
}));

// ─────────────────────────────────────────────────────────────────────────────
// Health Check
// ─────────────────────────────────────────────────────────────────────────────
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "AminPass Loyalty Management System API is running 🚀",
    version: process.env.npm_package_version || "1.0.0",
    environment: envVars.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Error Handlers (must be last)
// ─────────────────────────────────────────────────────────────────────────────
app.use(notFound);
app.use(globalErrorHandler);

export default app;
