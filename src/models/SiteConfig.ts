import mongoose, { Schema, Document, models } from "mongoose";

export interface ICorporateAccount {
  id: string;
  email: string;
  name: string;
  role: string;
  color: string;
  isDefault: boolean;
  signature?: string;
}

export interface ISiteConfig extends Document {
  key: string;
  theme: {
    backgroundColor: string;
    textColor: string;
    cardBackgroundColor: string;
    cardBorderColor: string;
    buttonColor: string;
    buttonTextColor: string;
    buttonBorderRadius: "none" | "rounded" | "rounded-xl" | "rounded-full";
    accentColor: string;
    fontSizeScale: "normal" | "large" | "xlarge";
  };
  sections: {
    hero: {
      statusBadge: string;
      title: string;
      titleHighlight: string;
      subtitle: string;
      avatarUrl?: string;
      avatarInitials?: string;
      profileName?: string;
      profileRole?: string;
      profileBio?: string;
      primaryCtaText: string;
      primaryCtaUrl: string;
      secondaryCtaText: string;
      secondaryCtaUrl: string;
    };
    services: {
      title: string;
      subtitle: string;
      items: Array<{
        icon: string;
        badge: string;
        priceTag?: string;
        title: string;
        description: string;
        benefits: string[];
      }>;
    };
    coursesAndBooks: {
      title: string;
      subtitle: string;
    };
    contact: {
      title: string;
      subtitle: string;
      whatsappNumber: string;
      email: string;
      location: string;
      telegramWebhookUrl?: string;
      discordWebhookUrl?: string;
      resendApiKey?: string;
      corporateSenderName?: string;
      corporateSenderEmail?: string;
      corporateReplyToEmail?: string;
      adminNotifyEmails?: string[];
      corporateAccounts?: ICorporateAccount[];
    };
    developerStatus?: {
      isManualOverride: boolean;
      project: string;
      cleanRepoName: string;
      activity: string;
      branch: string;
      url?: string;
      updatedAt?: Date;
    };
  };
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    keywords?: string[];
    ogImage?: string;
  };
  geminiApiKey?: string;
  updatedAt: Date;
}

const SiteConfigSchema: Schema = new Schema({
  key: { type: String, required: true, unique: true, default: "main_config" },
  theme: {
    backgroundColor: { type: String, default: "#0a1120" },
    textColor: { type: String, default: "#ffffff" },
    cardBackgroundColor: { type: String, default: "#121b2d" },
    cardBorderColor: { type: String, default: "#1e2a42" },
    buttonColor: { type: String, default: "#fbbf24" },
    buttonTextColor: { type: String, default: "#0a1120" },
    buttonBorderRadius: { type: String, default: "rounded-xl" },
    accentColor: { type: String, default: "#fbbf24" },
    fontSizeScale: { type: String, default: "normal" },
  },
  sections: {
    hero: {
      statusBadge: { type: String, default: "Disponible para Sitios Web, Apps Android y Cursos" },
      title: { type: String, default: "Páginas Web, Apps Android y SEO" },
      titleHighlight: { type: String, default: "sin complicaciones" },
      subtitle: {
        type: String,
        default:
          "Hola, soy Alonso Ríos. Ayudo a personas y negocios a crear sitios web profesionales, recuperar páginas caídas y aprender programación.",
      },
      avatarUrl: { type: String, default: "" },
      avatarInitials: { type: String, default: "AR" },
      profileName: { type: String, default: "Alonso Ríos" },
      profileRole: { type: String, default: "Desarrollador Web, Android & Creador de Contenido" },
      profileBio: { type: String, default: "Resolver problemas técnicos complejos en lenguaje amigable y sin enredos." },
      primaryCtaText: { type: String, default: "Ver Servicios y Precios" },
      primaryCtaUrl: { type: String, default: "#servicios" },
      secondaryCtaText: { type: String, default: "Hablar por WhatsApp" },
      secondaryCtaUrl: { type: String, default: "https://wa.me/584129912840" },
    },
    services: {
      title: { type: String, default: "Servicios Principales" },
      subtitle: { type: String, default: "Soluciones transparentes y eficientes para tu negocio." },
      items: [
        {
          icon: { type: String, default: "Globe" },
          badge: { type: String, default: "Páginas Web" },
          priceTag: { type: String, default: "" },
          title: { type: String, default: "Creación y Diseño de Sitios Web" },
          description: { type: String, default: "Sitios profesionales, ultrarrápidos y adaptados a cualquier dispositivo." },
          benefits: [{ type: String }],
        },
      ],
    },
    coursesAndBooks: {
      title: { type: String, default: "Mis Libros y Cursos de Aprendizaje" },
      subtitle: { type: String, default: "Material educativo en lenguaje sencillo y paso a paso." },
    },
    contact: {
      title: { type: String, default: "Contacto Directo" },
      subtitle: { type: String, default: "Respuestas en menos de 24 horas." },
      whatsappNumber: { type: String, default: "+584129912840" },
      email: { type: String, default: "iirockalonso@gmail.com" },
      location: { type: String, default: "Chile • Proyectos Internacionales" },
      telegramWebhookUrl: { type: String, default: "" },
      discordWebhookUrl: { type: String, default: "" },
      resendApiKey: { type: String, default: "" },
      corporateSenderName: { type: String, default: "Alonso Ríos" },
      corporateSenderEmail: { type: String, default: "contact@alonsorios.dev" },
      corporateReplyToEmail: { type: String, default: "contact@alonsorios.dev" },
      adminNotifyEmails: [{ type: String }],
      corporateAccounts: [
        {
          id: { type: String, required: true },
          email: { type: String, required: true },
          name: { type: String, required: true },
          role: { type: String, default: "General" },
          color: { type: String, default: "#fbbf24" },
          isDefault: { type: Boolean, default: false },
          signature: { type: String, default: "" },
        },
      ],
    },
    developerStatus: {
      isManualOverride: { type: Boolean, default: false },
      project: { type: String, default: "alonsorios.dev" },
      cleanRepoName: { type: String, default: "alonsorios.dev" },
      activity: { type: String, default: "Detección de telemetría de desarrollo en vivo y monitor de roadmap" },
      branch: { type: String, default: "main" },
      url: { type: String, default: "https://github.com/mrgab0/alonsoriosdev" },
      updatedAt: { type: Date, default: Date.now },
    },
  },
  seo: {
    metaTitle: { type: String, default: "Alonso Ríos | Páginas Web, Apps Android, SEO & Cursos" },
    metaDescription: {
      type: String,
      default:
        "Desarrollo sitios web profesionales, aplicaciones móviles Android, recupero páginas caídas o infectadas y enseño a programar con libros y cursos en español claro.",
    },
    keywords: [{ type: String }],
    ogImage: { type: String, default: "" },
  },
  geminiApiKey: { type: String, default: "" },
  updatedAt: { type: Date, default: Date.now },
});

if (mongoose.models.SiteConfig) {
  delete mongoose.models.SiteConfig;
}

export default mongoose.model<ISiteConfig>("SiteConfig", SiteConfigSchema);
