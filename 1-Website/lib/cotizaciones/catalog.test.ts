// Ejecutar: node --test lib/cotizaciones/catalog.test.ts   (desde 1-Website)
// Fija las tarifas base por defecto del catálogo (lista de Miguel del 2026-12-03, ajustada el mismo día:
// +$10 en servicios individuales salvo Ads Fee Google/Meta, +$30 en planes integrales, video en 370).

import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG } from "./catalog.ts";
import { priceWithMargin } from "./margin.ts";

const BASE: Record<string, number> = {
  // Branding e identidad
  "logo-guia": 210, "branding-arranque": 360, "branding-profesional": 410, "branding-premium": 710,
  // Marketing digital y publicidad
  "redes-basico": 330, "redes-intermedio": 380, "ads-google": 140, "ads-meta": 120,
  "artes-ads": 160, "estrategia-publicitaria": 90, "edicion-video": 30,
  // Web, tecnología y automatización
  website: 510, "agentes-ia": 410, crm: 410, automatizaciones: 260, "email-sms": 160,
  "soporte-it": 210, auditoria: 260, "search-console": 160, "crm-soporte-it": 260,
  // Producción audiovisual
  video: 370,
  // Planes integrales
  "plan-silver": 640, "plan-gold": 1310, "plan-platinum": 2005,
};

test("tarifas base por defecto del catálogo", () => {
  const items = CATALOG.flatMap((c) => c.items);
  assert.deepEqual(
    Object.fromEntries(items.map((i) => [i.id, i.cost])),
    BASE,
  );
});

test("Ads Fee Google y Meta no suben; todo servicio del catálogo tiene tarifa (ya no hay 'A cotizar')", () => {
  const items = CATALOG.flatMap((c) => c.items);
  assert.equal(items.find((i) => i.id === "ads-google")?.cost, 140);
  assert.equal(items.find((i) => i.id === "ads-meta")?.cost, 120);
  assert.ok(items.every((i) => typeof i.cost === "number"));
});

test("producción de video: 370 por defecto, y con margen se calcula como cualquier otra tarifa base", () => {
  assert.equal(priceWithMargin(370, 0), 370);
  assert.equal(priceWithMargin(370, 40), 518);
});
