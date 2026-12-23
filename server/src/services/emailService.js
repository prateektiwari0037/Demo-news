import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

let transporter = null;

if (env.smtpHost) {
  transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: env.smtpUser
      ? { user: env.smtpUser, pass: env.smtpPass }
      : undefined,
  });
}

export const sendEmail = async ({ to, subject, text, html }) => {
  if (!transporter) {
    // Development fallback: never leak tokens in production logs
    logger.info('DEV EMAIL (SMTP not configured)', {
      to,
      subject,
      preview: text,
    });
    return { delivered: false, devLogged: true };
  }

  const info = await transporter.sendMail({
    from: env.emailFrom,
    to,
    subject,
    text,
    html,
  });
  return { delivered: true, messageId: info.messageId };
};

export const sendVerificationEmail = async (to, fullName, token) => {
  const url = `${env.clientUrl}/verify-email?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: 'शब्दबाण (ShabdBan) — ईमेल सत्यापन',
    text: `नमस्ते ${fullName},\n\nअपना ईमेल सत्यापित करने के लिए इस लिंक पर जाएं:\n${url}\n\nयदि आपने यह अनुरोध नहीं किया है, तो इसे अनदेखा करें।`,
    html: `<p>नमस्ते ${fullName},</p><p>अपना ईमेल सत्यापित करने के लिए नीचे दिए गए लिंक पर क्लिक करें:</p><p><a href="${url}">${url}</a></p>`,
  });
};

export const sendPasswordResetEmail = async (to, fullName, token) => {
  const url = `${env.clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return sendEmail({
    to,
    subject: 'शब्दबाण (ShabdBan) — पासवर्ड रीसेट',
    text: `नमस्ते ${fullName},\n\nपासवर्ड रीसेट करने के लिए इस लिंक पर जाएं (यह 1 घंटे के लिए मान्य है):\n${url}\n\nयदि आपने यह अनुरोध नहीं किया है, तो इसे अनदेखा करें।`,
    html: `<p>नमस्ते ${fullName},</p><p>पासवर्ड रीसेट करने के लिए नीचे दिए गए लिंक पर क्लिक करें:</p><p><a href="${url}">${url}</a></p>`,
  });
};
