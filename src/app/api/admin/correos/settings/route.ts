import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import SiteConfig, { ICorporateAccount } from "@/models/SiteConfig";
import EmailMessage from "@/models/EmailMessage";
import {
  DEFAULT_CORPORATE_ACCOUNTS,
  escapeRegex,
  getCorporateEmailConfig,
  splitEmailList,
} from "@/lib/emailCenter";

export const dynamic = "force-dynamic";

interface SettingsPutBody {
  corporateSenderName?: string;
  corporateSenderEmail?: string;
  corporateReplyToEmail?: string;
  adminNotifyEmails?: string[] | string;
  resendApiKey?: string;
  corporateAccounts?: ICorporateAccount[];
}

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();
    const config = await getCorporateEmailConfig();

    const accountsWithUnread = await Promise.all(
      config.accounts.map(async (acc) => {
        const emailRegex = new RegExp(escapeRegex(acc.email), "i");
        const unreadCount = await EmailMessage.countDocuments({
          direction: "inbound",
          isRead: false,
          isDeleted: { $ne: true },
          status: { $ne: "draft" },
          $or: [{ mailboxEmail: emailRegex }, { to: emailRegex }],
        });
        return { ...acc, unreadCount };
      })
    );

    const host = request.headers.get("host") || "alonsorios.dev";
    const protocol = host.includes("localhost") ? "http" : "https";

    return NextResponse.json({
      success: true,
      data: {
        corporateSenderName: config.senderName,
        corporateSenderEmail: config.senderEmail,
        corporateReplyToEmail: config.replyTo,
        adminNotifyEmails: config.adminEmails,
        // Nunca exponemos la API Key al navegador
        hasApiKey: Boolean(config.resendApiKey),
        hasWebhookSecret: Boolean(process.env.RESEND_WEBHOOK_SECRET),
        webhookUrl: `${protocol}://${host}/api/webhooks/resend`,
        accounts: accountsWithUnread,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error cargando configuración";
    return NextResponse.json(
      {
        success: false,
        error: message,
        data: {
          corporateSenderName: "Alonso Ríos",
          corporateSenderEmail: "contact@alonsorios.dev",
          corporateReplyToEmail: "contact@alonsorios.dev",
          adminNotifyEmails: [],
          hasApiKey: Boolean(process.env.RESEND_API_KEY),
          hasWebhookSecret: Boolean(process.env.RESEND_WEBHOOK_SECRET),
          webhookUrl: "https://alonsorios.dev/api/webhooks/resend",
          accounts: DEFAULT_CORPORATE_ACCOUNTS.map((a) => ({ ...a, unreadCount: 0 })),
        },
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = (await request.json()) as SettingsPutBody;
    await connectToDatabase();

    const updateSet: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (typeof body.corporateSenderName === "string") {
      updateSet["sections.contact.corporateSenderName"] = body.corporateSenderName.trim();
    }
    if (typeof body.corporateSenderEmail === "string") {
      updateSet["sections.contact.corporateSenderEmail"] = body.corporateSenderEmail
        .trim()
        .toLowerCase();
    }
    if (typeof body.corporateReplyToEmail === "string") {
      updateSet["sections.contact.corporateReplyToEmail"] = body.corporateReplyToEmail
        .trim()
        .toLowerCase();
    }
    if (body.adminNotifyEmails !== undefined) {
      updateSet["sections.contact.adminNotifyEmails"] = splitEmailList(body.adminNotifyEmails);
    }
    // Solo sobrescribe la API Key si el admin pegó una nueva clave no vacía
    if (typeof body.resendApiKey === "string" && body.resendApiKey.trim().length > 0) {
      updateSet["sections.contact.resendApiKey"] = body.resendApiKey.trim();
    }

    if (Array.isArray(body.corporateAccounts) && body.corporateAccounts.length > 0) {
      const cleaned = body.corporateAccounts
        .map((acc, index) => {
          const email = (acc.email || "").trim().toLowerCase();
          if (!email.includes("@")) return null;
          return {
            id: (acc.id || email.split("@")[0] || `acct-${index}`).trim(),
            email,
            name: (acc.name || "").trim() || email.split("@")[0],
            role: (acc.role || "").trim() || "General",
            color: (acc.color || "#fbbf24").trim(),
            isDefault: Boolean(acc.isDefault),
            signature: (acc.signature || "").trim(),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      if (cleaned.length === 0) {
        return NextResponse.json(
          { success: false, error: "Debes mantener al menos una cuenta de correo válida." },
          { status: 400 }
        );
      }

      if (!cleaned.some((a) => a.isDefault)) {
        cleaned[0].isDefault = true;
      }

      updateSet["sections.contact.corporateAccounts"] = cleaned;
    }

    await SiteConfig.findOneAndUpdate(
      { key: "main_config" },
      { $set: updateSet },
      { upsert: true }
    );

    return NextResponse.json({
      success: true,
      message: "Configuración de correos guardada.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error guardando configuración";
    console.error("[Admin Correos Settings PUT Error]", message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
