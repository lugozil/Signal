// Ejecutar: node --test lib/cotizaciones/margin.test.ts   (desde 1-Website)

import { test } from "node:test";
import assert from "node:assert/strict";
import { calcTotals } from "./calc.ts";
import { pagosUnicosTexto, plazoTexto, interpolate } from "./format.ts";
import {
  MARGIN_PRESETS,
  STRIPE_FEE_PERCENT,
  addFee,
  applyMargin,
  applyStripeFee,
  baseRate,
  calcFeeBreakdown,
  calcProfit,
  clampMargin,
  patchLine,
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

test("applyMargin parte de la tarifa base ACTUAL de cada línea, también de las ajustadas a mano", () => {
  const lines = [
    line({ id: "a", cost: 100, price: 100 }),
    line({ id: "b", cost: 200, price: 999, manualPrice: true }),
    line({ id: "c", price: 77 }), // sin tarifa base explícita: su precio actual pasa a ser la base
    line({ id: "d", cost: null, price: null }), // "A cotizar": sin base, no se toca
  ];
  const out = applyMargin(lines, 50);
  assert.equal(out[0].price, 150);
  assert.equal(out[1].price, 300);
  assert.equal(out[1].manualPrice, undefined);
  assert.equal(out[2].cost, 77);
  assert.equal(out[2].price, 116); // 115.5 redondea al entero
  assert.equal(out[3].price, null);
});

test("tarifa base editada a mano: los botones de % la usan (y no el costo del catálogo)", () => {
  // Catálogo: 320. El usuario edita la tarifa base a 400 (el editor recalcula con el margen vigente).
  let l = line({ id: "x", cost: 320, price: priceWithMargin(320, 0) });
  l = { ...l, cost: 400, price: priceWithMargin(400, 0), manualPrice: undefined };
  for (const [pct, esperado] of [[0, 400], [40, 560], [50, 600], [60, 640], [70, 680], [33, 532]] as const) {
    assert.equal(repriceLine(l, pct).price, esperado, `+${pct}%`);
    assert.equal(repriceLine(l, pct).cost, 400, "la tarifa base no cambia con el margen");
  }
});

test("escenario del reporte: editar la tarifa base y luego pulsar +40/+50/+60/+70 recalcula desde ESA base", () => {
  let l = line({ id: "x", catalogId: "redes-basico", cost: 320, price: 320 }); // del catálogo, margen 0
  l = patchLine(l, { cost: 450 }, 0); // el usuario edita la tarifa base a mano
  assert.equal(l.cost, 450);
  assert.equal(l.price, 450);
  for (const [pct, esperado] of [[40, 630], [50, 675], [60, 720], [70, 765], [0, 450]] as const) {
    l = repriceLine(l, pct);
    assert.equal(l.price, esperado, `+${pct}%`);
    assert.equal(l.cost, 450);
  }
});

test("editar la tarifa base recalcula con el margen vigente; vaciarla deja la línea en 'A cotizar'", () => {
  const l = line({ id: "x", cost: 100, price: 140 });
  assert.equal(patchLine(l, { cost: 200 }, 40).price, 280);
  assert.equal(patchLine(l, { cost: 200.4 }, 40).cost, 200); // enteros
  assert.equal(patchLine(l, { cost: null }, 40).price, null);
  // lo último que se edita gana: un ajuste manual previo se descarta al cambiar la base
  const manual = line({ id: "x", cost: 100, price: 999, manualPrice: true });
  const out = patchLine(manual, { cost: 100 }, 40);
  assert.equal(out.price, 140);
  assert.equal(out.manualPrice, undefined);
  // cambios que no tocan la base se aplican tal cual
  assert.equal(patchLine(manual, { price: 500, manualPrice: true }, 40).price, 500);
  assert.equal(patchLine(l, { name: "Otro" }, 40).price, 140);
});

test("ajuste puntual del precio: se respeta hasta el siguiente margen global y no toca a las demás líneas", () => {
  const a = line({ id: "a", cost: 100, price: 140 });
  const b = line({ id: "b", cost: 200, price: 280 });
  const ajustada = { ...a, price: 175, manualPrice: true }; // el usuario fija 175 a mano
  const lines = [ajustada, b];
  assert.equal(lines[0].price, 175);
  assert.equal(lines[1].price, 280); // la otra línea sigue igual
  const out = applyMargin(lines, 50); // un clic de margen global vuelve a calcular desde la base
  assert.deepEqual(out.map((l) => l.price), [150, 300]);
  assert.equal(out[0].manualPrice, undefined);
});

test("repriceLine devuelve la línea igual si no tiene ni tarifa base ni precio", () => {
  const l = line({ id: "c", price: null });
  assert.equal(repriceLine(l, 60), l);
  assert.equal(baseRate(l), null);
  assert.equal(baseRate(line({ id: "d", cost: 40, price: 90 })), 40);
  assert.equal(baseRate(line({ id: "e", price: 90.4 })), 90);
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

test("publicQuote quita tarifa base, ajustes manuales, margen y fee (nada interno llega al PDF)", () => {
  const q = {
    modalidad: "contrato",
    margin: 60,
    stripeFee: true,
    lines: [line({ id: "a", cost: 100, price: 160, manualPrice: true })],
    client: { company: "Acme" },
  } as unknown as Quote;
  const pub = publicQuote(q);
  const json = JSON.stringify(pub);
  assert.equal("margin" in pub, false);
  assert.equal("stripeFee" in pub, false);
  assert.equal("cost" in pub.lines[0], false);
  assert.equal("manualPrice" in pub.lines[0], false);
  assert.doesNotMatch(json, /cost|margin|manualPrice|stripe|fee/i);
});

test("sin fee (cotizaciones anteriores) el precio del PDF no cambia", () => {
  const q = { modalidad: "proyecto", lines: [line({ id: "a", cost: 100, price: 160 })] } as unknown as Quote;
  assert.equal(publicQuote(q).lines[0].price, 160);
});

test("fee de Stripe: el PDF lleva el precio con margen x 1.07, redondeado al entero", () => {
  assert.equal(STRIPE_FEE_PERCENT, 7);
  const q = {
    modalidad: "proyecto",
    stripeFee: true,
    lines: [line({ id: "a", cost: 2000, price: 2800 })],
  } as unknown as Quote;
  assert.equal(publicQuote(q).lines[0].price, 2996); // 2,800 x 1.07
  // Una línea sin precio ("A cotizar") queda igual.
  const q2 = { ...q, lines: [line({ id: "a", price: 100 }), line({ id: "b", price: null })] } as unknown as Quote;
  assert.deepEqual(publicQuote(q2).lines.map((l) => l.price), [107, null]);
});

test("fee: las líneas del PDF suman exactamente round(total x 1.07), sin desfases de redondeo", () => {
  const casos = [
    [50, 50, 50],
    [320, 370, 140, 120, 150],
    [28, 28, 28, 28, 28, 28, 28],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [610],
    [0, 0, 5],
  ];
  for (const prices of casos) {
    const out = addFee(prices);
    const total = prices.reduce((a, b) => a + b, 0);
    assert.equal(out.reduce((a, b) => a + b, 0), Math.round(total * 1.07), prices.join("+"));
    out.forEach((v, i) => {
      assert.ok(Number.isInteger(v));
      assert.ok(Math.abs(v - prices[i] * 1.07) < 1, "ninguna línea se aleja un dólar de su precio exacto");
    });
  }
});

test("fee en contrato: pagos únicos y mensualidad se redondean por separado y cuadran con calcTotals", () => {
  const q = {
    modalidad: "contrato",
    stripeFee: true,
    months: 3,
    lines: [
      line({ id: "u1", price: 490 }),
      line({ id: "u2", price: 700 }),
      line({ id: "m1", price: 448, billing: "mensual" }),
      line({ id: "m2", price: 168, billing: "mensual" }),
    ],
  } as unknown as Quote;
  const pub = applyStripeFee(q);
  const unicos = pub.filter((l) => l.billing === "unico").reduce((a, l) => a + (l.price as number), 0);
  const mensual = pub.filter((l) => l.billing === "mensual").reduce((a, l) => a + (l.price as number), 0);
  assert.equal(unicos, Math.round(1190 * 1.07)); // 1,273
  assert.equal(mensual, Math.round(616 * 1.07)); // 659
});

test("desglose interno: tarifa base -> con margen -> fee -> total final", () => {
  const q = {
    modalidad: "proyecto" as const,
    stripeFee: true,
    months: 3,
    lines: [line({ id: "a", cost: 2000, price: 2800 })],
  };
  const b = calcFeeBreakdown(q);
  assert.equal(b.enabled, true);
  assert.equal(b.columns.length, 1);
  assert.deepEqual(
    { cost: b.columns[0].cost, withMargin: b.columns[0].withMargin, fee: b.columns[0].fee, final: b.columns[0].final },
    { cost: 2000, withMargin: 2800, fee: 196, final: 2996 },
  );
});

test("desglose interno en contrato: columnas de únicos, mensualidad y contrato completo", () => {
  const q = {
    modalidad: "contrato" as const,
    stripeFee: true,
    months: 3,
    lines: [
      line({ id: "u", cost: 500, price: 700 }),
      line({ id: "m", cost: 320, price: 448, billing: "mensual" }),
    ],
  };
  const b = calcFeeBreakdown(q);
  assert.deepEqual(b.columns.map((c) => c.key), ["unico", "mensual", "total"]);
  const [u, m, t] = b.columns;
  assert.equal(u.final, 749); // 700 x 1.07
  assert.equal(m.final, 479); // 448 x 1.07 = 479.36
  assert.equal(t.cost, 500 + 320 * 3);
  assert.equal(t.withMargin, 700 + 448 * 3);
  assert.equal(t.final, 749 + 479 * 3);
  assert.equal(t.fee, t.final - t.withMargin);
});

test("desglose interno sin fee: el total final es el precio con margen", () => {
  const b = calcFeeBreakdown({
    modalidad: "proyecto",
    months: 3,
    lines: [line({ id: "a", cost: 100, price: 140 })],
  });
  assert.equal(b.enabled, false);
  assert.equal(b.columns[0].fee, 0);
  assert.equal(b.columns[0].final, 140);
});

test("el PDF del cliente (react-pdf) no recibe ni menciona el fee: totales calculados sobre precios absorbidos", () => {
  const q = {
    modalidad: "proyecto",
    stripeFee: true,
    months: 3,
    discount: 0,
    taxEnabled: false,
    taxRate: 4,
    depositRate: 0,
    margin: 40,
    lines: [line({ id: "a", cost: 2000, price: 2800 })],
  } as unknown as Quote;
  const t = calcTotals(publicQuote(q));
  assert.equal(t.total, 2996);
  assert.equal(t.balance, 2996);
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
