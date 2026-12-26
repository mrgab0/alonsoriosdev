"use client";

import React, { useMemo } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Forward,
  Mail,
  MailOpen,
  Paperclip,
  Phone,
  Reply,
  RotateCcw,
  Star,
  Trash2,
  User,
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { EmailMessageItem, MailFolder } from "./types";

interface EmailMessageViewerProps {
  message: EmailMessageItem;
  thread: EmailMessageItem[];
  folder: MailFolder;
  onBack: () => void;
  onReply: (msg: EmailMessageItem) => void;
  onForward: (msg: EmailMessageItem) => void;
  onToggleStar: (msg: EmailMessageItem) => void;
  onToggleRead: (msg: EmailMessageItem) => void;
  onTrash: (msg: EmailMessageItem) => void;
  onRestore: (msg: EmailMessageItem) => void;
  onDeletePermanent: (msg: EmailMessageItem) => void;
  onEditDraft?: (msg: EmailMessageItem) => void;
}

function buildSafeDocument(html: string, text?: string): string {
  const safeContent = html && html.trim().length > 0 ? html : `<pre>${text || ""}</pre>`;
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<base target="_blank" />
<style>
  html, body {
    margin: 0;
    padding: 16px;
    background: #0a1120;
    color: #e2e8f0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.65;
    word-break: break-word;
  }
  a { color: #fbbf24; }
  img { max-width: 100%; height: auto; border-radius: 8px; }
  pre { white-space: pre-wrap; font-family: inherit; }
  blockquote {
    margin: 12px 0;
    padding-left: 12px;
    border-left: 3px solid #334155;
    color: #94a3b8;
  }
  table { max-width: 100% !important; }
</style>
</head>
<body>${safeContent}</body>
</html>`;
}

function StatusBadge({ message }: { message: EmailMessageItem }) {
  if (message.status === "draft") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-700/60 text-slate-200 border border-slate-600">
        Borrador
      </span>
    );
  }
  if (message.status === "bounced" || message.status === "failed") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
        <AlertTriangle className="w-3 h-3" />
        {message.status === "bounced" ? "Rebotado" : "Fallido"}
      </span>
    );
  }
  if (message.openedAt) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
        <Eye className="w-3 h-3" />
        Abierto
      </span>
    );
  }
  if (message.status === "delivered") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
        <CheckCircle2 className="w-3 h-3" />
        Entregado
      </span>
    );
  }
  if (message.direction === "outbound") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
        Enviado
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
      Recibido
    </span>
  );
}

export default function EmailMessageViewer({
  message,
  thread,
  folder,
  onBack,
  onReply,
  onForward,
  onToggleStar,
  onToggleRead,
  onTrash,
  onRestore,
  onDeletePermanent,
  onEditDraft,
}: EmailMessageViewerProps) {
  const safeSrcDoc = useMemo(
    () => buildSafeDocument(message.bodyHtml, message.bodyText),
    [message.bodyHtml, message.bodyText]
  );

  const otherThreadMessages = thread.filter((m) => m._id !== message._id);

  return (
    <div className="flex flex-col h-full bg-[#0b1325] rounded-2xl border border-[#1e2a42] overflow-hidden">
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-[#1e2a42] bg-[#070d19]/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-lg bg-[#121b2d] hover:bg-[#1e2a42] border border-[#1e2a42] text-slate-200 transition"
            title="Volver a la lista"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <StatusBadge message={message} />
          {message.type === "contact_form" && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/30">
              Formulario Web
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {message.status === "draft" && onEditDraft ? (
            <button
              type="button"
              onClick={() => onEditDraft(message)}
              className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#070d19] text-xs font-black transition"
            >
              Continuar borrador
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onReply(message)}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#070d19] text-xs font-black flex items-center gap-1.5 transition"
              >
                <Reply className="w-3.5 h-3.5" />
                Responder
              </button>
              <button
                type="button"
                onClick={() => onForward(message)}
                className="px-2.5 py-1.5 rounded-lg bg-[#121b2d] hover:bg-[#1e2a42] border border-[#1e2a42] text-slate-200 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Forward className="w-3.5 h-3.5" />
                Reenviar
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onToggleStar(message)}
            className="p-2 rounded-lg bg-[#121b2d] hover:bg-[#1e2a42] border border-[#1e2a42] transition"
            title={message.isStarred ? "Quitar estrella" : "Destacar"}
          >
            <Star
              className={`w-4 h-4 ${
                message.isStarred ? "text-amber-400 fill-amber-400" : "text-slate-400"
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onToggleRead(message)}
            className="p-2 rounded-lg bg-[#121b2d] hover:bg-[#1e2a42] border border-[#1e2a42] text-slate-300 transition"
            title={message.isRead ? "Marcar como no leído" : "Marcar como leído"}
          >
            {message.isRead ? <Mail className="w-4 h-4" /> : <MailOpen className="w-4 h-4" />}
          </button>

          {folder === "trash" || message.isDeleted ? (
            <>
              <button
                type="button"
                onClick={() => onRestore(message)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar
              </button>
              <button
                type="button"
                onClick={() => onDeletePermanent(message)}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Borrar
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onTrash(message)}
              className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 transition"
              title="Mover a papelera"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Metadata */}
      <div className="p-5 border-b border-[#1e2a42] space-y-3">
        <h2 className="text-lg sm:text-xl font-black text-white leading-snug">
          {message.subject || "(No subject)"}
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-slate-200 font-bold">
              <User className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="break-all">De: {message.from}</span>
            </div>
            <div className="text-slate-400 break-all">
              <span className="font-semibold text-slate-300">Para:</span>{" "}
              {message.to.join(", ")}
            </div>
            {message.cc && message.cc.length > 0 && (
              <div className="text-slate-400 break-all">
                <span className="font-semibold text-slate-300">CC:</span>{" "}
                {message.cc.join(", ")}
              </div>
            )}
            {message.contactPhone && (
              <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                <Phone className="w-3 h-3" />
                <a
                  href={`https://wa.me/${message.contactPhone.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {message.contactPhone} (WhatsApp)
                </a>
              </div>
            )}
          </div>

          <div className="text-slate-400 font-mono text-[11px] shrink-0">
            {message.createdAt
              ? format(new Date(message.createdAt), "dd MMM yyyy, HH:mm", { locale: es })
              : ""}
          </div>
        </div>
      </div>

      {/* Sandboxed HTML body (XSS-safe) */}
      <div className="flex-1 min-h-[340px] bg-[#0a1120]">
        <iframe
          title={`email-${message._id}`}
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          srcDoc={safeSrcDoc}
          className="w-full h-full min-h-[360px] border-0 bg-[#0a1120]"
        />
      </div>

      {/* Attachments */}
      {message.attachments && message.attachments.length > 0 && (
        <div className="p-4 border-t border-[#1e2a42] bg-[#070d19]/60">
          <div className="text-xs font-bold text-amber-400 mb-2 flex items-center gap-1.5">
            <Paperclip className="w-3.5 h-3.5" />
            Adjuntos ({message.attachments.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {message.attachments.map((att, idx) => (
              <a
                key={`${att.url}-${idx}`}
                href={att.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-[#121b2d] hover:bg-[#1e2a42] border border-[#1e2a42] text-xs font-semibold text-cyan-300 transition flex items-center gap-1.5"
              >
                <Paperclip className="w-3 h-3" />
                <span>{att.filename}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Previous messages in thread */}
      {otherThreadMessages.length > 0 && (
        <div className="p-4 border-t border-[#1e2a42] bg-[#070d19]/40 space-y-2">
          <div className="text-xs font-bold text-slate-300">
            Historial del hilo ({otherThreadMessages.length})
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {otherThreadMessages.map((item) => (
              <div
                key={item._id}
                className="p-3 rounded-xl bg-[#121b2d]/70 border border-[#1e2a42] text-xs"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-slate-200 truncate">{item.from}</span>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    {format(new Date(item.createdAt), "dd MMM HH:mm", { locale: es })}
                  </span>
                </div>
                <p className="text-slate-400 line-clamp-2 whitespace-pre-wrap">
                  {item.bodyText || item.subject}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
