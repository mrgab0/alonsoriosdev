import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import Contact from "@/models/Contact";
import EmailMessage from "@/models/EmailMessage";
import { formatSender, getCorporateEmailConfig, plainTextToHtml } from "@/lib/emailCenter";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, phone, serviceType, message } = body;

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Nombre, email y mensaje son obligatorios." },
        { status: 400 }
      );
    }

    // Connect DB (if URI provided, otherwise handle gracefully for initial dev)
    try {
      await connectToDatabase();
      const newContact = await Contact.create({
        name,
        email,
        phone,
        serviceType: serviceType || "General",
        message,
      });

      // Registrar copia en la bandeja de entrada de /admin/correos (no bloqueante)
      try {
        const emailCfg = await getCorporateEmailConfig();
        const targetMailbox = emailCfg.senderEmail || "contact@alonsorios.dev";
        const bodyText = `Service: ${serviceType || "General"}\nPhone/WhatsApp: ${phone || "N/A"}\n\n${message}`;
        const logged = await EmailMessage.create({
          direction: "inbound",
          type: "contact_form",
          from: formatSender(name, email),
          mailboxEmail: targetMailbox,
          to: [targetMailbox],
          replyTo: email,
          subject: `[Contact Form] ${serviceType || "General"} — ${name}`,
          bodyText,
          bodyHtml: plainTextToHtml(bodyText),
          status: "received",
          isRead: false,
          isStarred: false,
          isDeleted: false,
          contactName: name,
          contactEmail: email.trim().toLowerCase(),
          contactPhone: phone || undefined,
          metadata: { contactId: String(newContact._id), serviceType: serviceType || "General" },
        });
        await EmailMessage.findByIdAndUpdate(logged._id, {
          $set: { threadId: String(logged._id) },
        });
      } catch (inboxErr) {
        console.warn("No se pudo registrar copia en EmailMessage:", inboxErr);
      }

      return NextResponse.json(
        { success: true, message: "Mensaje guardado correctamente.", data: newContact },
        { status: 201 }
      );
    } catch (dbError) {
      console.warn("MongoDB connection offline or fallback active:", dbError);
      // Fallback response for dev mode if DB is not configured locally yet
      return NextResponse.json(
        {
          success: true,
          message: "Mensaje recibido correctamente (Modo Vista Previa activado). Te responderé lo antes posible por WhatsApp o Correo.",
        },
        { status: 200 }
      );
    }
  } catch (error) {
    console.error("API Contact Error:", error);
    return NextResponse.json(
      { error: "Ocurrió un error al procesar el envío." },
      { status: 500 }
    );
  }
}
