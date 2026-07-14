import { Server } from "socket.io";
import { envVars } from "./config/env.js";

let io = null;

// ─────────────────────────────────────────────────────────────────────────────
// Build the allowed origins list (same as Express CORS)
// ─────────────────────────────────────────────────────────────────────────────
const ALLOWED_SOCKET_ORIGINS = [
  envVars.FRONT_END_URL,
  "https://aminpass.com",
  "https://api.aminpass.com",
  "https://dashboard.aminpass.com",
  ...(envVars.NODE_ENV === "development"
    ? ["http://localhost:3000", "http://localhost:5173"]
    : []),
].filter(Boolean);

/**
 * Initialize socket.io
 * Should be called ONLY ONCE from server.js after the HTTP server is created.
 */
export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      // FIX: was `(origin, cb) => cb(null, true)` — allowed ALL origins
      // Now uses the same allowlist as the Express CORS config
      origin: (origin, callback) => {
        // Allow no-origin requests (mobile apps, server-to-server)
        if (!origin) return callback(null, true);

        if (
          ALLOWED_SOCKET_ORIGINS.includes(origin) ||
          (envVars.NODE_ENV === "development" && origin.startsWith("http://localhost"))
        ) {
          return callback(null, true);
        }

        callback(new Error(`Socket.io CORS: Origin '${origin}' not allowed`));
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
    // Ping settings for connection health
    pingTimeout: 60_000,
    pingInterval: 25_000,
    // Transports — prefer websocket, fall back to polling
    transports: ["websocket", "polling"],
  });

  io.on("connection", (socket) => {
    console.log(`🔌 Socket connected: ${socket.id} | Origin: ${socket.handshake.headers.origin || "no-origin"}`);

    /**
     * Join business room
     * Used for staff/business owner real-time notifications
     */
    socket.on("join:business", (businessId) => {
      if (!businessId || typeof businessId !== "string") return;
      socket.join(`business:${businessId}`);
      console.log(`🏢 Socket ${socket.id} joined business:${businessId}`);
    });

    /**
     * Join customer room — for customer-specific notifications
     */
    socket.on("join:customer", (customerId) => {
      if (!customerId || typeof customerId !== "string") return;
      socket.join(`customer:${customerId}`);
      console.log(`👤 Socket ${socket.id} joined customer:${customerId}`);
    });

    socket.on("disconnect", (reason) => {
      console.log(`❌ Socket disconnected: ${socket.id} | Reason: ${reason}`);
    });

    socket.on("error", (err) => {
      console.error(`🔴 Socket error [${socket.id}]:`, err.message);
    });
  });

  return io;
};

/**
 * Get the socket.io instance from anywhere in the app.
 * Throws if socket has not been initialized yet.
 */
export const getIO = () => {
  if (!io) {
    throw new Error("Socket.io not initialized. Call initSocket(server) first.");
  }
  return io;
};
