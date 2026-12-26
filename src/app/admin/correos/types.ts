export type MailFolder = "inbox" | "sent" | "drafts" | "starred" | "trash" | "all";

export type EmailStatus =
  | "sent"
  | "delivered"
  | "bounced"
  | "received"
  | "failed"
  | "draft";

export interface EmailAttachment {
  filename: string;
  url: string;
  size?: number;
  mimeType?: string;
}

export interface EmailMessageItem {
  _id: string;
  direction: "inbound" | "outbound";
  type:
    | "contact_form"
    | "direct_email"
    | "quote"
    | "project_update"
    | "marketing_campaign"
    | "incoming_reply"
    | "general";
  from: string;
  mailboxEmail: string;
  to: string[];
  cc?: string[];
  bcc?: string[];
  replyTo?: string;
  subject: string;
  bodyText?: string;
  bodyHtml: string;
  status: EmailStatus;
  deliveryStatus?: string;
  lastEventAt?: string | null;
  openedAt?: string | null;
  isRead: boolean;
  isStarred: boolean;
  isDeleted: boolean;
  deletedAt?: string | null;
  threadId?: string;
  inReplyTo?: string;
  messageIdHeader?: string;
  resendMessageId?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  attachments?: EmailAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface CorporateAccountItem {
  id: string;
  email: string;
  name: string;
  role: string;
  color: string;
  isDefault: boolean;
  signature?: string;
  unreadCount?: number;
}

export interface EmailCounts {
  unreadInbox: number;
  inbox: number;
  sent: number;
  drafts: number;
  starred: number;
  trash: number;
}

export interface EmailSettingsData {
  corporateSenderName: string;
  corporateSenderEmail: string;
  corporateReplyToEmail: string;
  adminNotifyEmails: string[];
  hasApiKey: boolean;
  hasWebhookSecret: boolean;
  webhookUrl: string;
  accounts: CorporateAccountItem[];
}

export interface EmailQuickTemplate {
  id: string;
  name: string;
  type: EmailMessageItem["type"];
  subject: string;
  bodyText: string;
}

export const EMAIL_QUICK_TEMPLATES: EmailQuickTemplate[] = [
  {
    id: "web_quote",
    name: "Web Project Proposal",
    type: "quote",
    subject: "Proposal for your Website — alonsorios.dev",
    bodyText: `Hi there,

Thank you for reaching out! Based on what you shared, I can build a fast, mobile-first, SEO-ready website tailored to your goals.

Scope & Timeline:
- Estimated effort: 40 hrs ($19/hr — $760 USD)
- Delivery: 7 to 14 business days
- Includes responsive design, WhatsApp/contact integration, and Core Web Vitals optimization.

Would you like to jump on a quick chat to finalize the details?`,
  },
  {
    id: "android_app",
    name: "Android App Estimate",
    type: "quote",
    subject: "Android App Development Estimate — alonsorios.dev",
    bodyText: `Hi there,

Thanks for sharing your app idea. I specialize in native Android development (Kotlin / Jetpack Compose) and Google Play Store publishing.

Estimated starting scope:
- 60 hrs ($19/hr — $1,140 USD)
- Clean architecture, offline resilience, and Play Store release preparation.

Reply with your main features or screens and I'll send a clear milestone plan.`,
  },
  {
    id: "seo_speed_fix",
    name: "SEO & Speed Rescue",
    type: "quote",
    subject: "Website Recovery & Speed Optimization — alonsorios.dev",
    bodyText: `Hi there,

I reviewed your request regarding site speed / recovery. My Urgent Rescue package starts at $190 USD (10 hrs x $19/hr) and covers:
- Malware / downtime diagnostics and recovery
- Core Web Vitals & PageSpeed tuning
- Technical SEO (robots.txt, sitemap, indexing checks)

Let me know the URL and I can start right away.`,
  },
  {
    id: "project_update",
    name: "Project Status Update",
    type: "project_update",
    subject: "Quick update on your project — alonsorios.dev",
    bodyText: `Hi there,

Here is a quick status update on your project:
- Completed: ...
- Next steps: ...
- Preview link: https://alonsorios.dev

Please reply here if you have any feedback or questions!`,
  },
  {
    id: "welcome_client",
    name: "Welcome Onboarding",
    type: "direct_email",
    subject: "Welcome aboard! — alonsorios.dev",
    bodyText: `Welcome aboard!

I'm excited to start working together. To kick things off smoothly, please share:
1. Logo / brand assets (if available)
2. Reference websites or apps you like
3. Domain / hosting access or preferred launch date

You can reply directly to this email anytime.`,
  },
];
