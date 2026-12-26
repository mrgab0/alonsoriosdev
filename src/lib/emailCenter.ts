import crypto from "crypto";
import { connectToDatabase } from "@/lib/mongodb";
import SiteConfig, { ICorporateAccount } from "@/models/SiteConfig";
import type { IEmailAttachment } from "@/models/EmailMessage";

export const DEFAULT_CORPORATE_ACCOUNTS: ICorporateAccount[] = [
  {
    id: "contact",
    email: "contact@alonsorios.dev",
    name: "Alonso Ríos",
    role: "General & Client Support",
    color: "#fbbf24",
    isDefault: true,
    signature: "Alonso Ríos • Full-Stack Web & Android Engineer — alonsorios.dev",
  },
  {
    id: "sales",
    email: "sales@alonsorios.dev",
    name: "Sales & Proposals",
    role: "Quotes & Partnerships",
    color: "#10b981",
    isDefault: false,
    signature: "Sales & Proposals • alonsorios.dev",
  },
  {
    id: "notifications",
    email: "notifications@alonsorios.dev",
    name: "System Notifications",
    role: "Automated Updates & Alerts",
    color: "#38bdf8",
    isDefault: false,
    signature: "Automated Notification • alonsorios.dev",
  },
];

export interface CorporateEmailConfig {
  senderFormatted: string;
  senderEmail: string;
  senderName: string;
  replyTo: string;
  resendApiKey: string;
  adminEmails: string[];
  accounts: ICorporateAccount[];
}

export interface SendResendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
  cc?: string | string[];
  bcc?: string | string[];
  headers?: Record<string, string>;
  attachments?: IEmailAttachment[];
  tags?: Array<{ name: string; value: string }>;
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function parseEmailAddress(raw: string): { name: string; email: string } {
  if (!raw) return { name: "", email: "" };
  const trimmed = raw.trim();
  const match = trimmed.match(/^(?:"?([^"]*)"?\s*)?<([^>]+)>$/);
  if (match) {
    return {
      name: (match[1] || "").trim(),
      email: (match[2] || "").trim().toLowerCase(),
    };
  }
  return { name: "", email: trimmed.toLowerCase() };
}

