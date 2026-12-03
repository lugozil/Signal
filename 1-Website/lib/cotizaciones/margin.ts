// Margen de ganancia gerencial y fee de Stripe. Código puro, sin dependencias de React: lo usan el
// editor, el historial y las pruebas.
//
// Cadena de precios de cada servicio (todo en dólares enteros):
//   tarifa base (costo interno)  ->  x (1 + margen)  ->  precio con margen  ->  x (1 + fee Stripe)  ->  precio del PDF
//
// - La tarifa base arranca con el costo del catálogo y es editable por línea. Es la base de todo
//   recálculo: cada clic de margen parte de la tarifa base ACTUAL de cada línea.
// - El fee de Stripe (+7 %) cubre la comisión de la facturación automática. Se suma en silencio a los
//   precios del PDF (`publicQuote`): el cliente nunca ve el porcentaje ni el desglose.
// - Tarifa base, margen, ajustes manuales y fee son solo para uso interno: `publicQuote` los quita
//   antes de generar el PDF / vista previa del cliente.

import type { Totals } from "./calc";
import type { CatalogCategory, Quote, QuoteLine, TermBlock } from "./types";

/** Botones de un clic del panel de margen (0 = a costo interno). */
export const MARGIN_PRESETS = [0, 40, 50, 60, 70] as const;

export const MARGIN_MAX = 500;

/** Fee de Stripe (%) que se suma al precio con margen. SOLO USO INTERNO. */
export const STRIPE_FEE_PERCENT = 7;

export function clampMargin(n: unknown): number {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.min(MARGIN_MAX, Math.max(0, Math.round(v * 100) / 100));
}

/** Precio con margen a partir de la tarifa base y un margen (%), en dólares enteros. */
export function priceWithMargin(cost: number, margin: number): number {
  return Math.round((cost * (100 + clampMargin(margin))) / 100);
}

/** ¿La línea tiene una tarifa base explícita con la que calcular el precio? */
export function hasCost(line: Pick<QuoteLine, "cost">): line is { cost: number } {
  return typeof line.cost === "number" && Number.isFinite(line.cost);
}

/**
 * Tarifa base vigente de la línea. Sin tarifa base explícita (línea personalizada o cotización
 * anterior al margen), el precio actual hace de base; "A cotizar" (sin precio) no tiene base.
 */
export function baseRate(line: Pick<QuoteLine, "cost" | "price">): number | null {
  if (hasCost(line)) return line.cost;
  return typeof line.price === "number" && Number.isFinite(line.price) ? Math.round(line.price) : null;
}

/** Recalcula el precio de una línea desde su tarifa base y le quita la marca de "ajustado a mano". */
export function repriceLine(line: QuoteLine, margin: number): QuoteLine {
  const base = baseRate(line);
  if (base === null) return line;
  return { ...line, cost: base, price: priceWithMargin(base, margin), manualPrice: undefined };
}

/**
 * Edición de una línea desde el editor. Si el cambio toca la tarifa base, el precio se recalcula con el
 * margen vigente (lo último que se edita gana: descarta un ajuste manual anterior) y, sin tarifa base,
 * la línea queda "A cotizar". Cualquier otro cambio se aplica tal cual.
 */
export function patchLine(line: QuoteLine, patch: Partial<QuoteLine>, margin: number): QuoteLine {
  const next: QuoteLine = { ...line, ...patch };
  if (!("cost" in patch)) return next;
  const base = typeof next.cost === "number" && Number.isFinite(next.cost) ? Math.round(next.cost) : null;
  return {
    ...next,
    cost: base,
    price: base === null ? null : priceWithMargin(base, margin),
    manualPrice: undefined,
  };
}

/** Aplica el margen global a la tarifa base actual de todas las líneas (los ajustes manuales también se reemplazan). */
export function applyMargin(lines: QuoteLine[], margin: number): QuoteLine[] {
  return lines.map((l) => repriceLine(l, margin));
}

// --- Fee de Stripe -------------------------------------------------------------------------------

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * Suma el fee a una lista de precios enteros y devuelve precios enteros cuya suma es EXACTAMENTE
 * round(suma x 1.07): el redondeo se reparte por mayor residuo, de modo que lo que ve el cliente
 * en las líneas cuadra con el total, y el total con la cuenta de la gerencia.
 */
