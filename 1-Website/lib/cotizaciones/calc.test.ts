// Ejecutar: node --test lib/cotizaciones/calc.test.ts   (desde 1-Website)

import { test } from "node:test";
import assert from "node:assert/strict";
import { calcTotals } from "./calc.ts";

type Input = Parameters<typeof calcTotals>[0];

const line = (price: number | null, billing: "unico" | "mensual", id = String(Math.random())) => ({
  id,
  name: "x",
  description: "",
  price,
  billing,
});

const base: Input = {
  modalidad: "contrato",
  lines: [line(750, "unico"), line(625, "mensual")],
  months: 3,
  discount: 0,
  taxEnabled: false,
  taxRate: 4,
  depositRate: 50,
};

test("contrato: pagos únicos + mensualidad x meses", () => {
  const t = calcTotals(base);
  assert.equal(t.oneTime, 750);
  assert.equal(t.monthly, 625);
  assert.equal(t.recurringTotal, 1875);
  assert.equal(t.subtotal, 2625);
  assert.equal(t.total, 2625);
  assert.equal(t.tax, 0);
  assert.equal(t.deposit, 375);
  assert.equal(t.balance, 375);
  assert.equal(t.firstMonth, 625);
  assert.equal(t.monthlyWithTax, 625);
  assert.equal(t.startPayment, 1000);
});

test("proyecto: todo cuenta como pago único y no hay mensualidades", () => {
  const t = calcTotals({ ...base, modalidad: "proyecto" });
  assert.equal(t.isContract, false);
  assert.equal(t.months, 1);
  assert.equal(t.oneTime, 1375);
  assert.equal(t.monthly, 0);
  assert.equal(t.total, 1375);
  assert.equal(t.deposit, 688); // 687.5 redondea al entero
  assert.equal(t.balance, 687);
  assert.equal(t.deposit + t.balance, t.total);
  assert.equal(t.firstMonth, 0);
});

test("descuento: se aplica primero a los pagos únicos y el total cuadra", () => {
  const t = calcTotals({ ...base, discount: 100 });
  assert.equal(t.discount, 100);
  assert.equal(t.net, 2525);
  assert.equal(t.deposit, 325);
  assert.equal(t.balance, 325);
  assert.equal(t.firstMonth, 625);
  assert.equal(t.total, 2525);
});

test("descuento mayor que los pagos únicos: el sobrante baja la primera mensualidad", () => {
  const t = calcTotals({ ...base, discount: 900 });
  assert.equal(t.deposit, 0);
  assert.equal(t.balance, 0);
  assert.equal(t.firstMonth, 475);
  assert.equal(t.total, 1725);
  assert.equal(t.startPayment, 475);
});

test("descuento excesivo se acota a pagos únicos + primera mensualidad", () => {
  const t = calcTotals({ ...base, discount: 5000 });
  assert.equal(t.discount, 1375);
  assert.equal(t.firstMonth, 0);
  assert.equal(t.total, 1250);
});

test("IVU 4 %: sin centavos (1,146.02 + 45.84 se redondea a 1,146 + 46 = 1,192)", () => {
  const t = calcTotals({
    modalidad: "proyecto",
    lines: [line(1146.02, "unico")],
    months: 3,
    discount: 0,
    taxEnabled: true,
    taxRate: 4,
    depositRate: 50,
  });
  assert.equal(t.net, 1146);
  assert.equal(t.tax, 46);
  assert.equal(t.total, 1192);
  assert.equal(t.deposit + t.balance, t.total);
});

test("todo monto sale en dólares enteros, aun con precios, descuento e IVU con decimales", () => {
  const t = calcTotals({
    modalidad: "contrato",
    lines: [line(333.33, "unico"), line(99.5, "unico"), line(412.49, "mensual")],
    months: 3,
    discount: 17.6,
    taxEnabled: true,
    taxRate: 4,
    depositRate: 33,
  });
  for (const [key, value] of Object.entries(t)) {
    if (key === "taxRate" || typeof value !== "number") continue;
    assert.ok(Number.isInteger(value), `${key} = ${value} no es entero`);
  }
  assert.equal(t.deposit + t.balance + t.firstMonth + (t.months - 1) * t.monthlyWithTax, t.total);
});

test("IVU en contrato: el total es la suma del calendario de pagos", () => {
  const t = calcTotals({ ...base, taxEnabled: true, taxRate: 4 });
  const schedule = t.deposit + t.balance + t.firstMonth + (t.months - 1) * t.monthlyWithTax;
  assert.equal(Math.round(schedule * 100), Math.round(t.total * 100));
  assert.equal(t.taxRate, 4);
  assert.equal(Math.round((t.net + t.tax) * 100), Math.round(t.total * 100));
});

test("líneas sin precio cuentan como 0 y se reportan", () => {
  const t = calcTotals({ ...base, lines: [line(null, "unico"), line(500, "mensual")] });
  assert.equal(t.pendingPrices, 1);
  assert.equal(t.oneTime, 0);
  assert.equal(t.total, 1500);
});

test("meses y depósito fuera de rango se acotan", () => {
  const t = calcTotals({ ...base, months: 0, depositRate: 250 });
  assert.equal(t.months, 1);
  assert.equal(t.deposit, 750);
  assert.equal(t.balance, 0);
});

test("sin líneas: todo en cero", () => {
  const t = calcTotals({ ...base, lines: [] });
  assert.equal(t.total, 0);
  assert.equal(t.pendingPrices, 0);
});

test("desglose de pagos únicos: descuento, IVU y total (para el resumen del PDF)", () => {
  const t = calcTotals({ ...base, discount: 100, taxEnabled: true, taxRate: 4 });
  assert.equal(t.oneTimeDiscount, 100);
  assert.equal(t.oneTimeTax, 26); // 4 % de (750 - 100)
  assert.equal(t.oneTimeTotal, 676);
  assert.equal(t.oneTimeTotal, t.deposit + t.balance);
});

test("descuento mayor que los pagos únicos: solo 750 cae en los pagos únicos", () => {
  const t = calcTotals({ ...base, discount: 900 });
  assert.equal(t.oneTimeDiscount, 750);
  assert.equal(t.oneTimeTotal, 0);
});

test("depósito 0 %: al firmar solo va la 1.ª mensualidad y todo lo único queda para la entrega", () => {
  const t = calcTotals({ ...base, depositRate: 0 });
  assert.equal(t.deposit, 0);
  assert.equal(t.balance, 750);
  assert.equal(t.startPayment, 625);
  assert.equal(t.firstMonth, 625);
  assert.equal(t.total, 2625);
});

test("depósito 0 % en proyecto: todo a la entrega", () => {
  const t = calcTotals({ ...base, modalidad: "proyecto", depositRate: 0 });
  assert.equal(t.deposit, 0);
  assert.equal(t.balance, 1375);
});
