// Ejecutar: node --test lib/cotizaciones/margin.test.ts   (desde 1-Website)

import { test } from "node:test";
import assert from "node:assert/strict";
import { calcTotals } from "./calc.ts";
import { pagosUnicosTexto, plazoTexto, interpolate } from "./format.ts";
import {
  MARGIN_PRESETS,
  applyMargin,
  calcProfit,
  clampMargin,
  priceWithMargin,
  publicQuote,
  repriceLine,
} from "./margin.ts";
import { defaultTerms } from "./terms.ts";
import type { Quote, QuoteLine } from "./types.ts";

const line = (over: Partial<QuoteLine> & { id: string }): QuoteLine => ({
  name: "x",
  description: "",
  price: null,
  billing: "unico",
  ...over,
});

test("precio = costo x (1 + margen), en dólares enteros", () => {
  assert.equal(priceWithMargin(320, 60), 512);
  assert.equal(priceWithMargin(350, 40), 490);
  assert.equal(priceWithMargin(200, 0), 200);
  assert.equal(priceWithMargin(20, 40), 28);
  assert.equal(priceWithMargin(1975, 70), 3358); // 3,357.50 redondea hacia arriba
  assert.equal(priceWithMargin(370, 33), 492); // 492.10 sin centavos sueltos
});

test("margen fuera de rango o inválido se acota", () => {
  assert.equal(clampMargin(-5), 0);
  assert.equal(clampMargin("abc"), 0);
  assert.equal(clampMargin(9999), 500);
  assert.equal(clampMargin("45"), 45);
  assert.deepEqual([...MARGIN_PRESETS], [0, 40, 50, 60, 70]);
});

test("applyMargin recalcula todas las líneas con costo, incluso las ajustadas a mano", () => {
  const lines = [
    line({ id: "a", cost: 100, price: 100 }),
    line({ id: "b", cost: 200, price: 999, manualPrice: true }),
    line({ id: "c", price: 77 }), // sin costo: no se toca
    line({ id: "d", cost: null, price: null }), // "A cotizar": no se toca
  ];
  const out = applyMargin(lines, 50);
  assert.equal(out[0].price, 150);
  assert.equal(out[1].price, 300);
  assert.equal(out[1].manualPrice, undefined);
  assert.equal(out[2].price, 77);
  assert.equal(out[3].price, null);
});

test("repriceLine devuelve la línea igual si no tiene costo", () => {
  const l = line({ id: "c", price: 10 });
  assert.equal(repriceLine(l, 60), l);
});

test("ganancia: contrato = costo y precio del período (mensual x meses), sin IVU", () => {
  const lines = [
    line({ id: "u", cost: 400, price: 640 }), // único
    line({ id: "m", cost: 320, price: 512, billing: "mensual" }),
  ];
  const q = { modalidad: "contrato" as const, lines, months: 3, discount: 0, taxEnabled: true, taxRate: 4, depositRate: 0 };
  const t = calcTotals(q);
  const p = calcProfit(q, t);
  assert.equal(p.cost, 400 + 320 * 3); // 1,360
  assert.equal(p.revenue, 640 + 512 * 3); // 2,176 (el IVU no cuenta como ingreso)
  assert.equal(p.profit, 816);
  assert.equal(p.markup, 60);
  assert.equal(p.hasCosts, true);
  assert.equal(p.uncostedLines, 0);
});

test("ganancia: el descuento reduce la ganancia y 'A cotizar' no cuenta", () => {
  const lines = [
    line({ id: "u", cost: 400, price: 640 }),
    line({ id: "v", cost: 999, price: null }),
  ];
  const q = { modalidad: "proyecto" as const, lines, months: 3, discount: 40, taxEnabled: false, taxRate: 4, depositRate: 50 };
  const p = calcProfit(q, calcTotals(q));
  assert.equal(p.cost, 400);
  assert.equal(p.revenue, 600);
  assert.equal(p.profit, 200);
});

test("ganancia: líneas sin costo se reportan y sin ningún costo no hay base", () => {
  const q = {
    modalidad: "proyecto" as const,
    lines: [line({ id: "a", price: 500 })],
    months: 3, discount: 0, taxEnabled: false, taxRate: 4, depositRate: 50,
  };
  const p = calcProfit(q, calcTotals(q));
  assert.equal(p.hasCosts, false);
  assert.equal(p.uncostedLines, 1);
});

test("publicQuote quita costos, ajustes manuales y margen (nada interno llega al PDF)", () => {
  const q = {
    modalidad: "contrato",
    margin: 60,
    lines: [line({ id: "a", cost: 100, price: 160, manualPrice: true })],
    client: { company: "Acme" },
  } as unknown as Quote;
  const pub = publicQuote(q);
  const json = JSON.stringify(pub);
  assert.equal("margin" in pub, false);
  assert.equal("cost" in pub.lines[0], false);
  assert.equal("manualPrice" in pub.lines[0], false);
  assert.equal(pub.lines[0].price, 160);
  assert.doesNotMatch(json, /cost|margin|manualPrice/);
});

test("plazo en letras y número", () => {
  assert.equal(plazoTexto(3), "tres (3) meses");
  assert.equal(plazoTexto(1), "un (1) mes");
  assert.equal(plazoTexto(12), "doce (12) meses");
  assert.equal(plazoTexto(18), "18 meses");
});

test("pagos únicos según el depósito: 0 % = 100% contra entrega", () => {
  assert.equal(pagosUnicosTexto(0), "100% contra entrega del proyecto");
  assert.equal(pagosUnicosTexto(50), "50% al iniciar el proyecto y el balance (50%) a la entrega");
  assert.equal(pagosUnicosTexto(100), "100% al iniciar el proyecto");
});

test("términos por defecto: Stripe como único método y cancelación con los tres meses completos", () => {
  const vars = (deposito: number) => ({ dias: 10, meses: 3, deposito });
  const terms = defaultTerms();
  const text = (id: string, deposito = 50) =>
    interpolate(terms.find((t) => t.id === id)!.body, vars(deposito));

  for (const t of terms) assert.doesNotMatch(t.body, /ATH|transferencia|cheque/i);

  const pagoContrato = text("pago-contrato", 0);
  assert.match(pagoContrato, /Pagos únicos: 100% contra entrega del proyecto/);
  assert.match(pagoContrato, /Servicios recurrentes: pago por adelantado al inicio de cada mes\./);
  assert.match(pagoContrato, /Stripe/);
  assert.match(text("pago-contrato", 50), /Pagos únicos: 50% al iniciar el proyecto y el balance \(50%\) a la entrega/);
  assert.match(text("pago-proyecto", 0), /100% contra entrega del proyecto/);

  const cancel = text("cancelacion-contrato");
  assert.match(cancel, /compromiso mínimo de tres \(3\) meses/);
  assert.match(cancel, /cancelación anticipada/);
  assert.match(cancel, /totalidad de los tres \(3\) meses completos/);
});
