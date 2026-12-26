"use client";

import React, { useState } from "react";
import {
  FileText,
  Loader2,
  Maximize2,
  Minimize2,
  Paperclip,
  Save,
  Send,
  Upload,
  X,
} from "lucide-react";
import {
  EMAIL_QUICK_TEMPLATES,
  type CorporateAccountItem,
  type EmailAttachment,
  type EmailMessageItem,
} from "./types";

export interface ComposerInitialState {
  draftId?: string;
  accountEmail?: string;
  to?: string;
  cc?: string;
  bcc?: string;
  subject?: string;
  bodyText?: string;
  type?: EmailMessageItem["type"];
  threadId?: string;
  inReplyTo?: string;
  attachments?: EmailAttachment[];
}

interface EmailComposerModalProps {
  accounts: CorporateAccountItem[];
  initial: ComposerInitialState;
  onClose: () => void;
  onSent: (message: string) => void;
}

export default function EmailComposerModal({
  accounts,
  initial,
  onClose,
  onSent,
}: EmailComposerModalProps) {
  const defaultAccount =
    initial.accountEmail ||
    accounts.find((a) => a.isDefault)?.email ||
    accounts[0]?.email ||
    "contact@alonsorios.dev";

  const [accountEmail, setAccountEmail] = useState(defaultAccount);
  const [to, setTo] = useState(initial.to || "");
  const [cc, setCc] = useState(initial.cc || "");
  const [bcc, setBcc] = useState(initial.bcc || "");
  const [showCcBcc, setShowCcBcc] = useState(Boolean(initial.cc || initial.bcc));
  const [subject, setSubject] = useState(initial.subject || "");
  const [bodyText, setBodyText] = useState(initial.bodyText || "");
  const [type, setType] = useState<EmailMessageItem["type"]>(initial.type || "direct_email");
  const [ctaText, setCtaText] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [includeSignature, setIncludeSignature] = useState(true);
  const [attachments, setAttachments] = useState<EmailAttachment[]>(initial.attachments || []);
  const [newAttachmentUrl, setNewAttachmentUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [error, setError] = useState("");
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);

  const handleApplyTemplate = (templateId: string) => {
    const found = EMAIL_QUICK_TEMPLATES.find((t) => t.id === templateId);
    if (!found) return;
    if (!subject.trim()) setSubject(found.subject);
    setBodyText(found.bodyText);
    setType(found.type);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
      const json = await res.json();
      if (!res.ok || !json.url) {
        setError(json.error || "No se pudo subir el archivo.");
      } else {
        setAttachments((prev) => [
          ...prev,
          { filename: file.name, url: json.url, size: file.size, mimeType: file.type },
        ]);
      }
    } catch {
      setError("Error de red al subir adjunto.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleAddAttachmentUrl = () => {
    const clean = newAttachmentUrl.trim();
    if (!clean.startsWith("https://") && !clean.startsWith("http://")) {
      setError("La URL del adjunto debe iniciar con https://");
      return;
    }
    const namePart = clean.split("/").pop()?.split("?")[0] || "attachment";
    setAttachments((prev) => [...prev, { filename: namePart, url: clean }]);
    setNewAttachmentUrl("");
    setError("");
  };

  const submitMail = async (action: "send" | "draft") => {
    setError("");
    if (action === "send") setSending(true);
    else setSavingDraft(true);

    try {
      const res = await fetch("/api/admin/correos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          draftId: initial.draftId,
          accountEmail,
          to,
          cc,
          bcc,
          subject,
          bodyText,
          type,
          threadId: initial.threadId,
          inReplyTo: initial.inReplyTo,
          ctaText: ctaText.trim() || undefined,
          ctaUrl: ctaUrl.trim() || undefined,
          includeSignature,
          attachments,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "No se pudo completar la operación.");
      } else {
        onSent(action === "draft" ? "Borrador guardado." : json.message || "Correo enviado.");
      }
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setSending(false);
      setSavingDraft(false);
    }
  };

  const containerClass = minimized
    ? "fixed bottom-4 right-4 z-50 w-72 bg-[#0b1325] border border-amber-400/40 rounded-2xl shadow-2xl overflow-hidden"
    : maximized
    ? "fixed inset-4 z-50 bg-[#0b1325] border border-[#1e2a42] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
    : "fixed bottom-4 right-4 z-50 w-[95vw] sm:w-[620px] max-h-[88vh] bg-[#0b1325] border border-[#1e2a42] rounded-2xl shadow-2xl flex flex-col overflow-hidden";

  return (
    <div className={containerClass}>
      {/* Header */}
      <div className="px-4 py-3 bg-[#070d19] border-b border-[#1e2a42] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Send className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-sm font-black text-white truncate">
            {subject ? subject : "Nuevo Correo"}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMinimized((m) => !m);
              if (!minimized) setMaximized(false);
            }}
            className="p-1.5 rounded-lg hover:bg-[#1e2a42] text-slate-300 transition"
            title={minimized ? "Restaurar" : "Minimizar"}
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          {!minimized && (
            <button
              type="button"
              onClick={() => setMaximized((m) => !m)}
              className="p-1.5 rounded-lg hover:bg-[#1e2a42] text-slate-300 transition"
              title={maximized ? "Tamaño normal" : "Maximizar"}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 transition"
            title="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
                {error}
              </div>
            )}

            {/* From + Template */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">
                  Enviar desde (From)
                </label>
                <select
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                  className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-2 text-xs text-white font-bold focus:border-amber-400 focus:outline-none"
                >
                  {accounts.map((acc) => (
                    <option key={acc.email} value={acc.email}>
                      {acc.name} &lt;{acc.email}&gt;
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1 flex items-center gap-1">
                  <FileText className="w-3 h-3 text-amber-400" />
                  Plantilla rápida
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    handleApplyTemplate(e.target.value);
                    e.target.value = "";
                  }}
                  className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-2 text-xs text-white font-bold focus:border-amber-400 focus:outline-none"
                >
                  <option value="">Elegir plantilla...</option>
                  {EMAIL_QUICK_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* To */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-400">
                  Para (separar varios con coma)
                </label>
                <button
                  type="button"
                  onClick={() => setShowCcBcc((v) => !v)}
                  className="text-[11px] font-bold text-amber-400 hover:underline"
                >
                  {showCcBcc ? "Ocultar CC/BCC" : "+ CC / BCC"}
                </button>
              </div>
              <input
                type="text"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="client@company.com"
                className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-2 text-xs text-white font-semibold focus:border-amber-400 focus:outline-none"
              />
            </div>

            {showCcBcc && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={cc}
                  onChange={(e) => setCc(e.target.value)}
                  placeholder="CC (opcional)"
                  className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={bcc}
                  onChange={(e) => setBcc(e.target.value)}
                  placeholder="BCC (opcional)"
                  className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            )}

            {/* Subject */}
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Asunto del correo"
              className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-2.5 text-sm text-white font-bold focus:border-amber-400 focus:outline-none"
            />

            {/* Body */}
            <textarea
              rows={maximized ? 14 : 8}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              placeholder="Escribe tu mensaje aquí..."
              className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl p-3 text-sm text-white leading-relaxed focus:border-amber-400 focus:outline-none resize-y"
            />

            {/* Optional CTA Button */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                placeholder="Botón CTA (opc. ej: View Proposal)"
                className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
              />
              <input
                type="text"
                value={ctaUrl}
                onChange={(e) => setCtaUrl(e.target.value)}
                placeholder="URL del botón (https://...)"
                className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Attachments */}
            <div className="space-y-2 p-3 rounded-xl bg-[#070d19]/60 border border-[#1e2a42]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-amber-400" />
                  Adjuntos
                </span>
                <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-[#121b2d] hover:bg-[#1e2a42] border border-[#1e2a42] text-[11px] font-bold text-amber-300 flex items-center gap-1.5 transition">
                  {uploading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Upload className="w-3 h-3" />
                  )}
                  Subir imagen
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    disabled={uploading}
                    onChange={handleFileUpload}
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAttachmentUrl}
                  onChange={(e) => setNewAttachmentUrl(e.target.value)}
                  placeholder="O pega URL pública HTTPS..."
                  className="flex-1 bg-[#0a1120] border border-[#1e2a42] rounded-lg px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddAttachmentUrl}
                  className="px-3 py-1.5 rounded-lg bg-[#121b2d] hover:bg-[#1e2a42] border border-[#1e2a42] text-xs font-bold text-white transition"
                >
                  Agregar
                </button>
              </div>
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {attachments.map((att, idx) => (
                    <span
                      key={`${att.url}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-[11px] text-cyan-200 font-semibold"
                    >
                      {att.filename}
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-slate-400 hover:text-rose-300"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={includeSignature}
                onChange={(e) => setIncludeSignature(e.target.checked)}
                className="accent-amber-400 w-4 h-4"
              />
              Incluir firma de la cuenta seleccionada
            </label>
          </div>

          {/* Footer actions */}
          <div className="px-4 py-3 bg-[#070d19] border-t border-[#1e2a42] flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={savingDraft || sending}
              onClick={() => submitMail("draft")}
              className="px-3.5 py-2 rounded-xl bg-[#121b2d] hover:bg-[#1e2a42] border border-[#1e2a42] text-xs font-bold text-slate-200 flex items-center gap-1.5 transition disabled:opacity-50"
            >
              {savingDraft ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Guardar borrador
            </button>

            <button
              type="button"
              disabled={sending || savingDraft}
              onClick={() => submitMail("send")}
              className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#070d19] text-xs font-black flex items-center gap-1.5 shadow-lg shadow-amber-500/20 transition disabled:opacity-50"
            >
              {sending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Enviar con Resend
            </button>
          </div>
        </>
      )}
    </div>
  );
}
