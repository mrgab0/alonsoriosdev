import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import EmailMessage, { IEmailAttachment, EmailMessageType } from "@/models/EmailMessage";
import {
  escapeRegex,
  formatSender,
  getCorporateEmailConfig,
  htmlToPlainText,
  parseEmailAddress,
  plainTextToHtml,
  sendResendEmail,
  splitEmailList,
  wrapInAlonsoEmailTemplate,
} from "@/lib/emailCenter";

export const dynamic = "force-dynamic";

type MailFolder = "inbox" | "sent" | "drafts" | "trash" | "starred" | "all";

interface PostBody {
  action?: "send" | "draft";
  draftId?: string;
  accountEmail?: string;
  to?: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject?: string;
  bodyText?: string;
  bodyHtml?: string;
  type?: EmailMessageType;
  inReplyTo?: string;
  threadId?: string;
  ctaText?: string;
  ctaUrl?: string;
  attachments?: IEmailAttachment[];
  includeSignature?: boolean;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
}

interface PatchBody {
  ids?: string[];
  id?: string;
  action: "markRead" | "markUnread" | "star" | "unstar" | "trash" | "restore" | "deletePermanent";
}

function buildFolderQuery(folder: MailFolder): Record<string, unknown> {
  switch (folder) {
    case "inbox":
      return { isDeleted: { $ne: true }, direction: "inbound", status: { $ne: "draft" } };
    case "sent":
      return { isDeleted: { $ne: true }, direction: "outbound", status: { $ne: "draft" } };
    case "drafts":
      return { isDeleted: { $ne: true }, status: "draft" };
    case "starred":
      return { isDeleted: { $ne: true }, isStarred: true };
    case "trash":
      return { isDeleted: true };
    case "all":
    default:
      return { isDeleted: { $ne: true } };
  }
}

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const folder = (searchParams.get("folder") || "inbox") as MailFolder;
    const search = (searchParams.get("search") || "").trim();
    const accountEmail = (searchParams.get("accountEmail") || "").trim().toLowerCase();
    const typeFilter = (searchParams.get("type") || "").trim();
    const threadId = (searchParams.get("threadId") || "").trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 40)));

    if (threadId) {
      const threadMessages = await EmailMessage.find({
        threadId,
        isDeleted: { $ne: true },
      })
        .sort({ createdAt: 1 })
        .lean();
      return NextResponse.json({ success: true, data: threadMessages });
    }

    const andConditions: Record<string, unknown>[] = [buildFolderQuery(folder)];

    if (typeFilter && typeFilter !== "all") {
      andConditions.push({ type: typeFilter });
    }

    if (accountEmail && accountEmail !== "all") {
      const regex = new RegExp(escapeRegex(accountEmail), "i");
      andConditions.push({
        $or: [{ mailboxEmail: regex }, { from: regex }, { to: regex }],
      });
    }

    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      andConditions.push({
        $or: [
          { subject: regex },
          { bodyText: regex },
          { from: regex },
          { to: regex },
          { contactName: regex },
          { contactEmail: regex },
          { contactPhone: regex },
        ],
      });
    }

    const query = andConditions.length === 1 ? andConditions[0] : { $and: andConditions };

    const [
      total,
      messages,
      unreadInbox,
      totalInbox,
      totalSent,
      totalDrafts,
      totalStarred,
      totalTrash,
    ] = await Promise.all([
      EmailMessage.countDocuments(query),
      EmailMessage.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      EmailMessage.countDocuments({
        isDeleted: { $ne: true },
        direction: "inbound",
        isRead: false,
        status: { $ne: "draft" },
      }),
      EmailMessage.countDocuments(buildFolderQuery("inbox")),
      EmailMessage.countDocuments(buildFolderQuery("sent")),
      EmailMessage.countDocuments(buildFolderQuery("drafts")),
      EmailMessage.countDocuments(buildFolderQuery("starred")),
      EmailMessage.countDocuments(buildFolderQuery("trash")),
    ]);

    return NextResponse.json({
      success: true,
      data: messages,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      counts: {
        unreadInbox,
        inbox: totalInbox,
        sent: totalSent,
        drafts: totalDrafts,
        starred: totalStarred,
        trash: totalTrash,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error cargando correos";
    console.error("[Admin Correos GET Error]", message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as PostBody;
    const action = body.action === "draft" ? "draft" : "send";

    await connectToDatabase();
    const config = await getCorporateEmailConfig();

    const selectedAccount =
      config.accounts.find((a) => a.email === (body.accountEmail || "").trim().toLowerCase()) ||
      config.accounts.find((a) => a.isDefault) ||
      config.accounts[0];

    const fromEmail = selectedAccount?.email || config.senderEmail;
    const fromName = selectedAccount?.name || config.senderName;
    const fromFormatted = formatSender(fromName, fromEmail);
    const toList = splitEmailList(body.to);
    const ccList = splitEmailList(body.cc);
    const bccList = splitEmailList(body.bcc);
    const subject = (body.subject || "").trim() || "(No subject)";
    const rawHtml = (body.bodyHtml || "").trim();
    const rawText = (body.bodyText || "").trim();
    const bodyInnerHtml = rawHtml || (rawText ? plainTextToHtml(rawText) : "");
    const bodyText = rawText || (rawHtml ? htmlToPlainText(rawHtml) : "");
    const attachments = Array.isArray(body.attachments)
      ? body.attachments.filter((att) => Boolean(att?.filename && att?.url))
      : [];

    // Guardar borrador
    if (action === "draft") {
      const draftDoc = {
        direction: "outbound" as const,
        type: body.type || ("direct_email" as EmailMessageType),
        from: fromFormatted,
        mailboxEmail: fromEmail,
        to: toList,
        cc: ccList,
        bcc: bccList,
        replyTo: fromEmail,
        subject,
        bodyText,
        bodyHtml: bodyInnerHtml,
        status: "draft" as const,
        isRead: true,
        isStarred: false,
        isDeleted: false,
        threadId: body.threadId,
        inReplyTo: body.inReplyTo,
        contactName: body.contactName,
        contactEmail: body.contactEmail || toList[0],
        contactPhone: body.contactPhone,
        attachments,
      };

      const saved = body.draftId
        ? await EmailMessage.findByIdAndUpdate(body.draftId, { $set: draftDoc }, { new: true })
        : await EmailMessage.create(draftDoc);

      return NextResponse.json({
        success: true,
        message: "Borrador guardado.",
        data: saved,
      });
    }

    // Enviar correo real vía Resend
    if (toList.length === 0) {
      return NextResponse.json(
        { success: false, error: "Debes ingresar al menos un destinatario válido." },
        { status: 400 }
      );
    }

    if (!subject || subject === "(No subject)") {
      return NextResponse.json(
        { success: false, error: "El asunto no puede estar vacío." },
        { status: 400 }
      );
    }

    if (!bodyInnerHtml) {
      return NextResponse.json(
        { success: false, error: "El mensaje no puede estar vacío." },
        { status: 400 }
      );
    }

    const wrappedHtml = wrapInAlonsoEmailTemplate({
      title: subject,
      bodyHtml: bodyInnerHtml,
      signature:
        body.includeSignature !== false
          ? selectedAccount?.signature || "Alonso Ríos • alonsorios.dev"
          : undefined,
      ctaText: body.ctaText,
      ctaUrl: body.ctaUrl,
      attachments,
    });

    const headers: Record<string, string> = {};
    if (body.inReplyTo) {
      headers["In-Reply-To"] = body.inReplyTo;
      headers["References"] = body.inReplyTo;
    }

    const sendResult = await sendResendEmail({
      to: toList,
      cc: ccList,
      bcc: bccList,
      from: fromFormatted,
      replyTo: fromEmail,
      subject,
      html: wrappedHtml,
      text: bodyText,
      headers,
      attachments,
      tags: [
        { name: "source", value: "admin_webmail" },
        { name: "type", value: body.type || "direct_email" },
      ],
    });

    if (!sendResult.success) {
      return NextResponse.json(
        { success: false, error: sendResult.error || "No se pudo enviar el correo." },
        { status: 502 }
      );
    }

    const primaryRecipient = parseEmailAddress(toList[0]).email;
    const messagePayload = {
      direction: "outbound" as const,
      type: body.type || ("direct_email" as EmailMessageType),
      from: fromFormatted,
      mailboxEmail: fromEmail,
      to: toList,
      cc: ccList,
      bcc: bccList,
      replyTo: fromEmail,
      subject,
      bodyText,
      bodyHtml: wrappedHtml,
      status: "sent" as const,
      deliveryStatus: "sent",
      lastEventAt: new Date(),
      isRead: true,
      isDeleted: false,
      deletedAt: null,
      threadId: body.threadId,
      inReplyTo: body.inReplyTo,
      resendMessageId: sendResult.messageId,
      contactName: body.contactName,
      contactEmail: body.contactEmail || primaryRecipient,
      contactPhone: body.contactPhone,
      attachments,
    };

    const saved = body.draftId
      ? await EmailMessage.findByIdAndUpdate(
          body.draftId,
          { $set: messagePayload },
          { new: true }
        )
      : await EmailMessage.create(messagePayload);

    if (saved && !saved.threadId) {
      await EmailMessage.findByIdAndUpdate(saved._id, {
        $set: { threadId: String(saved._id) },
      });
    }

    return NextResponse.json({
      success: true,
      message: `Correo enviado a ${toList.join(", ")}.`,
      data: saved,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error enviando correo";
    console.error("[Admin Correos POST Error]", message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as PatchBody;
    const ids = Array.isArray(body.ids)
      ? body.ids.filter(Boolean)
      : body.id
      ? [body.id]
      : [];

    if (ids.length === 0) {
      return NextResponse.json({ success: false, error: "IDs requeridos." }, { status: 400 });
    }

    await connectToDatabase();

    switch (body.action) {
      case "markRead":
        await EmailMessage.updateMany({ _id: { $in: ids } }, { $set: { isRead: true } });
        break;
      case "markUnread":
        await EmailMessage.updateMany({ _id: { $in: ids } }, { $set: { isRead: false } });
        break;
      case "star":
        await EmailMessage.updateMany({ _id: { $in: ids } }, { $set: { isStarred: true } });
        break;
      case "unstar":
        await EmailMessage.updateMany({ _id: { $in: ids } }, { $set: { isStarred: false } });
        break;
      case "trash":
        await EmailMessage.updateMany(
          { _id: { $in: ids } },
          { $set: { isDeleted: true, deletedAt: new Date() } }
        );
        break;
      case "restore":
        await EmailMessage.updateMany(
          { _id: { $in: ids } },
          { $set: { isDeleted: false, deletedAt: null } }
        );
        break;
      case "deletePermanent":
        await EmailMessage.deleteMany({ _id: { $in: ids } });
        break;
      default:
        return NextResponse.json({ success: false, error: "Acción inválida." }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error actualizando correos";
    console.error("[Admin Correos PATCH Error]", message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
