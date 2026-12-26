import mongoose, { Schema, Document, Model } from "mongoose";

export type EmailDirection = "inbound" | "outbound";

export type EmailMessageType =
  | "contact_form"
  | "direct_email"
  | "quote"
  | "project_update"
  | "marketing_campaign"
  | "incoming_reply"
  | "general";

export type EmailStatus =
  | "sent"
  | "delivered"
  | "bounced"
  | "received"
  | "failed"
  | "draft";

export interface IEmailAttachment {
  filename: string;
  url: string;
  size?: number;
  mimeType?: string;
}

export interface IEmailMessage extends Document {
  direction: EmailDirection;
  type: EmailMessageType;
  from: string;
  mailboxEmail: string;
  to: string[];
  cc: string[];
  bcc: string[];
  replyTo?: string;
  subject: string;
  bodyText: string;
  bodyHtml: string;
  status: EmailStatus;
  deliveryStatus?: string;
  lastEventAt?: Date | null;
  openedAt?: Date | null;
  isRead: boolean;
  isStarred: boolean;
  isDeleted: boolean;
  deletedAt?: Date | null;
  threadId?: string;
  inReplyTo?: string;
  messageIdHeader?: string;
  resendMessageId?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  attachments: IEmailAttachment[];
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const EmailAttachmentSchema = new Schema<IEmailAttachment>(
  {
    filename: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    size: { type: Number },
    mimeType: { type: String, trim: true },
  },
  { _id: false }
);

const EmailMessageSchema = new Schema<IEmailMessage>(
  {
    direction: {
      type: String,
      enum: ["inbound", "outbound"],
      required: true,
      default: "outbound",
    },
    type: {
      type: String,
      enum: [
        "contact_form",
        "direct_email",
        "quote",
        "project_update",
        "marketing_campaign",
        "incoming_reply",
        "general",
      ],
      default: "direct_email",
    },
    from: { type: String, required: true, trim: true },
    mailboxEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    to: { type: [String], required: true, default: [] },
    cc: { type: [String], default: [] },
    bcc: { type: [String], default: [] },
    replyTo: { type: String, trim: true },
    subject: { type: String, required: true, trim: true, default: "(Sin asunto)" },
    bodyText: { type: String, default: "" },
    bodyHtml: { type: String, default: "" },
    status: {
      type: String,
      enum: ["sent", "delivered", "bounced", "received", "failed", "draft"],
      default: "sent",
    },
    deliveryStatus: { type: String, trim: true },
    lastEventAt: { type: Date, default: null },
    openedAt: { type: Date, default: null },
    isRead: { type: Boolean, default: false },
    isStarred: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date, default: null },
    threadId: { type: String, trim: true, index: true },
    inReplyTo: { type: String, trim: true },
    messageIdHeader: { type: String, trim: true },
    resendMessageId: { type: String, trim: true, index: true },
    contactName: { type: String, trim: true },
    contactEmail: { type: String, trim: true, lowercase: true },
    contactPhone: { type: String, trim: true },
    attachments: { type: [EmailAttachmentSchema], default: [] },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

EmailMessageSchema.index({ createdAt: -1 });
EmailMessageSchema.index({ direction: 1, isRead: 1, isDeleted: 1 });
EmailMessageSchema.index({ status: 1, isDeleted: 1 });
EmailMessageSchema.index({ contactEmail: 1 });

const EmailMessage: Model<IEmailMessage> =
  (mongoose.models.EmailMessage as Model<IEmailMessage>) ||
  mongoose.model<IEmailMessage>("EmailMessage", EmailMessageSchema);

export { EmailMessage };
export default EmailMessage;
