// Margen de ganancia gerencial. Código puro, sin dependencias de React: lo usan el editor y las pruebas.
//
// Los precios del catálogo son COSTOS INTERNOS. El precio al cliente se calcula como
//   precio = costo x (1 + margen / 100)
// redondeado al dólar entero (los márgenes nunca producen centavos sueltos). El costo y el margen
// son solo para uso interno: `publicQuote` los quita antes de generar el PDF del cliente.

import type { Totals } from "./calc";
import type { Quote, QuoteLine } from "./types";

/** Botones de un clic del panel de margen (0 = a costo interno). */
export const MARGIN_PRESETS = [0, 40, 50, 60, 70] as const;

export const MARGIN_MAX = 500;

export function clampMargin(n: unknown): number {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.min(MARGIN_MAX, Math.max(0, Math.round(v * 100) / 100));
}

/** Precio al cliente a partir de un costo y un margen (%), en dólares enteros. */
export function priceWithMargin(cost: number, margin: number): number {
  return Math.round((cost * (100 + clampMargin(margin))) / 100);
}

/** ¿La línea tiene un costo interno con el que calcular el precio? */
export function hasCost(line: Pick<QuoteLine, "cost">): line is { cost: number } {
  return typeof line.cost === "number" && Number.isFinite(line.cost);
}

/** Recalcula el precio de una línea con el margen dado y le quita la marca de "ajustado a mano". */
export function repriceLine(line: QuoteLine, margin: number): QuoteLine {
  if (!hasCost(line)) return line;
  return { ...line, price: priceWithMargin(line.cost, margin), manualPrice: undefined };
}

/** Aplica el margen global a todas las líneas con costo (las manuales también se reemplazan). */
export function applyMargin(lines: QuoteLine[], margin: number): QuoteLine[] {
  return lines.map((l) => repriceLine(l, margin));
}

export interface ProfitSummary {
  /** Alguna línea (con precio) tiene costo interno: si no, no hay base para estimar ganancia. */
  hasCosts: boolean;
  /** Líneas con precio pero sin costo interno: cuentan con costo $0 en la estimación. */
  uncostedLines: number;
  /** Líneas con precio ajustado a mano. */
  manualLines: number;
  /** Costo interno del período cotizado (contrato: pagos únicos + mensual x meses). */
  cost: number;
  /** Precio final al cliente, sin IVU y con el descuento ya aplicado. */
  revenue: number;
  /** revenue - cost. */
  profit: number;
  /** Ganancia como % del costo (null si el costo es 0). */
  markup: number | null;
}

/** Costo interno vs. precio al cliente del período cotizado. El IVU no es ingreso: se excluye. */
export function calcProfit(
  q: Pick<Quote, "modalidad" | "lines" | "months">,
  totals: Pick<Totals, "isContract" | "months" | "net">,
): ProfitSummary {
  let costCents = 0;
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
    costCents += Math.round(line.cost * 100) * periods;
  }
  const cost = costCents / 100;
  const revenue = totals.net;
  const profit = Math.round((revenue - cost) * 100) / 100;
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

/** La cotización tal como la ve el cliente: sin costos internos ni margen. */
export function publicQuote(q: Quote): Quote {
  const { margin: _margin, ...rest } = q;
  void _margin;
  return {
    ...rest,
    lines: q.lines.map((l) => {
      const { cost: _cost, manualPrice: _manual, ...line } = l;
      void _cost;
      void _manual;
      return line;
    }),
  };
}
