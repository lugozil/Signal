// Cálculo de totales de una cotización. Código puro, sin dependencias: lo usan el
// formulario, el PDF y las pruebas (calc.test.ts). Todo va en dólares enteros: cada monto
// (línea, descuento, depósito, IVU) se redondea al entero más cercano, sin centavos.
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

const whole = (n: number | null | undefined) => Math.round(Number.isFinite(n) ? (n as number) : 0);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function calcTotals(
  q: Pick<
    Quote,
    "modalidad" | "lines" | "months" | "discount" | "taxEnabled" | "taxRate" | "depositRate"
  >,
): Totals {
  const isContract = q.modalidad === "contrato";
  const months = isContract ? clamp(Math.trunc(q.months) || 1, 1, 60) : 1;

  let oneTime = 0;
  let monthly = 0;
  let pendingPrices = 0;
  for (const line of q.lines) {
    if (line.price === null || !Number.isFinite(line.price)) pendingPrices += 1;
    const price = whole(line.price);
    if (isContract && line.billing === "mensual") monthly += price;
    else oneTime += price;
  }

  const recurring = monthly * months;
  const subtotal = oneTime + recurring;

  const discount = clamp(whole(q.discount), 0, oneTime + monthly);
  const oneTimeNet = Math.max(0, oneTime - discount);
  const excess = Math.max(0, discount - oneTime);
  const firstMonthNet = monthly - excess;

  const rate = q.taxEnabled ? clamp(Number(q.taxRate) || 0, 0, 100) / 100 : 0;
  const withTax = (n: number) => Math.round(n * (1 + rate));

  const depositRate = clamp(Number(q.depositRate) || 0, 0, 100) / 100;
  const depositNet = Math.round(oneTimeNet * depositRate);
  const balanceNet = oneTimeNet - depositNet;

  const deposit = withTax(depositNet);
  const balance = withTax(balanceNet);
  const firstMonth = isContract ? withTax(firstMonthNet) : 0;
  const monthlyTaxed = isContract ? withTax(monthly) : 0;

  const oneTimeTotal = deposit + balance;
  const total = oneTimeTotal + firstMonth + (isContract ? (months - 1) * monthlyTaxed : 0);
  const net = subtotal - discount;

  return {
    isContract,
    months,
    oneTime,
    oneTimeDiscount: Math.min(discount, oneTime),
    oneTimeTax: oneTimeTotal - oneTimeNet,
    oneTimeTotal,
    monthly,
    recurringTotal: recurring,
    subtotal,
    discount,
    net,
    taxRate: rate * 100,
    tax: total - net,
    total,
    deposit,
    balance,
    firstMonth,
    monthlyWithTax: monthlyTaxed,
    startPayment: deposit + firstMonth,
    pendingPrices,
  };
}