export function formatSender(name: string, email: string): string {
  const cleanEmail = email.trim();
  const cleanName = name.trim().replace(/"/g, "");
  return cleanName ? `${cleanName} <${cleanEmail}>` : cleanEmail;
}

export function splitEmailList(input: string | string[] | undefined): string[] {
  if (!input) return [];
  const raw = Array.isArray(input) ? input : input.split(/[,;\n]+/);
  return Array.from(
    new Set(
      raw
        .map((e) => e.trim())
        .filter((e) => e.includes("@") && e.length >= 5)
    )
  );
}

export async function getCorporateEmailConfig(): Promise<CorporateEmailConfig> {
  let senderName = "Alonso Ríos";
  let senderEmail = "contact@alonsorios.dev";
  let replyTo = "contact@alonsorios.dev";
  let resendApiKey = process.env.RESEND_API_KEY || "";
  let adminEmails = ["contact@alonsorios.dev", "iirockalonso@gmail.com"];
  let accounts: ICorporateAccount[] = [...DEFAULT_CORPORATE_ACCOUNTS];

  const envFrom = process.env.RESEND_FROM_EMAIL || process.env.RESEND_FROM || "";
  if (envFrom) {
    const parsed = parseEmailAddress(envFrom);
    if (parsed.name) senderName = parsed.name;
    if (parsed.email && parsed.email.includes("@")) {
      senderEmail = parsed.email;
      replyTo = parsed.email;
    }
  }

  const envAdmins = process.env.ADMIN_EMAILS || "";
  if (envAdmins) {
    const parsedAdmins = splitEmailList(envAdmins);
    if (parsedAdmins.length > 0) adminEmails = parsedAdmins;
  }

  try {
    await connectToDatabase();
    const cfg = await SiteConfig.findOne({ key: "main_config" }).lean();
    const contact = cfg?.sections?.contact;
    if (contact) {
      if (contact.corporateSenderName?.trim()) senderName = contact.corporateSenderName.trim();
      if (contact.corporateSenderEmail?.trim()) senderEmail = contact.corporateSenderEmail.trim().toLowerCase();
      if (contact.corporateReplyToEmail?.trim()) replyTo = contact.corporateReplyToEmail.trim().toLowerCase();
      if (contact.resendApiKey?.trim()) resendApiKey = contact.resendApiKey.trim();
      if (Array.isArray(contact.adminNotifyEmails) && contact.adminNotifyEmails.length > 0) {
        adminEmails = contact.adminNotifyEmails.filter(Boolean);
      }
      if (Array.isArray(contact.corporateAccounts) && contact.corporateAccounts.length > 0) {
        accounts = contact.corporateAccounts.map((acc, idx) => ({
          id: acc.id || acc.email.split("@")[0] || `acct-${idx}`,
          email: acc.email.trim().toLowerCase(),
          name: acc.name.trim(),
          role: acc.role?.trim() || "General",
          color: acc.color || "#fbbf24",
          isDefault: Boolean(acc.isDefault),
          signature: acc.signature || "",
        }));
      }
    }
  } catch {
    // Fallback cleanly to env/defaults if DB is offline
  }

  if (!accounts.some((a) => a.isDefault) && accounts.length > 0) {
    accounts[0] = { ...accounts[0], isDefault: true };
  }

  return {
    senderFormatted: formatSender(senderName, senderEmail),
    senderEmail,
    senderName,
    replyTo,
    resendApiKey,
    adminEmails,
    accounts,
  };
}

export function wrapInAlonsoEmailTemplate(options: {
  title: string;
  bodyHtml: string;
  signature?: string;
  ctaText?: string;
  ctaUrl?: string;
  attachments?: IEmailAttachment[];
}): string {
  const { title, bodyHtml, signature, ctaText, ctaUrl, attachments } = options;

  const attachmentsBlock =
    attachments && attachments.length > 0
      ? `
      <div style="margin-top:24px;padding:16px;background:#090f1d;border:1px solid #1e2a42;border-radius:12px;">
        <div style="font-size:12px;font-weight:700;color:#fbbf24;margin-bottom:10px;">
          Attachments (${attachments.length})
        </div>
        ${attachments
          .map((att) => {
            const safeUrl = escapeHtml(att.url);
            const safeName = escapeHtml(att.filename);
            const isImage =
              /\.(jpg|jpeg|png|webp|gif)$/i.test(att.url) ||
              att.mimeType?.startsWith("image/");
            if (isImage) {
              return `<div style="margin-bottom:12px;">
                <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;color:#38bdf8;font-size:12px;">
                  <img src="${safeUrl}" alt="${safeName}" style="max-width:100%;max-height:260px;border-radius:8px;border:1px solid #1e2a42;display:block;margin-bottom:6px;" />
                  ${safeName}
                </a>
              </div>`;
            }
            return `<div style="margin-bottom:6px;">
              <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;font-size:12px;font-weight:600;text-decoration:underline;">
                ${safeName}
              </a>
            </div>`;
          })
          .join("")}
      </div>`
      : "";

  const ctaBlock =
    ctaText && ctaUrl
      ? `<div style="margin:24px 0;text-align:center;">
          <a href="${escapeHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#fbbf24;color:#070d19;font-weight:800;font-size:14px;padding:12px 24px;border-radius:12px;text-decoration:none;">
            ${escapeHtml(ctaText)}
          </a>
        </div>`
      : "";

  const signatureBlock = signature
    ? `<p style="margin:20px 0 0 0;padding-top:14px;border-top:1px solid #1e2a42;font-size:12px;color:#94a3b8;font-weight:600;">${escapeHtml(signature)}</p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px 12px;background:#070d19;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background:#0f172a;border:1px solid #1e2a42;border-radius:20px;overflow:hidden;">
    <tr>
      <td style="padding:20px 28px;background:#0b1325;border-bottom:1px solid #1e2a42;">
        <span style="font-size:15px;font-weight:900;color:#fbbf24;letter-spacing:0.4px;">alonsorios.dev</span>
        <span style="float:right;font-size:11px;color:#94a3b8;font-weight:600;">Web • Android • SEO</span>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;font-size:14px;line-height:1.65;color:#e2e8f0;">
        ${bodyHtml}
        ${ctaBlock}
        ${attachmentsBlock}
        ${signatureBlock}
      </td>
    </tr>
    <tr>
      <td style="padding:18px 28px;background:#0b1325;border-top:1px solid #1e2a42;font-size:11px;color:#64748b;text-align:center;">
        © ${new Date().getFullYear()} Alonso Ríos • <a href="https://alonsorios.dev" style="color:#fbbf24;text-decoration:none;font-weight:700;">alonsorios.dev</a>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendResendEmail(
  options: SendResendEmailOptions
): Promise<{
  success: boolean;
  messageId?: string;
  sender?: string;
  error?: string;
  simulated?: boolean;
}> {
  try {
    const config = await getCorporateEmailConfig();
    const apiKey = config.resendApiKey;
    const recipients = splitEmailList(options.to);

    if (recipients.length === 0) {
      return { success: false, error: "Debes ingresar al menos un destinatario válido." };
    }

    const fromAddress = options.from?.trim() || config.senderFormatted;

    if (!apiKey) {
      return {
        success: false,
        error: "RESEND_API_KEY no está configurada. Agrégala en Ajustes de Correo o en variables de entorno de Vercel.",
      };
    }

    const payload: Record<string, unknown> = {
      from: fromAddress,
      to: recipients,
      subject: options.subject.trim(),
      html: options.html,
    };

    if (options.replyTo?.trim()) payload.reply_to = options.replyTo.trim();
    else if (config.replyTo) payload.reply_to = config.replyTo;

    if (options.text?.trim()) payload.text = options.text.trim();

    const ccList = splitEmailList(options.cc);
    if (ccList.length > 0) payload.cc = ccList;

    const bccList = splitEmailList(options.bcc);
    if (bccList.length > 0) payload.bcc = bccList;

    if (options.headers && Object.keys(options.headers).length > 0) {
      payload.headers = options.headers;
    }

    if (options.tags && options.tags.length > 0) {
      payload.tags = options.tags;
    }

    if (options.attachments && options.attachments.length > 0) {
      payload.attachments = options.attachments.map((att) => ({
        filename: att.filename,
        path: att.url,
      }));
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg =
        (data as { message?: string; error?: string })?.message ||
        (data as { error?: string })?.error ||
        `Error de Resend (HTTP ${res.status})`;
      return { success: false, error: errMsg };
    }

    return {
      success: true,
      messageId: (data as { id?: string }).id,
      sender: fromAddress,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error inesperado al enviar correo";
    return { success: false, error: message };
  }
}

export interface ReceivedEmailDetail {
  html?: string;
  text?: string;
  from?: string;
  to?: string[];
  cc?: string[];
  subject?: string;
  message_id?: string;
  headers?: Record<string, string>;
  attachments?: Array<{
    filename?: string;
    url?: string;
    content_type?: string;
    size?: number;
  }>;
}

/**
 * Descarga el contenido completo de un correo entrante usando el endpoint
 * oficial de Resend Receiving, con fallback al endpoint /emails/{id}.
 */
export async function fetchReceivedEmailFromResend(
  emailId: string,
  apiKey: string
): Promise<ReceivedEmailDetail | null> {
  if (!emailId || !apiKey) return null;

  const endpoints = [
    `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`,
    `https://api.resend.com/emails/${encodeURIComponent(emailId)}`,
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (res.ok) {
        const data = (await res.json()) as ReceivedEmailDetail;
        if (data && (data.html || data.text || data.from || data.subject)) {
          return data;
        }
      }
    } catch {
      // Continuar con el fallback
    }
  }

  return null;
}

