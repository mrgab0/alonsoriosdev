import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import EmailMessage from "@/models/EmailMessage";
import {
  fetchReceivedEmailFromResend,
  getCorporateEmailConfig,
  parseEmailAddress,
  plainTextToHtml,
  verifyResendWebhookSignature,
} from "@/lib/emailCenter";

export const dynamic = "force-dynamic";

interface ResendWebhookPayload {
  type?: string;
  event?: string;
  created_at?: string;
  data?: {
    email_id?: string;
    id?: string;
    from?: string;
    to?: string | string[];
    cc?: string | string[];
    subject?: string;
    html?: string;
    text?: string;
    message_id?: string;
    headers?: Record<string, string>;
    attachments?: Array<{
      filename?: string;
      url?: string;
      content_type?: string;
      size?: number;
    }>;
  };
}

function normalizeAddressList(value: string | string[] | undefined): string[] {
  if (!value) return [];
  return Array.isArray(value) ? value.filter(Boolean) : [value].filter(Boolean);
}

/**
 * POST /api/webhooks/resend
 * Recibe eventos de Resend (email.received, email.delivered, email.bounced,
 * email.complained, email.opened). Autenticado con firma Svix si
 * RESEND_WEBHOOK_SECRET está configurado.
 */
export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const webhookSecret = process.env.RESEND_WEBHOOK_SECRET || "";

    if (webhookSecret) {
      const valid = verifyResendWebhookSignature(rawBody, request.headers, webhookSecret);
      if (!valid) {
        return NextResponse.json(
          { success: false, error: "Firma Svix inválida." },
          { status: 401 }
        );
      }
    } else if (process.env.NODE_ENV === "production") {
      console.warn(
        "[Resend Webhook] RESEND_WEBHOOK_SECRET no está definido en producción. Configúralo para verificar firmas Svix."
      );
    }

    let payload: ResendWebhookPayload;
    try {
      payload = JSON.parse(rawBody) as ResendWebhookPayload;
    } catch {
      return NextResponse.json({ success: false, error: "JSON inválido." }, { status: 400 });
    }

    const eventType = payload.type || payload.event || "";
    const data = payload.data || {};
    const emailId = data.email_id || data.id || "";

    await connectToDatabase();

    // 1. Correos entrantes (Inbound Receiving)
    if (eventType === "email.received") {
      if (emailId) {
        const existing = await EmailMessage.findOne({ resendMessageId: emailId }).lean();
        if (existing) {
          return NextResponse.json({ success: true, duplicate: true });
        }
      }

      let fromRaw = data.from || "";
      let toList = normalizeAddressList(data.to);
      let ccList = normalizeAddressList(data.cc);
      let subject = data.subject || "(No subject)";
      let bodyHtml = data.html || "";
      let bodyText = data.text || "";
      let messageIdHeader = data.message_id || data.headers?.["message-id"] || "";
      let inReplyTo = data.headers?.["in-reply-to"] || data.headers?.["In-Reply-To"] || "";
      let attachments = (data.attachments || [])
        .filter((att) => Boolean(att.url && att.filename))
        .map((att) => ({
          filename: att.filename as string,
          url: att.url as string,
          size: att.size,
          mimeType: att.content_type,
        }));

      const config = await getCorporateEmailConfig();

      // El webhook de Resend Receiving suele enviar solo metadatos; descargamos el cuerpo completo
      if (!bodyHtml && !bodyText && emailId && config.resendApiKey) {
        const detail = await fetchReceivedEmailFromResend(emailId, config.resendApiKey);
        if (detail) {
          if (detail.html) bodyHtml = detail.html;
          if (detail.text) bodyText = detail.text;
          if (detail.from) fromRaw = detail.from;
          if (Array.isArray(detail.to) && detail.to.length > 0) toList = detail.to;
          if (Array.isArray(detail.cc) && detail.cc.length > 0) ccList = detail.cc;
          if (detail.subject) subject = detail.subject;
          if (detail.message_id) messageIdHeader = detail.message_id;
          if (!inReplyTo && detail.headers) {
            inReplyTo = detail.headers["in-reply-to"] || detail.headers["In-Reply-To"] || "";
          }
          if (attachments.length === 0 && Array.isArray(detail.attachments)) {
            attachments = detail.attachments
              .filter((att) => Boolean(att.url && att.filename))
              .map((att) => ({
                filename: att.filename as string,
                url: att.url as string,
                size: att.size,
                mimeType: att.content_type,
              }));
          }
        }
      }

      if (!bodyHtml && bodyText) {
        bodyHtml = plainTextToHtml(bodyText);
      }

      const sender = parseEmailAddress(fromRaw);
      const primaryRecipient = toList[0] || config.senderEmail;
      const mailbox = parseEmailAddress(primaryRecipient).email || config.senderEmail;

      // Resolver hilo si responde a un mensaje existente
      let threadId: string | undefined;
      if (inReplyTo) {
        const parent = await EmailMessage.findOne({
          $or: [{ messageIdHeader: inReplyTo }, { resendMessageId: inReplyTo }],
        })
          .select("threadId _id")
          .lean();
        if (parent) {
          threadId = parent.threadId || String(parent._id);
        }
      }

      const created = await EmailMessage.create({
        direction: "inbound",
        type: "incoming_reply",
        from: fromRaw || sender.email,
        mailboxEmail: mailbox,
        to: toList.length > 0 ? toList : [mailbox],
        cc: ccList,
        subject,
        bodyText,
        bodyHtml: bodyHtml || "<p><em>(Empty message body)</em></p>",
        status: "received",
        isRead: false,
        isStarred: false,
        isDeleted: false,
        threadId,
        inReplyTo: inReplyTo || undefined,
        messageIdHeader: messageIdHeader || undefined,
        resendMessageId: emailId || undefined,
        contactName: sender.name || undefined,
        contactEmail: sender.email || undefined,
        attachments,
      });

      if (!threadId) {
        await EmailMessage.findByIdAndUpdate(created._id, {
          $set: { threadId: String(created._id) },
        });
      }

      return NextResponse.json({ success: true, id: String(created._id) });
    }

    // 2. Eventos de seguimiento de entrega para correos salientes
    if (
      emailId &&
      ["email.delivered", "email.bounced", "email.complained", "email.opened"].includes(eventType)
    ) {
      const eventDate = payload.created_at ? new Date(payload.created_at) : new Date();
      const update: Record<string, unknown> = {
        deliveryStatus: eventType.replace("email.", ""),
        lastEventAt: eventDate,
      };
      if (eventType === "email.delivered") update.status = "delivered";
      if (eventType === "email.bounced") update.status = "bounced";
      if (eventType === "email.opened") update.openedAt = eventDate;

      await EmailMessage.findOneAndUpdate({ resendMessageId: emailId }, { $set: update });
      return NextResponse.json({ success: true, updated: eventType });
    }

    return NextResponse.json({ success: true, ignored: true, eventType });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error interno en webhook de Resend";
    console.error("[Resend Webhook Error]", message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
