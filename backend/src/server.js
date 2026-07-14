import "dotenv/config";
import http from "http";
import app from "./app.js";
import { envVars } from "./app/config/env.js";
import { connectRedis } from "./app/config/redis.config.js";
import prisma from "./app/prisma/client.js";
import { initSocket } from "./app/socket.js";
import { runSeed } from "../prisma/seed.js";

// ─────────────────────────────────────────────────────────────────────────────
// Unhandled Error Safety Nets
// ─────────────────────────────────────────────────────────────────────────────
// FIX: Added global handlers for uncaught exceptions and unhandled rejections.
// Without these, a single unhandled error can silently crash the process in
// production, causing downtime without a meaningful error message.
// ─────────────────────────────────────────────────────────────────────────────

process.on("uncaughtException", (err) => {
  console.error("💥 UNCAUGHT EXCEPTION — shutting down gracefully:", err);
  gracefulShutdown(1);
});

process.on("unhandledRejection", (reason) => {
  console.error("💥 UNHANDLED PROMISE REJECTION:", reason);
  gracefulShutdown(1);
});

// ─────────────────────────────────────────────────────────────────────────────
// Graceful Shutdown
// ─────────────────────────────────────────────────────────────────────────────
let server;

const gracefulShutdown = async (exitCode = 0) => {
  console.log("\n🛑 Initiating graceful shutdown...");

  // Stop accepting new connections
  if (server) {
    server.close(async () => {
      console.log("✅ HTTP server closed");

      try {
        await prisma.$disconnect();
        console.log("✅ Prisma disconnected");
      } catch (err) {
        console.error("❌ Error disconnecting Prisma:", err.message);
      }

      process.exit(exitCode);
    });

    // Force shutdown after 10 seconds if graceful shutdown takes too long
    setTimeout(() => {
      console.error("⚠️  Forced shutdown after timeout");
      process.exit(exitCode);
    }, 10_000).unref();
  } else {
    process.exit(exitCode);
  }
};

// Handle SIGTERM (Docker stop, Kubernetes pod termination)
process.on("SIGTERM", () => {
  console.log("📥 SIGTERM received");
  gracefulShutdown(0);
});

// Handle SIGINT (Ctrl+C in development)
process.on("SIGINT", () => {
  console.log("📥 SIGINT received");
  gracefulShutdown(0);
});

// ─────────────────────────────────────────────────────────────────────────────
// Server Startup
// ─────────────────────────────────────────────────────────────────────────────
const PORT = envVars.PORT || 8001;

const startServer = async () => {
  try {
    console.log(`\n🚀 Starting AminPass Loyalty Management System...`);
    console.log(`   Environment: ${envVars.NODE_ENV}`);
    console.log(`   Port:        ${PORT}`);

    // 1. Connect Redis
    try {
      await connectRedis();
    } catch (redisError) {
      console.error("⚠️  Redis connection failed — caching will be unavailable:", redisError.message);
      // Do not exit — app can function without Redis (with degraded caching)
    }

    // 2. Create HTTP server
    server = http.createServer(app);

    // 3. Initialize Socket.io
    initSocket(server);
    console.log("🔌 Socket.io initialized");

    // 4. Run database seed (idempotent — safe to run on every startup)
    // NOTE: In production, prefer running seed separately via `docker exec`
    // to avoid blocking server startup on every restart.
    if (envVars.NODE_ENV !== "production") {
      try {
        await runSeed();
      } catch (seedError) {
        console.error("⚠️  Seed encountered an error (non-fatal):", seedError.message);
      }
    }

    // 5. Start listening
    server.listen(PORT, "0.0.0.0", () => {
      console.log(`\n✅ Server running on http://0.0.0.0:${PORT}`);
      console.log(`✅ Health check: http://0.0.0.0:${PORT}/`);
    });

    server.on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        console.error(`❌ Port ${PORT} is already in use`);
      } else {
        console.error("❌ Server error:", err);
      }
      gracefulShutdown(1);
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
