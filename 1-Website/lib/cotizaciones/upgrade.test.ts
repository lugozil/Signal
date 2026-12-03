// Ejecutar: node --test lib/cotizaciones/upgrade.test.ts   (desde 1-Website)
// Cotizaciones guardadas con la versión anterior (2 de diciembre): precios de venta fijos, sin tarifa
// base, sin margen, sin fee de Stripe y con los términos viejos (ATH Móvil, cheque...).

import { test } from "node:test";
import assert from "node:assert/strict";
import { calcTotals } from "./calc.ts";
import { CATALOG } from "./catalog.ts";
import { interpolate } from "./format.ts";
import { applyMargin, needsUpgrade, publicQuote, repriceLine, upgradeQuote } from "./margin.ts";
import { defaultTerms } from "./terms.ts";
import type { Quote } from "./types.ts";

/** Una cotización tal como la guardó la v1: sin cost / manualPrice / margin / stripeFee. */
function legacyQuote(): Quote {
  return {
    number: "SIG-2026-001",
    createdAt: "2026-12-02T10:00:00.000Z",
    updatedAt: "2026-12-02T10:00:00.000Z",
    modalidad: "contrato",
    date: "2026-12-02",
    validityDays: 10,
    preparedBy: "Jeannette",
    client: { company: "Cliente Viejo", contactName: "", contactRole: "", email: "", phone: "", address: "" },
    projectTitle: "Propuesta",
    intro: "",
    objective: "",
    lines: [
      { id: "l1", catalogId: "redes-basico", name: "Redes sociales — Básico", description: "Texto editado para este cliente", price: 625, billing: "mensual" },
      { id: "l2", catalogId: "website", name: "Website (sitio web)", description: "", price: 1500, billing: "unico" },
      { id: "l3", name: "Servicio a medida", description: "", price: 300.5, billing: "unico" },
      { id: "l4", catalogId: "video", name: "Producción de video", description: "", price: null, billing: "unico" },
      { id: "l5", catalogId: "ya-no-existe", name: "Servicio retirado", description: "", price: 99, billing: "unico" },
    ],
    months: 3,
    discount: 0,
    taxEnabled: false,
    taxRate: 4,
    depositRate: 50,
    notes: "",
    terms: [
      { id: "pago-contrato", scope: "contrato", title: "Forma de pago", body: "Aceptamos ATH Móvil, transferencia bancaria, cheque y tarjeta.", enabled: true },
    ],
  };
}

test("una cotización de la versión anterior se reconoce como tal; una nueva o ya actualizada, no", () => {
  const old = legacyQuote();
  assert.equal(needsUpgrade(old), true);
  assert.equal(needsUpgrade({ ...old, number: undefined }), false); // borrador sin guardar
  assert.equal(needsUpgrade({ ...old, stripeFee: true }), false);
  const { quote } = upgradeQuote(old, CATALOG, defaultTerms());
  assert.equal(needsUpgrade(quote), false);
});

test("actualizar: tarifas del catálogo vigente, fee activado y términos nuevos", () => {
  const { quote, summary } = upgradeQuote(legacyQuote(), CATALOG, defaultTerms());
  const [redes, web, medida, video, retirado] = quote.lines;
  assert.equal(redes.cost, 330); // catálogo vigente (antes: precio de venta 625)
  assert.equal(redes.price, 330); // margen 0 hasta que la gerencia elija uno
  assert.equal(web.cost, 510);
  assert.equal(web.price, 510);
  assert.equal(video.cost, 370); // video ya tiene tarifa por defecto: reemplaza el "A cotizar" viejo
  assert.equal(video.price, 370);
  // se conserva lo editado para el cliente
  assert.equal(redes.description, "Texto editado para este cliente");
  assert.equal(redes.billing, "mensual");
  assert.equal(quote.number, "SIG-2026-001");
  // personalizadas y servicios retirados del catálogo no se tocan
  assert.equal(medida.price, 300.5);
  assert.equal(medida.cost, undefined);
  assert.equal(retirado.price, 99);
  assert.deepEqual(summary, { fromCatalog: 3, kept: 2, margin: 0 });
  assert.equal(quote.stripeFee, true);
  assert.equal(quote.margin, 0);
  assert.equal(quote.terms.length, defaultTerms().length);
  for (const t of quote.terms) assert.doesNotMatch(t.body, /ATH|cheque|transferencia/i);
});

test("actualizar y luego elegir margen: todas las líneas, incluso las personalizadas, se recalculan", () => {
  const { quote } = upgradeQuote(legacyQuote(), CATALOG, defaultTerms());
  const out = applyMargin(quote.lines, 40);
  assert.deepEqual(out.map((l) => l.price), [462, 714, 421, 518, 139]); // 300.5 -> base 301 -> 421
  assert.equal(out[2].cost, 301);
  assert.ok(out.every((l) => l.price === null || Number.isInteger(l.price)));
});

test("actualizar conserva el margen que la cotización ya tuviera", () => {
  const { quote, summary } = upgradeQuote({ ...legacyQuote(), margin: 50 }, CATALOG, defaultTerms());
  assert.equal(summary.margin, 50);
  assert.equal(quote.lines[0].price, 495); // 330 x 1.5
  assert.equal(quote.lines[1].price, 765); // 510 x 1.5
});

test("el PDF de una cotización actualizada: precios con margen + 7 %, enteros y sin datos internos", () => {
  const { quote } = upgradeQuote(legacyQuote(), CATALOG, defaultTerms());
  const q = { ...quote, margin: 40, lines: applyMargin(quote.lines, 40), depositRate: 0 };
  const pub = publicQuote(q);
  const json = JSON.stringify({ ...pub, terms: [] });
  assert.doesNotMatch(json, /cost|margin|manualPrice|stripe|fee/i);
  const t = calcTotals(pub);
  const unicos = q.lines.filter((l) => l.billing === "unico").reduce((a, l) => a + (l.price ?? 0), 0);
  const mensual = q.lines.filter((l) => l.billing === "mensual").reduce((a, l) => a + (l.price ?? 0), 0);
  assert.equal(t.oneTime, Math.round(unicos * 1.07));
  assert.equal(t.monthly, Math.round(mensual * 1.07));
  assert.equal(t.balance, t.oneTime); // depósito 0 %: todo a la entrega
  for (const v of [t.oneTime, t.monthly, t.total, t.startPayment]) assert.ok(Number.isInteger(v));
  const pago = interpolate(pub.terms.find((x) => x.id === "pago-contrato")!.body, { dias: 10, meses: 3, deposito: 0 });
  assert.match(pago, /100% contra entrega del proyecto/);
});

test("repriceLine sobre una línea vieja sin actualizar toma el precio viejo como base (por eso existe 'Actualizar')", () => {
  const old = legacyQuote().lines[0]; // precio de venta 625, sin tarifa base
  assert.equal(repriceLine(old, 40).price, 875); // 625 x 1.4: NO es la tarifa nueva (330 x 1.4 = 462)
});
