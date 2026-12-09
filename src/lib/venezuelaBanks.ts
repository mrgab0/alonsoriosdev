export interface VenezuelaBank {
  code: string;
  name: string;
  shortName: string;
}

export const VENEZUELA_BANKS: VenezuelaBank[] = [
  { code: "0102", name: "Banco de Venezuela, S.A. Banco Universal", shortName: "Banco de Venezuela (BDV)" },
  { code: "0134", name: "Banesco Banco Universal, C.A.", shortName: "Banesco" },
  { code: "0105", name: "Banco Mercantil, C.A. Banco Universal", shortName: "Mercantil" },
  { code: "0108", name: "Banco Provincial, S.A. Banco Universal", shortName: "BBVA Provincial" },
  { code: "0172", name: "Bancamiga Banco Universal, C.A.", shortName: "Bancamiga" },
  { code: "0191", name: "Banco Nacional de Crédito, C.A. Banco Universal (BNC)", shortName: "BNC" },
  { code: "0151", name: "BFC Banco Fondo Común, C.A. Banco Universal", shortName: "BFC Fondo Común" },
  { code: "0114", name: "Bancaribe C.A. Banco Universal", shortName: "Bancaribe" },
  { code: "0163", name: "Banco del Tesoro, C.A. Banco Universal", shortName: "Banco del Tesoro" },
  { code: "0175", name: "Banco Digital de los Trabajadores (antes Bicentenario)", shortName: "BDT / Bicentenario" },
  { code: "0115", name: "Banco Exterior, C.A. Banco Universal", shortName: "Banco Exterior" },
  { code: "0174", name: "Banplus Banco Universal, C.A.", shortName: "Banplus" },
  { code: "0104", name: "Venezolano de Crédito, S.A. Banco Universal", shortName: "Venezolano de Crédito" },
  { code: "0156", name: "100% Banco, Banco Universal C.A.", shortName: "100% Banco" },
  { code: "0138", name: "Banco Plaza, Banco Universal", shortName: "Banco Plaza" },
  { code: "0157", name: "Delsur, Banco Universal C.A.", shortName: "Del Sur" },
  { code: "0168", name: "Bancrecer, S.A. Banco Microfinanciero", shortName: "Bancrecer" },
  { code: "0171", name: "Banco Activo, C.A. Banco Universal", shortName: "Banco Activo" },
  { code: "0128", name: "Banco Caroní, C.A. Banco Universal", shortName: "Banco Caroní" },
  { code: "0166", name: "Banco Agrícola de Venezuela, C.A.", shortName: "Banco Agrícola" },
  { code: "0137", name: "Banco Sofitasa, Banco Universal", shortName: "Sofitasa" },
  { code: "0177", name: "Banco de la Fuerza Armada Nacional Bolivariana (BANFANB)", shortName: "BANFANB" },
  { code: "0169", name: "R4, Banco Microfinanciero C.A. (antes Mi Banco)", shortName: "R4 / Mi Banco" },
];

export const VENEZUELA_PHONE_PREFIXES = ["0412", "0422", "0414", "0424", "0416", "0426"] as const;

export type PagoMovilPayloadFormat = "suiche7b_app" | "emvco_s7b" | "suiche7b_json" | "delimited" | "readable";

export interface PagoMovilData {
  bankCode: string;
  phone: string;
  docType: "V" | "E" | "J" | "G";
  docNumber: string;
  beneficiaryName: string;
  city?: string;
  amount?: string;
  concept?: string;
}

/**
 * Normaliza entradas de teléfono venezolano escritas o pegadas (ej. "+58 414-123.4567", "4141234567", "04141234567").
 * Devuelve solo dígitos, convirtiendo prefijo país 58 a 0 local, con tope de 11 dígitos.
 */
export function normalizeVenezuelanPhoneInput(raw: string): string {
  let digits = raw.replace(/[^0-9]/g, "");
  if (digits.startsWith("58") && digits.length > 10) {
    digits = "0" + digits.slice(2);
  }
  return digits.slice(0, 11);
}

/**
 * Calcula Checksum CRC-16/CCITT-FALSE (polinomio 0x1021, inicial 0xFFFF) requerido por EMVCo Tag 63.
 */
export function calculateCRC16CCITT(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function toAsciiUpper(value: string, maxLen: number, fallback = ""): string {
  const clean = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "")
    .trim()
    .toUpperCase()
    .slice(0, maxLen);
  return clean || fallback;
}

function buildTlv(tag: string, value: string): string {
  const len = value.length.toString().padStart(2, "0");
  return `${tag}${len}${value}`;
}

