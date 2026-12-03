"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { saveQuoteAction } from "@/app/cotizaciones/actions";
import { calcTotals } from "@/lib/cotizaciones/calc";
import { formatMoney, pdfFileName } from "@/lib/cotizaciones/format";
import {
  applyMargin,
  applyStripeFee,
  calcFeeBreakdown,
  calcProfit,
  needsUpgrade,
  patchLine as patchLineWith,
  priceWithMargin,
  publicQuote,
  repriceLine,
  upgradeQuote,
} from "@/lib/cotizaciones/margin";
import { defaultTerms } from "@/lib/cotizaciones/terms";
import type {
  CatalogCategory,
  CatalogItem,
  Modalidad,
  Quote,
  QuoteClient,
  QuoteLine,
  TermBlock,
} from "@/lib/cotizaciones/types";
import { LineEditor } from "./line-editor";
import { MarginPanel } from "./margin-panel";
import PdfPreview from "./pdf-preview";
import { ServicePicker } from "./service-picker";
import { Card, Field, Toggle, btnGhost, btnPrimary, inputCls } from "./ui";

// v3: los borradores v2 traían las tarifas base anteriores al ajuste del 2026-12-03 (+$10 / +$30 / video 370).
const DRAFT_KEY = "signal-cotizacion-borrador-v3";

const uid = () => Math.random().toString(36).slice(2, 10);

const MODALIDADES: { value: Modalidad; title: string; text: string }[] = [
  {
    value: "contrato",
    title: "Contrato",
    text: "Servicios recurrentes con compromiso mínimo, más pagos únicos de arranque.",
  },
  {
    value: "proyecto",
    title: "Proyecto puntual",
    text: "Un trabajo específico con pago único. No genera ingreso recurrente.",
  },
];

function isDraft(value: unknown): value is Partial<Quote> {
  return (
    !!value &&
    typeof value === "object" &&
    Array.isArray((value as Quote).lines) &&
    typeof (value as Quote).modalidad === "string"
  );
}

/** Borrador guardado en este navegador, mezclado con los valores por defecto. */
function loadDraft(initial: Quote): Quote | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isDraft(parsed)) return null;
    return {
      ...initial,
      ...parsed,
      client: { ...initial.client, ...(parsed.client ?? {}) },
      terms: Array.isArray(parsed.terms) && parsed.terms.length > 0 ? parsed.terms : initial.terms,
    };
  } catch {
    return null; // borrador ilegible o sin almacenamiento: se ignora
  }
}

