import admin from "firebase-admin";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─────────────────────────────────────────────────────────────────────────────
// Firebase Admin SDK
// ─────────────────────────────────────────────────────────────────────────────
// FIX: Original code crashed at startup if FIREBASE_KEY_FILE was missing/invalid.
// Now we gracefully log a warning and skip initialization instead of crashing.
// Firebase features (push notifications) will be unavailable but the server
// will still start successfully, allowing other features to function.
// ─────────────────────────────────────────────────────────────────────────────

const initFirebase = () => {
  // Skip if already initialized
  if (admin.apps.length > 0) {
    return admin;
  }

  const keyFilePath = process.env.FIREBASE_KEY_FILE
    ? path.resolve(__dirname, process.env.FIREBASE_KEY_FILE)
    : null;

  if (!keyFilePath) {
    console.warn("⚠️  [Firebase] FIREBASE_KEY_FILE env variable not set. Push notifications will be disabled.");
    return null;
  }

  if (!fs.existsSync(keyFilePath)) {
    console.warn(`⚠️  [Firebase] Service account file not found at: ${keyFilePath}. Push notifications will be disabled.`);
    return null;
  }

  try {
    const serviceAccount = JSON.parse(fs.readFileSync(keyFilePath, "utf-8"));

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });

    console.log("🔥 Firebase Admin SDK initialized successfully");
    return admin;
  } catch (error) {
    console.error("❌ [Firebase] Failed to initialize:", error.message);
    return null;
  }
};

// Lazy-initialized Firebase admin instance
let _firebaseAdmin = null;

/**
 * Get the Firebase admin instance.
 * Returns null if Firebase is not configured/available.
 */
export const getFirebaseAdmin = () => {
  if (_firebaseAdmin === null) {
    _firebaseAdmin = initFirebase();
  }
  return _firebaseAdmin;
};

export default admin;
