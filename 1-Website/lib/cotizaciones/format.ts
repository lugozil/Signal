// Utilidades de formato (puras; sirven en servidor, formulario y PDF).

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** $1,250.00 — siempre con centavos (resúmenes y totales). */
export function formatMoney(n: number): string {
  return (
    "$" +
    n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  );
}

/** $1,250 o $1,250.50 — sin centavos cuando el monto es entero (precios de línea). */
export function formatMoneyShort(n: number): string {
  const whole = Math.abs(n - Math.round(n)) < 0.005;
  return (
    "$" +
    n.toLocaleString("en-US", {
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Fecha local de hoy como AAAA-MM-DD (sin desfase por zona horaria). */
export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function isIsoDate(value: string): boolean {
  const m = ISO_DATE.exec(value);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

function parseIso(value: string): Date {
  const m = ISO_DATE.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date();
}

export function addDays(value: string, days: number): string {
  const d = parseIso(value);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** 2 de diciembre de 2026 */
export function formatDateLong(value: string): string {
  const d = parseIso(value);
  return `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

/** 02 DIC 2026 (etiquetas en mayúsculas) */
export function formatDateShort(value: string): string {
  const d = parseIso(value);
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()].slice(0, 3).toUpperCase()} ${d.getFullYear()}`;
}

const MONTH_WORDS = [
  "", "un", "dos", "tres", "cuatro", "cinco", "seis",
  "siete", "ocho", "nueve", "diez", "once", "doce",
];

/** "tres (3) meses" — el plazo escrito en letras y número, como en una cláusula contractual. */
export function plazoTexto(months: number): string {
  const n = Math.max(1, Math.trunc(months) || 1);
  const unit = n === 1 ? "mes" : "meses";
  const word = MONTH_WORDS[n];
  return word ? `${word} (${n}) ${unit}` : `${n} ${unit}`;
}

/** Cómo se cobran los pagos únicos según el depósito: 0 % = todo contra entrega. */
export function pagosUnicosTexto(depositRate: number): string {
  const d = Math.min(100, Math.max(0, Number(depositRate) || 0));
  if (d <= 0) return "100% contra entrega del proyecto";
  if (d >= 100) return "100% al iniciar el proyecto";
  return `${d}% al iniciar el proyecto y el balance (${Math.round((100 - d) * 100) / 100}%) a la entrega`;
}

/**
 * Reemplaza los marcadores de los términos:
 * {dias}, {meses}, {plazo} ("tres (3) meses"), {deposito} (% numérico) y
 * {pagos_unicos} (texto que cambia según el depósito; con 0 % es "100% contra entrega del proyecto").
 */
export function interpolate(
  text: string,
  vars: { dias: number; meses: number; deposito: number },
): string {
  return text
    .replaceAll("{dias}", String(vars.dias))
    .replaceAll("{meses}", String(vars.meses))
    .replaceAll("{plazo}", plazoTexto(vars.meses))
    .replaceAll("{deposito}", String(vars.deposito))
    .replaceAll("{pagos_unicos}", pagosUnicosTexto(vars.deposito));
}

/** Nombre de archivo para la descarga: Cotizacion-SIG-2026-001-Empresa.pdf */
export function pdfFileName(number: string | undefined, company: string): string {
  const slug = company
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return ["Cotizacion", number || "borrador", slug].filter(Boolean).join("-") + ".pdf";
}
