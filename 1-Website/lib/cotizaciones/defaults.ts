// Cotización en blanco con los valores por defecto. Solo servidor (usa los términos por defecto).

import { DEFAULTS } from "./company";
import { INTRO_DEFAULT } from "./copy";
import { todayIso } from "./format";
import { defaultTerms } from "./terms";
import type { Quote, StoredQuote } from "./types";

export function newQuote(): Quote {
  return {
    modalidad: "contrato",
    date: todayIso(),
    validityDays: DEFAULTS.validityDays,
    preparedBy: "",
    client: { company: "", contactName: "", contactRole: "", email: "", phone: "", address: "" },
    projectTitle: "",
    intro: INTRO_DEFAULT,
    objective: "",
    lines: [],
    months: DEFAULTS.months,
    discount: 0,
    taxEnabled: false,
    taxRate: DEFAULTS.taxRate,
    depositRate: DEFAULTS.depositRate,
    margin: 0,
    stripeFee: true,
    notes: "",
    terms: defaultTerms(),
  };
}

/** Copia de una cotización guardada, lista para guardarse como una nueva (fecha de hoy, sin número). */
export function duplicateOf(source: StoredQuote): Quote {
  const copy: Quote = {
    ...source,
    date: todayIso(),
    lines: source.lines.map((l) => ({ ...l, id: Math.random().toString(36).slice(2, 10) })),
    terms: source.terms.map((t) => ({ ...t })),
    client: { ...source.client },
    // Una copia es una cotización nueva: lleva el fee de Stripe aunque el original fuera anterior a él.
    stripeFee: true,
  };
  delete copy.number;
  delete copy.createdAt;
  delete copy.updatedAt;
  return copy;
}
