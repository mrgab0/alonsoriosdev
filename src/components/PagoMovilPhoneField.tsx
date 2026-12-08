"use client";

import React from "react";
import {
  VENEZUELA_PHONE_PREFIXES,
  normalizeVenezuelanPhoneInput,
  formatVenezuelanPhone,
} from "@/lib/venezuelaBanks";

interface PagoMovilPhoneFieldProps {
  value: string;
  onChange: (normalizedPhone: string) => void;
  label?: string;
  accent?: "yellow" | "amber";
}

export function PagoMovilPhoneField({
  value,
  onChange,
  label = "Número de Teléfono Afiliado *",
  accent = "yellow",
}: PagoMovilPhoneFieldProps) {
  const focusRing = accent === "amber" ? "focus:border-amber-400" : "focus:border-yellow-400";
  const activeChip =
    accent === "amber"
      ? "bg-amber-400 text-slate-950 border-amber-400"
      : "bg-yellow-400 text-slate-950 border-yellow-400";
  const inputBg = accent === "amber" ? "bg-[#0a1120]" : "bg-[#090f1d]";

  const applyPrefix = (prefix: string) => {
    const clean = normalizeVenezuelanPhoneInput(value);
    const hasKnownPrefix = VENEZUELA_PHONE_PREFIXES.some((p) => clean.startsWith(p));
    const subscriber = hasKnownPrefix ? clean.slice(4) : clean.slice(0, 7);
    onChange(`${prefix}${subscriber}`.slice(0, 11));
  };

  const isValid = /^04(12|14|16|22|24|26)\d{7}$/.test(value);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-bold text-slate-300">{label}</label>
        <span
          className={`text-[11px] font-mono font-bold ${
            isValid ? "text-emerald-400" : "text-slate-400"
          }`}
        >
          {isValid
            ? `✓ ${formatVenezuelanPhone(value)}`
            : `${value.length}/11 dígitos (ej. 04141234567)`}
        </span>
      </div>

      {/* Quick operator prefix chips */}
      <div className="flex flex-wrap gap-1.5">
        {VENEZUELA_PHONE_PREFIXES.map((prefix) => {
          const isSelected = value.startsWith(prefix);
          return (
            <button
              key={prefix}
              type="button"
              onClick={() => applyPrefix(prefix)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border transition cursor-pointer ${
                isSelected
                  ? activeChip
                  : `${inputBg} text-slate-300 border-slate-700 hover:border-slate-500`
              }`}
            >
              {prefix}
            </button>
          );
        })}
      </div>

      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={18}
        value={value}
        onChange={(e) => onChange(normalizeVenezuelanPhoneInput(e.target.value))}
        placeholder="04141234567"
        className={`w-full ${inputBg} border border-slate-700 rounded-xl p-3 text-sm text-white font-mono font-bold ${focusRing} focus:outline-none`}
      />
    </div>
  );
}
