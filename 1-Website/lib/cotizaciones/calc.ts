// Cálculo de totales de una cotización. Código puro, sin dependencias: lo usan el
// formulario, el PDF y las pruebas (calc.test.ts). Internamente todo va en centavos.
//
// Reglas:
//  - Contrato: pagos únicos (U) + mensualidad (M) x meses. Proyecto: todo cuenta como único.
//  - El descuento (USD fijo) se aplica al pago de inicio: primero a los pagos únicos y el
//    sobrante a la primera mensualidad. Nunca supera U + M (contrato) ni U (proyecto).
//  - El depósito (%) se aplica a los pagos únicos (ya con descuento). El balance se paga a la entrega.
//  - Con depósito 0 %, todo el pago único va en el balance (a la entrega) y "al firmar" solo cobra
//    la 1.ª mensualidad por adelantado.
//  - IVU opcional: se aplica a cada pago. El total es la suma del calendario de pagos, de modo
//    que lo que se cobra siempre cuadra con el total mostrado.

import type { Quote } from "./types";

export interface Totals {
  isContract: boolean;
  months: number;
  /** Suma de pagos únicos. */
  oneTime: number;
  /** Descuento que cae sobre los pagos únicos (el resto, si hay, baja la 1.ª mensualidad). */
  oneTimeDiscount: number;
  /** IVU de los pagos únicos (0 si el IVU está apagado). */
  oneTimeTax: number;
  /** Pagos únicos a cobrar: oneTime - descuento + IVU (= depósito + balance). */
  oneTimeTotal: number;
  /** Suma de servicios recurrentes (por mes). */
  monthly: number;
  /** monthly x months. */
  recurringTotal: number;
  subtotal: number;
  /** Descuento realmente aplicado (ya acotado). */
  discount: number;
  /** subtotal - descuento. */
  net: number;
  /** 0 si el IVU está apagado. */
  taxRate: number;
  tax: number;
  total: number;
  /** Depósito sobre los pagos únicos (con IVU). */
  deposit: number;
  /** Balance de los pagos únicos a la entrega (con IVU). */
  balance: number;
  /** Primera mensualidad (con IVU y con el descuento sobrante). */
  firstMonth: number;
  /** Mensualidad regular, meses 2 en adelante (con IVU). */
  monthlyWithTax: number;
  /** Pago de inicio = depósito + primera mensualidad. */
  startPayment: number;
  /** Líneas sin precio ("A cotizar"). */
  pendingPrices: number;
}

const toCents = (n: number | null | undefined) => Math.round((Number.isFinite(n) ? (n as number) : 0) * 100);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const dollars = (cents: number) => cents / 100;

export function calcTotals(
  q: Pick<
    Quote,
    "modalidad" | "lines" | "months" | "discount" | "taxEnabled" | "taxRate" | "depositRate"
  >,
): Totals {
  const isContract = q.modalidad === "contrato";
  const months = isContract ? clamp(Math.trunc(q.months) || 1, 1, 60) : 1;

  let oneTimeC = 0;
  let monthlyC = 0;
  let pendingPrices = 0;
  for (const line of q.lines) {
    if (line.price === null || !Number.isFinite(line.price)) pendingPrices += 1;
    const c = toCents(line.price);
    if (isContract && line.billing === "mensual") monthlyC += c;
    else oneTimeC += c;
  }

  const recurringC = monthlyC * months;
  const subtotalC = oneTimeC + recurringC;

  const discountC = clamp(toCents(q.discount), 0, oneTimeC + monthlyC);
  const oneTimeNetC = Math.max(0, oneTimeC - discountC);
  const excessC = Math.max(0, discountC - oneTimeC);
  const firstMonthNetC = monthlyC - excessC;

  const rate = q.taxEnabled ? clamp(Number(q.taxRate) || 0, 0, 100) / 100 : 0;
  const withTax = (c: number) => Math.round(c * (1 + rate));

  const depositRate = clamp(Number(q.depositRate) || 0, 0, 100) / 100;
  const depositNetC = Math.round(oneTimeNetC * depositRate);
  const balanceNetC = oneTimeNetC - depositNetC;

  const depositC = withTax(depositNetC);
  const balanceC = withTax(balanceNetC);
  const firstMonthC = isContract ? withTax(firstMonthNetC) : 0;
  const monthlyTaxedC = isContract ? withTax(monthlyC) : 0;

  const oneTimeTotalC = depositC + balanceC;
  const totalC = oneTimeTotalC + firstMonthC + (isContract ? (months - 1) * monthlyTaxedC : 0);
  const netC = subtotalC - discountC;

  return {
    isContract,
    months,
    oneTime: dollars(oneTimeC),
    oneTimeDiscount: dollars(Math.min(discountC, oneTimeC)),
    oneTimeTax: dollars(oneTimeTotalC - oneTimeNetC),
    oneTimeTotal: dollars(oneTimeTotalC),
    monthly: dollars(monthlyC),
    recurringTotal: dollars(recurringC),
    subtotal: dollars(subtotalC),
    discount: dollars(discountC),
    net: dollars(netC),
    taxRate: rate * 100,
    tax: dollars(totalC - netC),
    total: dollars(totalC),
    deposit: dollars(depositC),
    balance: dollars(balanceC),
    firstMonth: dollars(firstMonthC),
    monthlyWithTax: dollars(monthlyTaxedC),
    startPayment: dollars(depositC + firstMonthC),
    pendingPrices,
  };
}
