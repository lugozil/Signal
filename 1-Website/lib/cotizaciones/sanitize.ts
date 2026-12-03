// Validación y limpieza de una cotización recibida del navegador (server actions).
// Nunca se confía en el cliente: se acotan tamaños, tipos y valores.

import { DEFAULTS } from "./company";
import { isIsoDate } from "./format";
import { clampMargin } from "./margin";
import type { Billing, Modalidad, Quote, QuoteLine, TermBlock, TermScope } from "./types";

const MAX_LINES = 60;
const MAX_TERMS = 30;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown, min: number, max: number, fallback: number) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export function sanitizeQuote(input: unknown): Quote | { error: string } {
  const o = rec(input);

  const modalidad: Modalidad = o.modalidad === "proyecto" ? "proyecto" : "contrato";
  const date = typeof o.date === "string" && isIsoDate(o.date) ? o.date : null;
  if (!date) return { error: "La fecha de la cotización no es válida." };

  const c = rec(o.client);
  const client = {
    company: str(c.company, 160),
    contactName: str(c.contactName, 120),
    contactRole: str(c.contactRole, 120),
    email: str(c.email, 160),
    phone: str(c.phone, 60),
    address: str(c.address, 300),
  };
  if (!client.company) return { error: "Escribe el nombre del cliente o empresa." };

  const rawLines = Array.isArray(o.lines) ? o.lines.slice(0, MAX_LINES) : [];
  const lines: QuoteLine[] = [];
  for (const raw of rawLines) {
    const l = rec(raw);
    const name = str(l.name, 160);
    if (!name) continue;
    const billing: Billing = l.billing === "mensual" ? "mensual" : "unico";
    const price =
      l.price === null || l.price === "" || l.price === undefined
        ? null
        : num(l.price, 0, 10_000_000, 0);
    const cost =
      l.cost === null || l.cost === "" || l.cost === undefined
        ? undefined
        : Math.round(num(l.cost, 0, 10_000_000, 0));
    lines.push({
      id: str(l.id, 40) || Math.random().toString(36).slice(2, 10),
      catalogId: str(l.catalogId, 60) || undefined,
      name,
      description: text(l.description, 1500),
      price: price === null ? null : Math.round(price),
      cost,
      manualPrice: l.manualPrice === true && cost !== undefined ? true : undefined,
      billing,
      adsFee: l.adsFee === true ? true : undefined,
    });
  }
  if (lines.length === 0) return { error: "Agrega al menos un servicio a la cotización." };

  const scopes: TermScope[] = ["comun", "contrato", "proyecto"];
  const rawTerms = Array.isArray(o.terms) ? o.terms.slice(0, MAX_TERMS) : [];
  const terms: TermBlock[] = rawTerms.map((raw, i) => {
    const t = rec(raw);
    return {
      id: str(t.id, 40) || `t${i}`,
      scope: scopes.includes(t.scope as TermScope) ? (t.scope as TermScope) : "comun",
      title: str(t.title, 120),
      body: text(t.body, 4000),
      enabled: t.enabled !== false,
    };
  });

  return {
    modalidad,
    date,
    validityDays: Math.round(num(o.validityDays, 1, 365, DEFAULTS.validityDays)),
    preparedBy: str(o.preparedBy, 120),
    client,
    projectTitle: str(o.projectTitle, 200),
    intro: text(o.intro, 2000),
    objective: text(o.objective, 3000),
    lines,
    months: Math.round(num(o.months, 1, 60, DEFAULTS.months)),
    discount: Math.round(num(o.discount, 0, 10_000_000, 0)),
    taxEnabled: o.taxEnabled === true,
    taxRate: num(o.taxRate, 0, 100, DEFAULTS.taxRate),
    depositRate: num(o.depositRate, 0, 100, DEFAULTS.depositRate),
    margin: clampMargin(o.margin),
    stripeFee: o.stripeFee === true ? true : undefined,
    notes: text(o.notes, 3000),
    terms,
  };
}