/**
 * Genera el payload de datos para el código QR de Pago Móvil.
 * Soporta EMVCo QR S7B (TLV + CRC-16/CCITT-FALSE), JSON, delimitado y texto legible.
 */
export function generatePagoMovilPayload(
  data: PagoMovilData,
  format: PagoMovilPayloadFormat = "emvco_s7b"
): string {
  const cleanPhone = normalizeVenezuelanPhoneInput(data.phone);
  const cleanDocNumber = data.docNumber.replace(/[^0-9]/g, "");
  const fullDoc = `${data.docType}${cleanDocNumber}`;
  const parsedAmount = data.amount ? parseFloat(data.amount) : 0;
  const hasAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;

  if (format === "emvco_s7b") {
    // Merchant Account Information (Tag 26) con sub-etiquetas TLV Suiche 7B
    const merchantInfo =
      buildTlv("00", "ve.com.suiche7b") +
      buildTlv("01", data.bankCode) +
      buildTlv("02", cleanPhone) +
      buildTlv("03", fullDoc);

    const merchantName = toAsciiUpper(data.beneficiaryName || "COMERCIO", 25, "COMERCIO");
    const merchantCity = toAsciiUpper(data.city || "CARACAS", 15, "CARACAS");

    let payload = "";
    payload += buildTlv("00", "01"); // Payload Format Indicator
    payload += buildTlv("01", hasAmount ? "12" : "11"); // 11 = Estático, 12 = Dinámico
    payload += buildTlv("26", merchantInfo); // Suiche 7B Merchant Account Information
    payload += buildTlv("52", "0000"); // Merchant Category Code
    payload += buildTlv("53", "928"); // ISO 4217 VES (Bolívar Digital)

    if (hasAmount) {
      payload += buildTlv("54", parsedAmount.toFixed(2));
    }

    payload += buildTlv("58", "VE"); // Country Code
    payload += buildTlv("59", merchantName); // Merchant Name (max 25)
    payload += buildTlv("60", merchantCity); // Merchant City (max 15)

    const cleanConcept = data.concept ? toAsciiUpper(data.concept, 25) : "";
    if (cleanConcept) {
      payload += buildTlv("62", buildTlv("08", cleanConcept)); // Purpose of Transaction / Reference
    }

    // Tag 63 + Length 04 incluido antes de calcular CRC-16/CCITT-FALSE
    const payloadWithCrcPrefix = `${payload}6304`;
    const crc = calculateCRC16CCITT(payloadWithCrcPrefix);
    return `${payloadWithCrcPrefix}${crc}`;
  }

  if (format === "suiche7b_json") {
    const payloadObj: Record<string, string> = {
      banco: data.bankCode,
      telefono: cleanPhone,
      cedula: fullDoc,
    };
    if (hasAmount) {
      payloadObj.monto = parsedAmount.toFixed(2);
    }
    if (data.concept?.trim()) {
      payloadObj.concepto = data.concept.trim();
    }
    return JSON.stringify(payloadObj);
  }

  if (format === "delimited") {
    let str = `PAGOMOVIL|${data.bankCode}|${cleanPhone}|${fullDoc}`;
    if (hasAmount) {
      str += `|${parsedAmount.toFixed(2)}`;
    }
    return str;
  }

  // Formato legible para cámara estándar / copiar y pegar en app bancaria
  let readable = `PAGO MÓVIL\nBanco: ${data.bankCode}\nTel: ${cleanPhone}\nID: ${fullDoc}\nTitular: ${data.beneficiaryName}`;
  if (hasAmount) {
    readable += `\nMonto: Bs. ${parsedAmount.toFixed(2)}`;
  }
  return readable;
}

export function formatVenezuelanPhone(phone: string): string {
  const clean = normalizeVenezuelanPhoneInput(phone);
  if (clean.length === 11) {
    return `${clean.slice(0, 4)}-${clean.slice(4, 7)}.${clean.slice(7)}`;
  }
  if (clean.length === 10 && clean.startsWith("4")) {
    const withZero = `0${clean}`;
    return `${withZero.slice(0, 4)}-${withZero.slice(4, 7)}.${withZero.slice(7)}`;
  }
  return clean || phone;
}

export function formatVenezuelanDoc(docType: string, docNumber: string): string {
  const clean = docNumber.replace(/[^0-9]/g, "");
  if (!clean) return `${docType}-`;
  if ((docType === "J" || docType === "G") && clean.length === 9) {
    return `${docType}-${clean.slice(0, 8)}-${clean.slice(8)}`;
  }
  if (clean.length <= 8) {
    const formattedNum = Number(clean).toLocaleString("es-VE");
    return `${docType}-${formattedNum}`;
  }
  return `${docType}-${clean}`;
}
