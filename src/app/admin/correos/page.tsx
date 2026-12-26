import EmailCenterClient from "./EmailCenterClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Centro de Correos | Admin alonsorios.dev",
  description: "Webmail corporativo con Resend para enviar, recibir y responder correos de alonsorios.dev.",
};

export default function AdminCorreosPage() {
  return <EmailCenterClient />;
}
