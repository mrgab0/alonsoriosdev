/**
 * Cifrado AES-256-CBC estándar Suiche 7B (origin=app) usando Web Crypto API nativa.
 * Compatible con Mercantil Tpago, BDVApp, BanescoMóvil, Bancamiga, BNC y toda la red Suiche 7B.
 * Cero dependencias externas.
 */

import type { PagoMovilData } from "./venezuelaBanks";

const SUICHE7B_AES_KEYS: Record<string, { key: string; iv: string }> = {
  "0102": {
    "key": "871b17da0dd6d72e4bbfee126928e74c",
    "iv": "8313014167d9aa6d"
  },
  "0104": {
    "key": "cb8e59064c0bf88b14316a0ab335ddbe",
    "iv": "b7e51099f9115933"
  },
  "0105": {
    "key": "3ecb1467e397d0cd89f247069ea39ce2",
    "iv": "7e21f1685a7d0ccc"
  },
  "0108": {
    "key": "18de784f22a3366328105ad4c472a528",
    "iv": "357eebe1bac885c8"
  },
  "0114": {
    "key": "4eae63f8e3180fc3a9446c8c70c65486",
    "iv": "a1265b033bf5d11e"
  },
  "0115": {
    "key": "a1f4c0dbff9e6b4d824253fa69d866b3",
    "iv": "eefee85d60d35310"
  },
  "0128": {
    "key": "8640e5eb99d942704abe7143f3f4c730",
    "iv": "9333c6cb2891af16"
  },
  "0134": {
    "key": "75da349d89b23601a09631981dcaefbb",
    "iv": "d4188e40bac8346a"
  },
  "0137": {
    "key": "bcc25d8fad363de196e6b925de115c83",
    "iv": "746d47675f9a6322"
  },
  "0138": {
    "key": "07630693c86dbd5d19fccbfba2ec96ed",
    "iv": "fc531fc9fc9730dc"
  },
  "0146": {
    "key": "738eab494f7f11bd986e66ed7c636a3d",
    "iv": "991d0e54d165b8c6"
  },
  "0151": {
    "key": "cd3f8b47fec691d4f94ce03ccbd7a6d8",
    "iv": "4c7b2f758879bc3d"
  },
  "0156": {
    "key": "5419e44c0a1a14e9446c5552257c687e",
    "iv": "846f83240682e11c"
  },
  "0157": {
    "key": "307824e31c58e5581cfc81ed7ade5320",
    "iv": "f4c90caf573b7246"
  },
  "0163": {
    "key": "25c73294f912834e3bc008a55373c19e",
    "iv": "06c8b86ef5577276"
  },
  "0166": {
    "key": "1272ed7f6779147431b68a4a8c3f8fab",
    "iv": "2e0fda6be443a4f4"
  },
  "0168": {
    "key": "3e68efdc13d064a5f600fba626deb0ee",
    "iv": "0d005bc92718b109"
  },
  "0169": {
    "key": "c035e4394623fd10a3c7862959bf0462",
    "iv": "96b310a7f5a77c17"
  },
  "0171": {
    "key": "1a45fb2ca5f172f1c545f7db3f74cd55",
    "iv": "50c385ffa9edff1d"
  },
  "0172": {
    "key": "0aa88797d77880f51a13cf2b13d374e9",
    "iv": "f73b9ea3804a7e97"
  },
  "0173": {
    "key": "5cc5e99556ae25848a533e169856a9da",
    "iv": "3572d6c4a680505f"
  },
  "0174": {
    "key": "ebb5b58cbe9245e0257c7df6c729b69c",
    "iv": "b5693ddea769629a"
  },
  "0175": {
    "key": "f81049ec557c29b3e2f2cf1879b6f65a",
    "iv": "cbe81d67c314142b"
  },
  "0177": {
    "key": "cf57c12bcd4994d603562a0140c271e0",
    "iv": "f1f52869e578d059"
  },
  "0178": {
    "key": "c64ae9e861454d41e41966beff372f7a",
    "iv": "1a8ae60d14eac9da"
  },
  "0191": {
    "key": "a1f9a96ebf68f1d8c98ec09d9a8d21d0",
    "iv": "fa4bfdc9bdab498c"
  }
};

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Formatea el teléfono al estándar internacional venezolano de 12 dígitos sin "+" (ej. 584129912840).
 */
function toSuichePhone(phone: string): string {
  let clean = phone.replace(/[^0-9]/g, "");
  if (clean.startsWith("58") && clean.length > 10) {
    clean = "0" + clean.slice(2);
  }
  clean = clean.slice(0, 11);
  if (clean.startsWith("0") && clean.length === 11) {
    return "58" + clean.slice(1);
  }
  if (clean.startsWith("4") && clean.length === 10) {
    return "58" + clean;
  }
  return clean;
}

/**
 * Genera el payload cifrado oficial Suiche 7B (?merchantId=XXXX&origin=app).
 * Retorna null si el banco no tiene clave registrada.
 */
export async function encodeSuiche7bAppQr(data: PagoMovilData): Promise<string | null> {
  const bankKey = SUICHE7B_AES_KEYS[data.bankCode];
  if (!bankKey) return null;

  const cleanDoc = data.docNumber.replace(/[^0-9]/g, "");
  const json: Record<string, string> = {
    id: `${data.docType}${cleanDoc}`,
    phone: toSuichePhone(data.phone),
    bank: data.bankCode,
  };

  if (data.beneficiaryName?.trim()) {
    json.name = data.beneficiaryName.trim();
  }
  if (data.concept?.trim()) {
    json.description = data.concept.trim();
  }

  const parsedAmount = data.amount ? parseFloat(data.amount) : 0;
  if (Number.isFinite(parsedAmount) && parsedAmount > 0) {
    json.amount = parsedAmount.toFixed(2).replace(".", ",");
  }

  const encoder = new TextEncoder();
  const keyBytes = encoder.encode(bankKey.key);
  const ivBytes = encoder.encode(bankKey.iv);
  const dataBytes = encoder.encode(JSON.stringify(json));

  const cryptoKey = await globalThis.crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-CBC" },
    false,
    ["encrypt"]
  );

  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: "AES-CBC", iv: ivBytes },
    cryptoKey,
    dataBytes
  );

  const b64 = toBase64(new Uint8Array(encrypted));
  return `${b64}?merchantId=${data.bankCode}&origin=app`;
}
