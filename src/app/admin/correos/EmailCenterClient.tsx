"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  FileEdit,
  Inbox,
  Loader2,
  Mail,
  MailOpen,
  Megaphone,
  Paperclip,
  PenSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import EmailMessageViewer from "./EmailMessageViewer";
import EmailComposerModal, { type ComposerInitialState } from "./EmailComposerModal";
import type {
  CorporateAccountItem,
  EmailCounts,
  EmailMessageItem,
  EmailSettingsData,
  MailFolder,
} from "./types";

const EMPTY_COUNTS: EmailCounts = {
  unreadInbox: 0,
  inbox: 0,
  sent: 0,
  drafts: 0,
  starred: 0,
  trash: 0,
};

function extractEmail(raw: string): string {
  const match = raw.match(/<([^>]+)>/);
  return (match ? match[1] : raw).trim().toLowerCase();
}

export default function EmailCenterClient() {
  const [view, setView] = useState<"mail" | "settings">("mail");
  const [folder, setFolder] = useState<MailFolder>("inbox");
  const [selectedAccount, setSelectedAccount] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [messages, setMessages] = useState<EmailMessageItem[]>([]);
  const [counts, setCounts] = useState<EmailCounts>(EMPTY_COUNTS);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeMessage, setActiveMessage] = useState<EmailMessageItem | null>(null);
  const [threadMessages, setThreadMessages] = useState<EmailMessageItem[]>([]);
  const [composer, setComposer] = useState<ComposerInitialState | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [settings, setSettings] = useState<EmailSettingsData>({
    corporateSenderName: "Alonso Ríos",
    corporateSenderEmail: "contact@alonsorios.dev",
    corporateReplyToEmail: "contact@alonsorios.dev",
    adminNotifyEmails: [],
    hasApiKey: false,
    hasWebhookSecret: false,
    webhookUrl: "https://alonsorios.dev/api/webhooks/resend",
    accounts: [
      {
        id: "contact",
        email: "contact@alonsorios.dev",
        name: "Alonso Ríos",
        role: "General & Client Support",
        color: "#fbbf24",
        isDefault: true,
        signature: "Alonso Ríos • Full-Stack Web & Android Engineer — alonsorios.dev",
        unreadCount: 0,
      },
      {
        id: "sales",
        email: "sales@alonsorios.dev",
        name: "Sales & Proposals",
        role: "Quotes & Partnerships",
        color: "#10b981",
        isDefault: false,
        signature: "Sales & Proposals • alonsorios.dev",
        unreadCount: 0,
      },
      {
        id: "notifications",
        email: "notifications@alonsorios.dev",
        name: "System Notifications",
        role: "Automated Updates & Alerts",
        color: "#38bdf8",
        isDefault: false,
        signature: "Automated Notification • alonsorios.dev",
        unreadCount: 0,
      },
    ],
  });
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [adminEmailsInput, setAdminEmailsInput] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const notify = useCallback((type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/correos/settings");
      const json = await res.json();
      if (json.data) {
        setSettings(json.data);
        setAdminEmailsInput((json.data.adminNotifyEmails || []).join(", "));
      }
    } catch {
      // Keep default state gracefully
    }
  }, []);

  const loadEmails = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        folder,
        accountEmail: selectedAccount,
      });
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      const res = await fetch(`/api/admin/correos?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setMessages(json.data || []);
        if (json.counts) setCounts(json.counts);
      } else {
        notify("err", json.error || "Error cargando correos");
      }
    } catch {
      notify("err", "Error de conexión al cargar bandeja");
    } finally {
      setLoading(false);
    }
  }, [folder, selectedAccount, searchQuery, notify]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    loadEmails();
    setSelectedIds([]);
  }, [loadEmails]);

  const openMessage = async (msg: EmailMessageItem) => {
    setActiveMessage(msg);
    setThreadMessages([]);

    if (!msg.isRead && msg.direction === "inbound") {
      setMessages((prev) =>
        prev.map((item) => (item._id === msg._id ? { ...item, isRead: true } : item))
      );
      setCounts((prev) => ({
        ...prev,
        unreadInbox: Math.max(0, prev.unreadInbox - 1),
      }));
      fetch("/api/admin/correos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: msg._id, action: "markRead" }),
      })
        .then(() => loadSettings())
        .catch(() => {});
    }

    if (msg.threadId) {
      try {
        const res = await fetch(
          `/api/admin/correos?threadId=${encodeURIComponent(msg.threadId)}`
        );
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setThreadMessages(json.data);
        }
      } catch {
        // Non-blocking
      }
    }
  };

  const runPatchAction = async (
    ids: string[],
    action: "markRead" | "markUnread" | "star" | "unstar" | "trash" | "restore" | "deletePermanent"
  ) => {
    if (ids.length === 0) return;
    if (action === "deletePermanent" && !confirm("¿Eliminar permanentemente los correos seleccionados?")) {
      return;
    }
    try {
      const res = await fetch("/api/admin/correos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, action }),
      });
      if (res.ok) {
        if (
          activeMessage &&
          ids.includes(activeMessage._id) &&
          (action === "trash" || action === "restore" || action === "deletePermanent")
        ) {
          setActiveMessage(null);
        }
        setSelectedIds([]);
        await Promise.all([loadEmails(), loadSettings()]);
      }
    } catch {
      notify("err", "No se pudo actualizar el correo");
    }
  };

  const handleReply = (msg: EmailMessageItem) => {
    const recipient = msg.direction === "inbound" ? msg.replyTo || extractEmail(msg.from) : msg.to.join(", ");
    const replySubject = /^re:/i.test(msg.subject) ? msg.subject : `Re: ${msg.subject}`;
    const quoteDate = msg.createdAt
      ? format(new Date(msg.createdAt), "dd MMM yyyy HH:mm", { locale: es })
      : "";
    const quotedText = `\n\n--- On ${quoteDate}, ${msg.from} wrote ---\n${msg.bodyText || ""}`;
    setComposer({
      accountEmail: msg.mailboxEmail,
      to: recipient,
      subject: replySubject,
      bodyText: quotedText,
      type: "direct_email",
      threadId: msg.threadId || msg._id,
      inReplyTo: msg.messageIdHeader || msg.resendMessageId,
    });
  };

  const handleForward = (msg: EmailMessageItem) => {
    const fwdSubject = /^fwd:/i.test(msg.subject) ? msg.subject : `Fwd: ${msg.subject}`;
    const fwdBody = `\n\n--- Forwarded message ---\nFrom: ${msg.from}\nTo: ${msg.to.join(", ")}\nSubject: ${msg.subject}\n\n${msg.bodyText || ""}`;
    setComposer({
      accountEmail: msg.mailboxEmail,
      to: "",
      subject: fwdSubject,
      bodyText: fwdBody,
      type: "direct_email",
      attachments: msg.attachments || [],
    });
  };

  const handleEditDraft = (msg: EmailMessageItem) => {
    setComposer({
      draftId: msg._id,
      accountEmail: msg.mailboxEmail,
      to: msg.to.join(", "),
      cc: (msg.cc || []).join(", "),
      bcc: (msg.bcc || []).join(", "),
      subject: msg.subject === "(No subject)" ? "" : msg.subject,
      bodyText: msg.bodyText || "",
      type: msg.type,
      threadId: msg.threadId,
      inReplyTo: msg.inReplyTo,
      attachments: msg.attachments || [],
    });
  };

  const handleAddAccount = () => {
    const id = `acct-${Date.now()}`;
    setSettings((prev) => ({
      ...prev,
      accounts: [
        ...prev.accounts,
        {
          id,
          email: "",
          name: "",
          role: "General",
          color: "#fbbf24",
          isDefault: prev.accounts.length === 0,
          signature: "Alonso Ríos • alonsorios.dev",
          unreadCount: 0,
        },
      ],
    }));
  };

  const updateAccountField = (
    idx: number,
    patch: Partial<CorporateAccountItem>
  ) => {
    setSettings((prev) => ({
      ...prev,
      accounts: prev.accounts.map((acc, i) => {
        if (patch.isDefault && i !== idx) return { ...acc, isDefault: false };
        return i === idx ? { ...acc, ...patch } : acc;
      }),
    }));
  };

  const removeAccount = (idx: number) => {
    if (settings.accounts.length <= 1) {
      notify("err", "Debes conservar al menos una cuenta.");
      return;
    }
    setSettings((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((_, i) => i !== idx),
    }));
  };

  const saveSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/correos/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          corporateSenderName: settings.corporateSenderName,
          corporateSenderEmail: settings.corporateSenderEmail,
          corporateReplyToEmail: settings.corporateReplyToEmail,
          adminNotifyEmails: adminEmailsInput,
          resendApiKey: apiKeyInput.trim() || undefined,
          corporateAccounts: settings.accounts,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        notify("err", json.error || "Error guardando ajustes");
      } else {
        setApiKeyInput("");
        notify("ok", "Configuración y cuentas guardadas.");
        await loadSettings();
      }
    } catch {
      notify("err", "Error de red al guardar ajustes");
    } finally {
      setSavingSettings(false);
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify("ok", `${label} copiado.`);
    } catch {
      notify("err", "No se pudo copiar.");
    }
  };

  const folderItems: Array<{
    key: MailFolder;
    label: string;
    icon: React.ReactNode;
    count: number;
  }> = [
    { key: "inbox", label: "Recibidos", icon: <Inbox className="w-4 h-4" />, count: counts.unreadInbox },
    { key: "starred", label: "Destacados", icon: <Star className="w-4 h-4" />, count: counts.starred },
    { key: "sent", label: "Enviados", icon: <Send className="w-4 h-4" />, count: counts.sent },
    { key: "drafts", label: "Borradores", icon: <FileEdit className="w-4 h-4" />, count: counts.drafts },
    { key: "trash", label: "Papelera", icon: <Trash2 className="w-4 h-4" />, count: counts.trash },
  ];

  const allSelected = messages.length > 0 && selectedIds.length === messages.length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#121b2d] border border-[#1e2a42] rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-cyan-400">
            Resend Webmail • Inbound &amp; Outbound
          </span>
          <h2 className="text-2xl font-black text-white mt-0.5 flex items-center gap-2.5">
            <Mail className="w-6 h-6 text-amber-400" />
            Centro de Correos
          </h2>
          <p className="text-xs text-slate-300 font-semibold mt-1">
            Envía, recibe y responde correos corporativos de alonsorios.dev en un solo lugar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setComposer({ accountEmail: selectedAccount !== "all" ? selectedAccount : undefined })}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#070d19] text-xs font-black flex items-center gap-2 shadow-lg shadow-amber-500/20 transition"
          >
            <PenSquare className="w-4 h-4" />
            Redactar
          </button>

          <button
            type="button"
            onClick={() => setView(view === "settings" ? "mail" : "settings")}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border flex items-center gap-2 transition ${
              view === "settings"
                ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300"
                : "bg-[#0a1120] hover:bg-[#1e2a42] border-[#1e2a42] text-white"
            }`}
          >
            <Settings className="w-4 h-4" />
            {view === "settings" ? "Ver Bandeja" : "Cuentas & DNS"}
          </button>

          <Link
            href="/admin/campaigns"
            className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-2 transition"
          >
            <Megaphone className="w-4 h-4" />
            Email Marketing
          </Link>
        </div>
      </div>

      {toast && (
        <div
          className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border ${
            toast.type === "ok"
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
              : "bg-rose-500/15 border-rose-500/30 text-rose-300"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      {view === "settings" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Corporate Accounts */}
          <div className="lg:col-span-7 bg-[#121b2d] border border-[#1e2a42] rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-black text-white">Buzones Corporativos (@alonsorios.dev)</h3>
              <button
                type="button"
                onClick={handleAddAccount}
                className="px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar cuenta
              </button>
            </div>

            <div className="space-y-3">
              {settings.accounts.map((acc, idx) => (
                <div
                  key={`${acc.id}-${idx}`}
                  className="p-4 rounded-2xl bg-[#0a1120] border border-[#1e2a42] space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 block mb-1">
                        Nombre visible
                      </label>
                      <input
                        type="text"
                        value={acc.name}
                        onChange={(e) => updateAccountField(idx, { name: e.target.value })}
                        placeholder="Alonso Ríos"
                        className="w-full bg-[#121b2d] border border-[#1e2a42] rounded-lg px-3 py-2 text-xs text-white font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 block mb-1">
                        Correo
                      </label>
                      <input
                        type="email"
                        value={acc.email}
                        onChange={(e) => updateAccountField(idx, { email: e.target.value })}
                        placeholder="contact@alonsorios.dev"
                        className="w-full bg-[#121b2d] border border-[#1e2a42] rounded-lg px-3 py-2 text-xs text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-400 block mb-1">
                        Rol / Etiqueta
                      </label>
                      <input
                        type="text"
                        value={acc.role}
                        onChange={(e) => updateAccountField(idx, { role: e.target.value })}
                        placeholder="General & Support"
                        className="w-full bg-[#121b2d] border border-[#1e2a42] rounded-lg px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <input
                        type="color"
                        value={acc.color || "#fbbf24"}
                        onChange={(e) => updateAccountField(idx, { color: e.target.value })}
                        className="h-9 w-12 rounded-lg bg-[#121b2d] border border-[#1e2a42] p-1 cursor-pointer"
                        title="Color identificador"
                      />
                      <label className="flex items-center gap-1.5 text-xs text-slate-200 font-bold cursor-pointer pb-2">
                        <input
                          type="radio"
                          name="defaultAccount"
                          checked={acc.isDefault}
                          onChange={() => updateAccountField(idx, { isDefault: true })}
                          className="accent-amber-400"
                        />
                        Principal
                      </label>
                      <button
                        type="button"
                        onClick={() => removeAccount(idx)}
                        className="ml-auto p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 transition"
                        title="Quitar cuenta"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-400 block mb-1">
                      Firma automática
                    </label>
                    <input
                      type="text"
                      value={acc.signature || ""}
                      onChange={(e) => updateAccountField(idx, { signature: e.target.value })}
                      className="w-full bg-[#121b2d] border border-[#1e2a42] rounded-lg px-3 py-2 text-xs text-slate-200"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Resend API & Webhook Guide */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#121b2d] border border-[#1e2a42] rounded-3xl p-6 space-y-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                Resend API &amp; Webhook
              </h3>

              <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                <span
                  className={`px-2.5 py-1 rounded-full border ${
                    settings.hasApiKey
                      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                      : "bg-amber-500/15 border-amber-500/30 text-amber-300"
                  }`}
                >
                  API Key: {settings.hasApiKey ? "Configurada" : "Falta configurar"}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full border ${
                    settings.hasWebhookSecret
                      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                      : "bg-amber-500/15 border-amber-500/30 text-amber-300"
                  }`}
                >
                  Svix Secret: {settings.hasWebhookSecret ? "Activo" : "Pendiente"}
                </span>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">
                  Actualizar RESEND_API_KEY (opcional; nunca se muestra al cliente)
                </label>
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder={settings.hasApiKey ? "•••••••• (guardada)" : "re_..."}
                  className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-2 text-xs text-white font-mono"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">
                  Correos admin para notificaciones (separados por coma)
                </label>
                <input
                  type="text"
                  value={adminEmailsInput}
                  onChange={(e) => setAdminEmailsInput(e.target.value)}
                  placeholder="contact@alonsorios.dev, you@gmail.com"
                  className="w-full bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <button
                type="button"
                disabled={savingSettings}
                onClick={saveSettings}
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#070d19] text-xs font-black flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
                Guardar configuración
              </button>
            </div>

            <div className="bg-[#121b2d] border border-[#1e2a42] rounded-3xl p-6 space-y-3 text-xs text-slate-300">
              <h4 className="font-black text-white text-sm">Conectar recepción de correos (Inbound)</h4>
              <p>
                1. En Resend → <strong>Domains</strong>, verifica <code className="text-amber-300">alonsorios.dev</code> (SPF/DKIM) y habilita <strong>Receiving (MX)</strong>.
              </p>
              <p>
                2. En Resend → <strong>Webhooks</strong>, agrega esta URL para <code className="text-cyan-300">email.received</code>, <code className="text-cyan-300">email.delivered</code>, <code className="text-cyan-300">email.bounced</code> y <code className="text-cyan-300">email.opened</code>:
              </p>
              <div className="flex items-center gap-2 bg-[#0a1120] border border-[#1e2a42] rounded-xl p-2.5">
                <code className="text-[11px] text-amber-300 break-all flex-1">
                  {settings.webhookUrl}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(settings.webhookUrl, "Webhook URL")}
                  className="p-1.5 rounded-lg bg-[#121b2d] hover:bg-[#1e2a42] text-white shrink-0"
                  title="Copiar URL"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              <p>
                3. Copia el <strong>Signing Secret</strong> (<code className="text-amber-300">whsec_...</code>) en Vercel como variable <code className="text-cyan-300">RESEND_WEBHOOK_SECRET</code>.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Sidebar: Accounts & Folders */}
          <aside className="lg:col-span-3 space-y-4">
            <div className="bg-[#121b2d] border border-[#1e2a42] rounded-2xl p-3 space-y-1">
              <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                Carpetas
              </div>
              {folderItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setFolder(item.key);
                    setActiveMessage(null);
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition ${
                    folder === item.key
                      ? "bg-amber-400/15 text-amber-300 border border-amber-400/30"
                      : "text-slate-200 hover:bg-[#1e2a42]/60 border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.count > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        item.key === "inbox"
                          ? "bg-amber-400 text-[#070d19]"
                          : "bg-slate-700 text-slate-200"
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="bg-[#121b2d] border border-[#1e2a42] rounded-2xl p-3 space-y-1">
              <div className="px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                Buzones
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedAccount("all");
                  setActiveMessage(null);
                }}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition ${
                  selectedAccount === "all"
                    ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                    : "text-slate-200 hover:bg-[#1e2a42]/60 border border-transparent"
                }`}
              >
                <span>Todos los buzones</span>
              </button>
              {settings.accounts.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setSelectedAccount(acc.email);
                    setActiveMessage(null);
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition ${
                    selectedAccount === acc.email
                      ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                      : "text-slate-200 hover:bg-[#1e2a42]/60 border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: acc.color || "#fbbf24" }}
                    />
                    <span className="truncate">{acc.email}</span>
                  </span>
                  {(acc.unreadCount || 0) > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-[#070d19] shrink-0">
                      {acc.unreadCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </aside>

          {/* Main Area: List or Viewer */}
          <section className="lg:col-span-9 min-h-[540px]">
            {activeMessage ? (
              <EmailMessageViewer
                message={activeMessage}
                thread={threadMessages}
                folder={folder}
                onBack={() => setActiveMessage(null)}
                onReply={handleReply}
                onForward={handleForward}
                onToggleStar={(m) =>
                  runPatchAction([m._id], m.isStarred ? "unstar" : "star")
                }
                onToggleRead={(m) =>
                  runPatchAction([m._id], m.isRead ? "markUnread" : "markRead")
                }
                onTrash={(m) => runPatchAction([m._id], "trash")}
                onRestore={(m) => runPatchAction([m._id], "restore")}
                onDeletePermanent={(m) => runPatchAction([m._id], "deletePermanent")}
                onEditDraft={handleEditDraft}
              />
            ) : (
              <div className="bg-[#121b2d] border border-[#1e2a42] rounded-2xl overflow-hidden">
                {/* Search & Bulk Actions */}
                <div className="p-3 border-b border-[#1e2a42] bg-[#0b1325] flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? messages.map((m) => m._id) : [])
                    }
                    className="accent-amber-400 w-4 h-4 ml-1"
                    title="Seleccionar todos"
                  />

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setSearchQuery(search);
                    }}
                    className="flex-1 min-w-[180px] flex items-center gap-2 bg-[#0a1120] border border-[#1e2a42] rounded-xl px-3 py-1.5"
                  >
                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar por asunto, correo o nombre..."
                      className="w-full bg-transparent text-xs text-white focus:outline-none"
                    />
                  </form>

                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery(search);
                      loadEmails();
                      loadSettings();
                    }}
                    className="p-2 rounded-xl bg-[#0a1120] hover:bg-[#1e2a42] border border-[#1e2a42] text-slate-200 transition"
                    title="Actualizar"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                  </button>

                  {selectedIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => runPatchAction(selectedIds, "markRead")}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0a1120] hover:bg-[#1e2a42] border border-[#1e2a42] text-[11px] font-bold text-slate-200 flex items-center gap-1"
                      >
                        <MailOpen className="w-3.5 h-3.5" />
                        Leído
                      </button>
                      {folder === "trash" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => runPatchAction(selectedIds, "restore")}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-300 flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restaurar
                          </button>
                          <button
                            type="button"
                            onClick={() => runPatchAction(selectedIds, "deletePermanent")}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[11px] font-bold text-rose-300 flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Borrar definitivo
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => runPatchAction(selectedIds, "trash")}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[11px] font-bold text-rose-300 flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Papelera ({selectedIds.length})
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Email Rows */}
                {loading ? (
                  <div className="p-12 flex items-center justify-center gap-2 text-xs text-slate-300 font-bold">
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    Cargando mensajes...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <Mail className="w-8 h-8 text-slate-600 mx-auto" />
                    <p className="text-sm font-bold text-slate-300">
                      No hay correos en esta carpeta
                    </p>
                    <p className="text-xs text-slate-500">
                      Usa &ldquo;Redactar&rdquo; para enviar tu primer correo con Resend o verifica tu dominio en &ldquo;Cuentas &amp; DNS&rdquo;.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-[#1e2a42]">
                    {messages.map((msg) => {
                      const isChecked = selectedIds.includes(msg._id);
                      const displayWho =
                        msg.direction === "outbound"
                          ? `Para: ${msg.to.join(", ")}`
                          : msg.contactName || msg.from;
                      return (
                        <li
                          key={msg._id}
                          onClick={() => openMessage(msg)}
                          className={`px-4 py-3 flex items-center gap-3 cursor-pointer transition ${
                            !msg.isRead && msg.direction === "inbound"
                              ? "bg-amber-400/[0.06] hover:bg-amber-400/[0.11]"
                              : "hover:bg-white/[0.04]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked
                                  ? [...prev, msg._id]
                                  : prev.filter((id) => id !== msg._id)
                              )
                            }
                            className="accent-amber-400 w-4 h-4 shrink-0"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              runPatchAction([msg._id], msg.isStarred ? "unstar" : "star");
                            }}
                            className="shrink-0"
                            title="Destacar"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                msg.isStarred
                                  ? "text-amber-400 fill-amber-400"
                                  : "text-slate-600 hover:text-amber-300"
                              }`}
                            />
                          </button>

                          <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-3 items-center">
                            <div
                              className={`sm:col-span-3 truncate text-xs ${
                                !msg.isRead && msg.direction === "inbound"
                                  ? "font-black text-white"
                                  : "font-semibold text-slate-300"
                              }`}
                            >
                              {displayWho}
                            </div>

                            <div className="sm:col-span-7 flex items-center gap-2 min-w-0">
                              {msg.type === "contact_form" && (
                                <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold shrink-0">
                                  Web
                                </span>
                              )}
                              {msg.status === "draft" && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-700 text-slate-200 text-[10px] font-bold shrink-0">
                                  Draft
                                </span>
                              )}
                              <span
                                className={`truncate text-xs ${
                                  !msg.isRead && msg.direction === "inbound"
                                    ? "font-black text-white"
                                    : "font-semibold text-slate-200"
                                }`}
                              >
                                {msg.subject || "(No subject)"}
                              </span>
                              {msg.attachments && msg.attachments.length > 0 && (
                                <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              )}
                            </div>

                            <div className="sm:col-span-2 text-[11px] font-mono text-slate-400 sm:text-right shrink-0">
                              {msg.createdAt
                                ? format(new Date(msg.createdAt), "dd MMM", { locale: es })
                                : ""}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {composer && (
        <EmailComposerModal
          accounts={settings.accounts}
          initial={composer}
          onClose={() => setComposer(null)}
          onSent={async (message) => {
            setComposer(null);
            notify("ok", message);
            await Promise.all([loadEmails(), loadSettings()]);
          }}
        />
      )}
    </div>
  );
}
