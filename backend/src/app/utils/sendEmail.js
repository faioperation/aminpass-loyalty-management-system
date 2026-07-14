import ejs from "ejs";
import nodemailer from "nodemailer";
import path from "path";
import { fileURLToPath } from "url";
import { envVars } from "../config/env.js";
import { AppError } from "../errorHelper/appError.js";

// __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ─────────────────────────────────────────────────────────────────────────────
// Mail Transporter
// ─────────────────────────────────────────────────────────────────────────────
// FIX: SMTP `secure` setting must match the port:
//   - Port 465 → secure: true  (SMTPS)
//   - Port 587 → secure: false + STARTTLS (requireTLS: true)
// Using `secure: true` with port 587 causes a TLS handshake failure.
// ─────────────────────────────────────────────────────────────────────────────
const smtpPort = Number(envVars.EMAIL_SENDER.SMTP_PORT) || 587;
const useSecure = smtpPort === 465; // SMTPS only on 465

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: envVars.EMAIL_SENDER.SMTP_HOST,
    port: smtpPort,
    secure: useSecure,
    ...(useSecure ? {} : { requireTLS: true }), // Enforce STARTTLS on port 587
    auth: {
      user: envVars.EMAIL_SENDER.SMTP_USER,
      pass: envVars.EMAIL_SENDER.SMTP_PASS,
    },
    // Timeout settings
    connectionTimeout: 10_000,  // 10s
    greetingTimeout:   10_000,
    socketTimeout:     30_000,
  });

  return transporter;
};

// ─────────────────────────────────────────────────────────────────────────────
// Send Email
// ─────────────────────────────────────────────────────────────────────────────
export const sendEmail = async ({
  to,
  subject,
  templateName,
  templateData = {},
  attachments = [],
}) => {
  try {
    const templatePath = path.join(
      __dirname,
      "template",
      `${templateName}.ejs`
    );

    const html = await ejs.renderFile(templatePath, templateData);

    const mailer = getTransporter();
    const info = await mailer.sendMail({
      from: envVars.EMAIL_SENDER.SMTP_FROM,
      to,
      subject,
      html,
      attachments: attachments.map((file) => ({
        filename: file.filename,
        content: file.content,
        contentType: file.contentType,
      })),
    });

    console.log(`📧 Email sent to ${to} | ID: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("❌ Email sending failed:", error?.message || error);
    throw new AppError(500, "Failed to send email");
  }
};