/**
 * Verifica firma Svix/Resend (HMAC-SHA256) usando crypto nativo sin dependencias externas.
 * Docs: https://resend.com/docs/dashboard/webhooks/verify-webhooks-requests
 */
export function verifyResendWebhookSignature(
  rawBody: string,
  headers: Headers,
  secret: string
): boolean {
  const svixId = headers.get("svix-id");
  const svixTimestamp = headers.get("svix-timestamp");
  const svixSignature = headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature || !secret) {
    return false;
  }

  // Rechazar timestamps con más de 5 minutos de desfase (protección replay)
  const timestampSec = Number(svixTimestamp);
  if (!Number.isFinite(timestampSec)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - timestampSec) > 300) return false;

  const secretPart = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  let secretBytes: Buffer;
  try {
    secretBytes = Buffer.from(secretPart, "base64");
  } catch {
    return false;
  }

  const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
  const expectedSig = crypto
    .createHmac("sha256", secretBytes)
    .update(signedContent, "utf8")
    .digest("base64");

  const expectedBuf = Buffer.from(expectedSig, "utf8");
  const candidates = svixSignature.split(" ");

  for (const candidate of candidates) {
    const [version, sig] = candidate.split(",");
    if (version !== "v1" || !sig) continue;
    const candidateBuf = Buffer.from(sig, "utf8");
    if (
      candidateBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(candidateBuf, expectedBuf)
    ) {
      return true;
    }
  }

  return false;
}

export function plainTextToHtml(text: string): string {
  return escapeHtml(text)
    .split(/\n{2,}/)
    .map((paragraph) => `<p style="margin:0 0 12px 0;">${paragraph.replace(/\n/g, "<br/>")}</p>`)
    .join("");
}

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .trim();
}