export function QuoteBuilder({
  initial,
  catalog,
  team,
  duplicatedFrom,
  justCreated,
}: {
  initial: Quote;
  catalog: CatalogCategory[];
  team: string[];
  duplicatedFrom?: string;
  justCreated?: boolean;
}) {
  const router = useRouter();
  const isNew = !initial.number;
  // Este componente solo se renderiza en el navegador (ver quote-builder-loader.tsx),
  // por eso puede leer el borrador local directamente al crear el estado.
  const [start] = useState(() => {
    const draft = isNew ? loadDraft(initial) : null;
    return { quote: draft ?? initial, restored: draft !== null };
  });
  const [quote, setQuote] = useState<Quote>(start.quote);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initial));
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    justCreated
      ? "Cotización guardada. Ya puede descargar el PDF."
      : duplicatedFrom
        ? `Copia de ${duplicatedFrom}. Ajuste lo necesario y descargue el PDF.`
        : start.restored
          ? "Recuperamos el borrador que tenía a medias en este navegador."
          : null,
  );
  const [pending, startTransition] = useTransition();

  // Totales internos: precios con margen, sin el fee de Stripe (base de la ganancia).
  const internalTotals = useMemo(() => calcTotals(quote), [quote]);
  const margin = quote.margin ?? 0;
  const profit = useMemo(() => calcProfit(quote, internalTotals), [quote, internalTotals]);
  const feeBreakdown = useMemo(() => calcFeeBreakdown(quote), [quote]);
  // Precio de cada línea tal como saldrá en el PDF (con el fee de Stripe ya absorbido), solo para el editor.
  const pdfPrices = useMemo(() => {
    const map: Record<string, number | null> = {};
    for (const l of quote.stripeFee ? applyStripeFee(quote) : quote.lines) map[l.id] = l.price;
    return map;
  }, [quote]);
  // El PDF solo recibe lo que ve el cliente (sin tarifa base, margen ni fee, que ya va dentro de los
  // precios). Se reutiliza el mismo objeto mientras el contenido público no cambie, para no regenerar
  // la vista previa por ajustes internos.
  const publicJson = useMemo(() => JSON.stringify(publicQuote(quote)), [quote]);
  const clientQuote = useMemo(() => JSON.parse(publicJson) as Quote, [publicJson]);
  // Totales del cliente: son los que imprime el PDF (los de la barra superior).
  const totals = useMemo(() => calcTotals(clientQuote), [clientQuote]);
  const dirty = useMemo(() => JSON.stringify(quote) !== savedJson, [quote, savedJson]);

  // --- Borrador local (solo cotizaciones nuevas) --------------------------------------------
  useEffect(() => {
    if (!isNew || !dirty) return;
    const id = setTimeout(() => {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(quote));
      } catch {
        /* sin almacenamiento: no pasa nada */
      }
    }, 600);
    return () => clearTimeout(id);
  }, [quote, isNew, dirty]);

  function clearDraft() {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* noop */
    }
  }

  function discardDraft() {
    clearDraft();
    setQuote(initial);
    setNotice(null);
  }

  // Aviso al cerrar la pestaña con cambios sin guardar.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // --- Edición ----------------------------------------------------------------------------
  const patch = (p: Partial<Quote>) => setQuote((q) => ({ ...q, ...p }));
  const patchClient = (p: Partial<QuoteClient>) =>
    setQuote((q) => ({ ...q, client: { ...q.client, ...p } }));
  const patchLine = (id: string, p: Partial<QuoteLine>) =>
    setQuote((q) => ({
      ...q,
      lines: q.lines.map((l) => (l.id === id ? patchLineWith(l, p, q.margin ?? 0) : l)),
    }));
  /** Pasa una cotización guardada con la versión anterior a las reglas vigentes (no se guarda hasta pulsar Guardar). */
  const upgradeToCurrent = () => {
    const { quote: upgraded, summary } = upgradeQuote(quote, catalog, defaultTerms());
    setQuote(upgraded);
    setNotice(
      `Cotización actualizada: ${summary.fromCatalog} ${summary.fromCatalog === 1 ? "servicio tomó" : "servicios tomaron"} la tarifa base nueva del catálogo` +
        (summary.kept > 0
          ? `, ${summary.kept} se ${summary.kept === 1 ? "conservó" : "conservaron"} tal cual (personalizados: su precio actual será la base al elegir un margen)`
          : "") +
        `; los términos son los vigentes y el fee de Stripe está activo. Ahora elija el margen (+40, +50…) y pulse Guardar cambios.`,
    );
  };
  /** Aplica el margen global a la tarifa base actual de cada servicio (reemplaza los ajustes manuales). */
  const applyGlobalMargin = (m: number) =>
    setQuote((q) => ({ ...q, margin: m, lines: applyMargin(q.lines, m) }));
  const resetLinePrice = (id: string) =>
    setQuote((q) => ({
      ...q,
      lines: q.lines.map((l) => (l.id === id ? repriceLine(l, q.margin ?? 0) : l)),
    }));
  const removeLine = (id: string) => setQuote((q) => ({ ...q, lines: q.lines.filter((l) => l.id !== id) }));
  const moveLine = (index: number, dir: -1 | 1) =>
    setQuote((q) => {
      const lines = [...q.lines];
      const target = index + dir;
      if (target < 0 || target >= lines.length) return q;
      [lines[index], lines[target]] = [lines[target], lines[index]];
      return { ...q, lines };
    });
  const addFromCatalog = (item: CatalogItem) =>
    setQuote((q) => ({
      ...q,
      lines: [
        ...q.lines,
        {
          id: uid(),
          catalogId: item.id,
          name: item.name,
          description: item.description,
          // El catálogo trae la tarifa base inicial (editable); el precio ya lleva el margen vigente.
          cost: item.cost,
          price: item.cost === null ? null : priceWithMargin(item.cost, q.margin ?? 0),
          billing: item.billing,
          adsFee: item.adsFee,
        },
      ],
    }));
  const addCustom = () =>
    setQuote((q) => ({
      ...q,
      lines: [
        ...q.lines,
        { id: uid(), name: "Nuevo servicio", description: "", price: null, billing: "unico" },
      ],
    }));
  const patchTerm = (id: string, p: Partial<TermBlock>) =>
    setQuote((q) => ({ ...q, terms: q.terms.map((t) => (t.id === id ? { ...t, ...p } : t)) }));

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const l of quote.lines) if (l.catalogId) c[l.catalogId] = (c[l.catalogId] ?? 0) + 1;
    return c;
  }, [quote.lines]);

  // --- Guardar ------------------------------------------------------------------------------
  function save() {
    setError(null);
    startTransition(async () => {
      const res = await saveQuoteAction(quote.number ?? null, quote);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      clearDraft();
      if (res.created) {
        router.replace(`/cotizaciones/editar/${res.number}?nuevo=1`);
        return;
      }
      setSavedJson(JSON.stringify(quote));
      setSavedAt(new Date(res.updatedAt));
      setNotice(null);
    });
  }

  const visibleTerms = quote.terms.filter((t) => t.scope === "comun" || t.scope === quote.modalidad);
  const fileName = pdfFileName(quote.number, quote.client.company);

  const saveLabel = pending ? "Guardando…" : isNew ? "Guardar cotización" : "Guardar cambios";
  const status = pending
    ? "Guardando…"
    : dirty
      ? "Cambios sin guardar"
      : savedAt
        ? `Guardado ${savedAt.toLocaleTimeString("es-PR", { hour: "2-digit", minute: "2-digit" })}`
        : isNew
          ? "Sin guardar"
          : "Todo guardado";

  return (
    <div>
      {/* Barra superior */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <span className="kicker">{quote.number ?? "Nueva cotización"}</span>
          <h1 className="mt-2 truncate text-2xl font-bold tracking-tight sm:text-3xl">
            {quote.client.company.trim() || "Nueva cotización"}
          </h1>
          <p className={`mt-1 text-xs ${dirty ? "text-signal-orange" : "text-signal-mist-dim"}`} aria-live="polite">
            {status}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="text-right">
            <p className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-signal-mist-dim">
              {totals.isContract && totals.monthly > 0 ? "Inversión mensual" : "Total"}
            </p>
            <p className="text-2xl font-bold leading-none tracking-tight">
              {formatMoney(totals.isContract && totals.monthly > 0 ? totals.monthlyWithTax : totals.total)}
            </p>
            {totals.isContract && totals.monthly > 0 && (
              <p className="mt-1 text-[0.7rem] text-signal-mist-dim">
                {totals.oneTimeTotal > 0 ? `+ ${formatMoney(totals.oneTimeTotal)} pagos únicos · ` : ""}
                mínimo {totals.months} {totals.months === 1 ? "mes" : "meses"}
              </p>
            )}
          </div>
          <button type="button" onClick={save} disabled={pending} className={btnPrimary}>
            {saveLabel}
          </button>
        </div>
      </div>

      {notice && (
        <p
          role="status"
          className="mb-4 flex items-center justify-between gap-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200"
        >
          <span>{notice}</span>
          <span className="flex shrink-0 gap-3">
            {isNew && dirty && (
              <button type="button" onClick={discardDraft} className="underline underline-offset-2">
                Descartar borrador
              </button>
            )}
            <button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso">
              ✕
            </button>
          </span>
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}
      {needsUpgrade(quote) && (
        <section
          aria-label="Cotización de la versión anterior"
          className="mb-4 rounded-xl border border-signal-orange/40 bg-signal-orange/10 px-4 py-4 print:hidden"
        >
          <p className="text-sm font-semibold text-signal-paper">Esta cotización se guardó con la versión anterior</p>
          <p className="mt-1 text-xs leading-relaxed text-signal-mist">
            Conserva los precios de venta viejos, sin tarifa base ni fee, y los términos anteriores. Al actualizarla, los
            servicios del catálogo toman la <strong className="font-semibold text-signal-paper">tarifa base nueva</strong> (con el
            margen de la cotización, hoy {margin}%), se restauran los <strong className="font-semibold text-signal-paper">términos
            vigentes</strong> y se activa el fee de Stripe. Se conservan cliente, textos, descripciones y servicios
            personalizados. No cambia nada hasta que pulse <em>Guardar cambios</em>.
          </p>
          <button type="button" onClick={upgradeToCurrent} className={`${btnPrimary} mt-3 !min-h-10 !px-5`}>
            Actualizar a la versión nueva
          </button>
        </section>
      )}
      {totals.pendingPrices > 0 && (
        <p className="mb-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          {totals.pendingPrices === 1
            ? "Hay 1 servicio sin precio: saldrá como “A cotizar” en el PDF y no suma al total."
            : `Hay ${totals.pendingPrices} servicios sin precio: saldrán como “A cotizar” en el PDF y no suman al total.`}
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        {/* ---------------- Formulario ---------------- */}
        <div className="space-y-6">
          <Card step="Paso 1" title="Tipo de cotización">
            <div role="radiogroup" aria-label="Modalidad" className="grid gap-3 sm:grid-cols-2">
              {MODALIDADES.map((m) => {
                const selected = quote.modalidad === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => patch({ modalidad: m.value })}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? "border-signal-orange bg-signal-orange/10"
                        : "border-white/10 bg-signal-graphite hover:border-white/30"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        {m.value === "contrato" ? `Contrato de ${quote.months} meses` : m.title}
                      </span>
                      <span
                        className={`h-3.5 w-3.5 rounded-full border-2 ${
                          selected ? "border-signal-orange bg-signal-orange" : "border-white/30"
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="mt-1.5 block text-xs leading-relaxed text-signal-mist">{m.text}</span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card step="Paso 2" title="Cliente y documento">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Cliente / empresa *" htmlFor="company" className="sm:col-span-2">
                <input
                  id="company"
                  value={quote.client.company}
                  maxLength={160}
                  onChange={(e) => patchClient({ company: e.target.value })}
                  placeholder="Ej.: Cupeyville School"
                  className={inputCls}
                />
              </Field>
              <Field label="Responsable (a quién va dirigida)" htmlFor="contactName">
                <input
                  id="contactName"
                  value={quote.client.contactName}
                  maxLength={120}
                  onChange={(e) => patchClient({ contactName: e.target.value })}
                  placeholder="Nombre y apellido"
                  className={inputCls}
                />
              </Field>
              <Field label="Cargo" htmlFor="contactRole">
                <input
                  id="contactRole"
                  value={quote.client.contactRole}
                  maxLength={120}
                  onChange={(e) => patchClient({ contactRole: e.target.value })}
                  placeholder="Ej.: Directora de mercadeo"
                  className={inputCls}
                />
              </Field>
              <Field label="Correo" htmlFor="email">
                <input
                  id="email"
                  type="email"
                  value={quote.client.email}
                  maxLength={160}
                  onChange={(e) => patchClient({ email: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Teléfono" htmlFor="phone">
                <input
                  id="phone"
                  type="tel"
                  value={quote.client.phone}
                  maxLength={60}
                  onChange={(e) => patchClient({ phone: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Dirección (opcional)" htmlFor="address" className="sm:col-span-2">
                <input
                  id="address"
                  value={quote.client.address}
                  maxLength={300}
                  onChange={(e) => patchClient({ address: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Proyecto o título de la propuesta" htmlFor="projectTitle" className="sm:col-span-2">
                <input
                  id="projectTitle"
                  value={quote.projectTitle}
                  maxLength={200}
                  onChange={(e) => patch({ projectTitle: e.target.value })}
                  placeholder="Ej.: Expansión de portafolio y posicionamiento de marca"
                  className={inputCls}
                />
              </Field>
              <Field label="Fecha" htmlFor="date">
                <input
                  id="date"
                  type="date"
                  value={quote.date}
                  onChange={(e) => e.target.value && patch({ date: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Preparada por" htmlFor="preparedBy">
                <input
                  id="preparedBy"
                  list="team-list"
                  value={quote.preparedBy}
                  maxLength={120}
                  onChange={(e) => patch({ preparedBy: e.target.value })}
                  placeholder="Nombre de quien firma por SIGNAL"
                  className={inputCls}
                />
                <datalist id="team-list">
                  {team.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </Field>
            </div>
          </Card>

          <Card
            step="Paso 3"
            title="Servicios"
            aside={
              <span className="rounded-full bg-white/5 px-3 py-1 font-mono text-xs text-signal-mist">
                {quote.lines.length} {quote.lines.length === 1 ? "línea" : "líneas"}
              </span>
            }
          >
            <ServicePicker
              catalog={catalog}
              counts={counts}
              margin={margin}
              onAdd={addFromCatalog}
              onAddCustom={addCustom}
            />

            <div className="mt-6 border-t border-white/10 pt-5">
              <h3 className="text-sm font-semibold">En esta cotización</h3>
              {quote.lines.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-signal-mist">
                  Aún no hay servicios. Añada los que necesite desde el catálogo de arriba.
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {quote.lines.map((line, i) => (
                    <LineEditor
                      key={line.id}
                      line={line}
                      index={i}
                      total={quote.lines.length}
                      modalidad={quote.modalidad}
                      margin={margin}
                      pdfPrice={pdfPrices[line.id] ?? null}
                      feeEnabled={quote.stripeFee === true}
                      onChange={(p) => patchLine(line.id, p)}
                      onRemove={() => removeLine(line.id)}
                      onMove={(d) => moveLine(i, d)}
                      onResetPrice={() => resetLinePrice(line.id)}
                    />
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <MarginPanel
            margin={margin}
            onApply={applyGlobalMargin}
            profit={profit}
            fee={feeBreakdown}
            onToggleFee={(on) => patch({ stripeFee: on ? true : undefined })}
            isContract={internalTotals.isContract}
            months={internalTotals.months}
            lineCount={quote.lines.length}
          />

          <Card step="Paso 4" title="Condiciones y textos">
            <div className="grid gap-4 sm:grid-cols-2">
              {quote.modalidad === "contrato" && (
                <Field label="Duración del contrato (meses)" htmlFor="months">
                  <input
                    id="months"
                    type="number"
                    min={1}
                    max={60}
                    value={quote.months}
                    onChange={(e) => patch({ months: Math.max(1, Math.min(60, Math.trunc(Number(e.target.value)) || 1)) })}
                    className={inputCls}
                  />
                </Field>
              )}
              <Field label="Validez de la propuesta (días)" htmlFor="validity">
                <input
                  id="validity"
                  type="number"
                  min={1}
                  max={365}
                  value={quote.validityDays}
                  onChange={(e) => patch({ validityDays: Math.max(1, Math.min(365, Math.trunc(Number(e.target.value)) || 1)) })}
                  className={inputCls}
                />
              </Field>
              <Field label="Depósito para iniciar (%)" htmlFor="deposit" hint="Sobre los pagos únicos. Con 0 % todo se cobra a la entrega.">
                <input
                  id="deposit"
                  type="number"
                  min={0}
                  max={100}
                  value={quote.depositRate}
                  onChange={(e) => patch({ depositRate: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                  className={inputCls}
                />
              </Field>
              <Field label="Descuento (USD)" htmlFor="discount" hint="Se aplica al pago de inicio.">
                <input
                  id="discount"
                  type="number"
                  min={0}
                  step="1"
                  value={quote.discount || ""}
                  placeholder="0"
                  onChange={(e) => patch({ discount: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
                  className={inputCls}
                />
              </Field>
              <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                <Toggle
                  id="tax"
                  checked={quote.taxEnabled}
                  onChange={(v) => patch({ taxEnabled: v })}
                  label="Incluir IVU"
                />
                {quote.taxEnabled && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="taxRate" className="text-xs text-signal-mist">
                      Porcentaje
                    </label>
                    <input
                      id="taxRate"
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={quote.taxRate}
                      onChange={(e) => patch({ taxRate: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                      className={`${inputCls} !w-24`}
                    />
                    <span className="text-xs text-signal-mist-dim">% (4 % es el B2B)</span>
                  </div>
                )}
              </div>
              <Field
                label="Apertura (nuestro enfoque)"
                htmlFor="intro"
                className="sm:col-span-2"
                hint="Párrafo con borde naranja al inicio del PDF. Déjelo vacío para omitirlo."
              >
                <textarea
                  id="intro"
                  rows={4}
                  maxLength={2000}
                  value={quote.intro}
                  onChange={(e) => patch({ intro: e.target.value })}
                  className={`${inputCls} resize-y leading-relaxed`}
                />
              </Field>
              <Field
                label="Objetivo de la propuesta"
                htmlFor="objective"
                className="sm:col-span-2"
                hint="Opcional. Ej.: Captar 5 nuevas propiedades y construir la identidad digital de la marca."
              >
                <textarea
                  id="objective"
                  rows={3}
                  maxLength={3000}
                  value={quote.objective}
                  onChange={(e) => patch({ objective: e.target.value })}
                  className={`${inputCls} resize-y leading-relaxed`}
                />
              </Field>
              <Field label="Notas adicionales" htmlFor="notes" className="sm:col-span-2" hint="Opcional. Sale como sección “Notas”.">
                <textarea
                  id="notes"
                  rows={3}
                  maxLength={3000}
                  value={quote.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                  className={`${inputCls} resize-y leading-relaxed`}
                />
              </Field>
            </div>
          </Card>

          <Card step="Paso 5" title="Términos legales y privacidad">
            <p className="mb-4 text-xs leading-relaxed text-signal-mist">
              Desactive los bloques que no apliquen o edite su texto para esta cotización. Puede usar{" "}
              <code className="font-mono text-signal-orange">{"{dias}"}</code>,{" "}
              <code className="font-mono text-signal-orange">{"{meses}"}</code>,{" "}
              <code className="font-mono text-signal-orange">{"{plazo}"}</code> (“tres (3) meses”),{" "}
              <code className="font-mono text-signal-orange">{"{deposito}"}</code> y{" "}
              <code className="font-mono text-signal-orange">{"{pagos_unicos}"}</code> (cambia solo según el depósito):
              se reemplazan por los valores de arriba.
            </p>
            <ul className="space-y-2">
              {visibleTerms.map((t) => (
                <li key={t.id} className="rounded-xl border border-white/10 bg-signal-graphite">
                  <details>
                    <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                      <input
                        type="checkbox"
                        checked={t.enabled}
                        onChange={(e) => patchTerm(t.id, { enabled: e.target.checked })}
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Incluir “${t.title}” en el PDF`}
                        className="h-4 w-4 accent-[#ff5a00]"
                      />
                      <span className={`flex-1 text-sm font-medium ${t.enabled ? "" : "text-signal-mist-dim line-through"}`}>
                        {t.title}
                      </span>
                      <span className="font-mono text-[0.65rem] uppercase tracking-wide text-signal-mist-dim">
                        Editar
                      </span>
                    </summary>
                    <div className="space-y-3 border-t border-white/5 px-4 pb-4 pt-3">
                      <Field label="Título" htmlFor={`t-${t.id}-title`}>
                        <input
                          id={`t-${t.id}-title`}
                          value={t.title}
                          maxLength={120}
                          onChange={(e) => patchTerm(t.id, { title: e.target.value })}
                          className={inputCls}
                        />
                      </Field>
                      <Field label="Texto" htmlFor={`t-${t.id}-body`}>
                        <textarea
                          id={`t-${t.id}-body`}
                          rows={5}
                          maxLength={4000}
                          value={t.body}
                          onChange={(e) => patchTerm(t.id, { body: e.target.value })}
                          className={`${inputCls} resize-y leading-relaxed`}
                        />
                      </Field>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </Card>

          <div className="flex flex-wrap items-center gap-3 pb-4">
            <button type="button" onClick={save} disabled={pending} className={btnPrimary}>
              {saveLabel}
            </button>
            <Link href="/cotizaciones" className={btnGhost}>
              Volver al historial
            </Link>
          </div>
        </div>

        {/* ---------------- Vista previa ---------------- */}
        <div className="xl:sticky xl:top-20 xl:h-[calc(100vh-6.5rem)]">
          <PdfPreview quote={clientQuote} fileName={fileName} />
        </div>
      </div>
    </div>
  );
}