export function addFee(prices: number[], percent: number = STRIPE_FEE_PERCENT): number[] {
  const k = 100 + percent;
  const floors = prices.map((p) => Math.floor((p * k) / 100));
  const target = Math.round((sum(prices) * k) / 100);
  let missing = Math.min(prices.length, Math.max(0, target - sum(floors)));
  const order = prices
    .map((p, i) => ({ i, rest: (p * k) % 100 }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  const out = [...floors];
  for (const { i } of order) {
    if (missing <= 0) break;
    out[i] += 1;
    missing -= 1;
  }
  return out;
}

/** Cada cobro se redondea por separado: pagos únicos, por un lado, y mensualidad, por otro. */
function feeGroup(q: Pick<Quote, "modalidad">, line: QuoteLine): "unico" | "mensual" {
  return q.modalidad === "contrato" && line.billing === "mensual" ? "mensual" : "unico";
}

/** Líneas con el fee de Stripe ya sumado a su precio (precios enteros; "A cotizar" no cambia). */
export function applyStripeFee(q: Pick<Quote, "modalidad" | "lines">): QuoteLine[] {
  const priced = (l: QuoteLine) => typeof l.price === "number" && Number.isFinite(l.price);
  const out = new Map<string, number>();
  for (const group of ["unico", "mensual"] as const) {
    const lines = q.lines.filter((l) => priced(l) && feeGroup(q, l) === group);
    const prices = addFee(lines.map((l) => Math.round(l.price as number)));
    lines.forEach((l, i) => out.set(l.id, prices[i]));
  }
  return q.lines.map((l) => (out.has(l.id) ? { ...l, price: out.get(l.id) as number } : l));
}

export interface FeeColumn {
  key: "unico" | "mensual" | "total";
  label: string;
  /** Paso 1: tarifa base (costo interno). */
  cost: number;
  /** Paso 2: total con margen gerencial. */
  withMargin: number;
  /** Paso 3: fee de Stripe (+7 %). */
  fee: number;
  /** Total final con el fee: lo que el PDF cobra (antes de descuento e IVU). */
  final: number;
}

export interface FeeBreakdown {
  /** La cotización lleva el fee de Stripe en el PDF. */
  enabled: boolean;
  /** Hay tarifa base en alguna línea con precio (sin ella no hay paso 1). */
  hasCosts: boolean;
  columns: FeeColumn[];
}

/**
 * Desglose interno paso a paso: tarifa base -> con margen -> fee de Stripe -> total final.
 * Contrato: columnas de pagos únicos, mensualidad y el contrato completo (mensualidad x meses).
 * Proyecto: una sola columna.
 */
export function calcFeeBreakdown(
  q: Pick<Quote, "modalidad" | "lines" | "months" | "stripeFee">,
): FeeBreakdown {
  const enabled = q.stripeFee === true;
  const feeLines = enabled ? applyStripeFee(q) : q.lines;
  const months = q.modalidad === "contrato" ? Math.min(60, Math.max(1, Math.trunc(q.months) || 1)) : 1;

  const zero = () => ({ cost: 0, withMargin: 0, final: 0 });
  const acc = { unico: zero(), mensual: zero() };
  let hasCosts = false;
  q.lines.forEach((l, i) => {
    if (l.price === null || !Number.isFinite(l.price)) return;
    const g = acc[feeGroup(q, l)];
    if (hasCost(l)) hasCosts = true;
    g.cost += hasCost(l) ? Math.round(l.cost) : 0;
    g.withMargin += Math.round(l.price);
    g.final += Math.round(feeLines[i].price as number);
  });

  const col = (key: FeeColumn["key"], label: string, a: { cost: number; withMargin: number; final: number }, x = 1): FeeColumn => ({
    key,
    label,
    cost: a.cost * x,
    withMargin: a.withMargin * x,
    fee: (a.final - a.withMargin) * x,
    final: a.final * x,
  });

  const columns: FeeColumn[] = [];
  if (q.modalidad === "proyecto") {
    columns.push(
      col("total", "Total del proyecto", {
        cost: acc.unico.cost,
        withMargin: acc.unico.withMargin,
        final: acc.unico.final,
      }),
    );
  } else {
    const hasUnico = acc.unico.withMargin > 0 || acc.unico.cost > 0;
    const hasMensual = acc.mensual.withMargin > 0 || acc.mensual.cost > 0;
    if (hasUnico) columns.push(col("unico", "Pagos únicos", acc.unico));
    if (hasMensual) columns.push(col("mensual", "Mensualidad (por mes)", acc.mensual));
    if (hasMensual && (hasUnico || months > 1)) {
      columns.push({
        key: "total",
        label: `Contrato (${months} ${months === 1 ? "mes" : "meses"})`,
        cost: acc.unico.cost + acc.mensual.cost * months,
        withMargin: acc.unico.withMargin + acc.mensual.withMargin * months,
        fee: acc.unico.final - acc.unico.withMargin + (acc.mensual.final - acc.mensual.withMargin) * months,
        final: acc.unico.final + acc.mensual.final * months,
      });
    }
  }
  return { enabled, hasCosts, columns };
}

// --- Ganancia ------------------------------------------------------------------------------------

export interface ProfitSummary {
  /** Alguna línea (con precio) tiene tarifa base: si no, no hay base para estimar ganancia. */
  hasCosts: boolean;
  /** Líneas con precio pero sin tarifa base: cuentan con costo $0 en la estimación. */
  uncostedLines: number;
  /** Líneas con precio ajustado a mano. */
  manualLines: number;
  /** Costo interno del período cotizado (contrato: pagos únicos + mensual x meses). */
  cost: number;
  /** Precio con margen del período, sin fee de Stripe ni IVU y con el descuento ya aplicado. */
  revenue: number;
  /** revenue - cost. */
  profit: number;
  /** Ganancia como % del costo (null si el costo es 0). */
  markup: number | null;
}

/**
 * Costo interno vs. precio con margen del período cotizado. El IVU no es ingreso y el fee de Stripe
 * es un traspaso a la pasarela: ninguno entra en la ganancia, así que `totals` debe calcularse con
 * los precios con margen (sin fee).
 */
export function calcProfit(
  q: Pick<Quote, "modalidad" | "lines" | "months">,
  totals: Pick<Totals, "isContract" | "months" | "net">,
): ProfitSummary {
  let cost = 0;
  let uncostedLines = 0;
  let manualLines = 0;
  let hasCosts = false;
  for (const line of q.lines) {
    if (line.price === null) continue; // "A cotizar": no se factura, no cuenta
    if (line.manualPrice) manualLines += 1;
    if (!hasCost(line)) {
      uncostedLines += 1;
      continue;
    }
    hasCosts = true;
    const periods = totals.isContract && line.billing === "mensual" ? totals.months : 1;
    cost += Math.round(line.cost) * periods;
  }
  const revenue = totals.net;
  const profit = revenue - cost;
  return {
    hasCosts,
    uncostedLines,
    manualLines,
    cost,
    revenue,
    profit,
    markup: cost > 0 ? Math.round((profit / cost) * 1000) / 10 : null,
  };
}

// --- Vista del cliente ---------------------------------------------------------------------------

/**
 * La cotización tal como la ve el cliente (PDF y vista previa): sin tarifa base, margen ni ajustes
 * manuales, y con el fee de Stripe ya absorbido en los precios cuando la cotización lo lleva.
 * Nada de esto menciona el fee: solo aparecen los montos finales.
 */
export function publicQuote(q: Quote): Quote {
  const { margin: _margin, stripeFee, ...rest } = q;
  void _margin;
  const lines = stripeFee === true ? applyStripeFee(q) : q.lines;
  return {
    ...rest,
    lines: lines.map((l) => {
      const { cost: _cost, manualPrice: _manual, ...line } = l;
      void _cost;
      void _manual;
      return line;
    }),
  };
}

// --- Actualizar cotizaciones anteriores ----------------------------------------------------------
// términos viejos, sin fee de Stripe) a las reglas vigentes. Código puro: lo usa el editor y las pruebas.
//
// Qué hace (nada se guarda hasta que la persona pulse "Guardar cambios"):
//  - Líneas que vienen del catálogo: la tarifa base pasa a ser la del catálogo vigente y el precio se
//    recalcula con el margen de la cotización (0 % si nunca tuvo). Se conservan nombre, descripción,
//    tipo de cobro y orden, que pueden estar editados para ese cliente.
//  - Líneas personalizadas (o servicios que ya no existen): se conservan tal cual; al elegir un margen,
//    su precio actual pasa a ser la base.
//  - Términos: se reemplazan por los vigentes (Stripe único método, cancelación con los 3 meses, etc.).
//  - Fee de Stripe: se activa.

export interface UpgradeSummary {
  /** Líneas que tomaron la tarifa del catálogo vigente. */
  fromCatalog: number;
  /** Líneas que se conservaron tal cual (personalizadas o sin tarifa en el catálogo). */
  kept: number;
  /** Margen (%) con el que se recalcularon los precios. */
  margin: number;
}

/**
 * ¿Es una cotización guardada con las reglas anteriores? Pasa si ya tiene número, no lleva el fee de
 * Stripe y además conserva algo viejo: líneas del catálogo sin tarifa base o términos con ATH/cheque.
 */
export function needsUpgrade(q: Pick<Quote, "number" | "stripeFee" | "lines" | "terms">): boolean {
  if (!q.number || q.stripeFee === true) return false;
  const staleLines = q.lines.some((l) => !!l.catalogId && !hasCost(l));
  const staleTerms = q.terms.some((t) => /ATH|cheque|\bACH\b/i.test(t.body));
  return staleLines || staleTerms;
}

export function upgradeQuote(
  q: Quote,
  catalog: CatalogCategory[],
  terms: TermBlock[],
): { quote: Quote; summary: UpgradeSummary } {
  const items = new Map(catalog.flatMap((c) => c.items).map((i) => [i.id, i]));
  const margin = clampMargin(q.margin ?? 0);
  let fromCatalog = 0;
  let kept = 0;

  const lines = q.lines.map((l) => {
    const item = l.catalogId ? items.get(l.catalogId) : undefined;
    if (!item || item.cost === null) {
      kept += 1;
      return l;
    }
    fromCatalog += 1;
    return { ...l, cost: item.cost, price: priceWithMargin(item.cost, margin), manualPrice: undefined };
  });

  return {
    quote: { ...q, lines, terms: terms.map((t) => ({ ...t })), margin, stripeFee: true },
    summary: { fromCatalog, kept, margin },
  };
}
