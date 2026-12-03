"use client";

import { formatMoney } from "@/lib/cotizaciones/format";
import { hasCost } from "@/lib/cotizaciones/margin";
import type { Billing, Modalidad, QuoteLine } from "@/lib/cotizaciones/types";
import { Field, btnGhost, inputCls } from "./ui";

export function LineEditor({
  line,
  index,
  total,
  modalidad,
  margin,
  pdfPrice,
  feeEnabled,
  onChange,
  onRemove,
  onMove,
  onResetPrice,
}: {
  line: QuoteLine;
  index: number;
  total: number;
  modalidad: Modalidad;
  /** Margen global vigente (%), solo para mostrar la referencia interna. */
  margin: number;
  /** Precio de esta línea tal como sale en el PDF (con el fee de Stripe ya absorbido). */
  pdfPrice: number | null;
  /** La cotización suma el fee de Stripe a los precios del PDF. */
  feeEnabled: boolean;
  onChange: (patch: Partial<QuoteLine>) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  /** Vuelve a calcular el precio con el margen global (descarta el ajuste manual). */
  onResetPrice: () => void;
}) {
  const id = `line-${line.id}`;
  const base = hasCost(line) ? line.cost : null;
  const gain = base !== null && line.price !== null ? line.price - base : null;
  const gainPct = gain !== null && base !== null && base > 0 ? Math.round((gain / base) * 1000) / 10 : null;
  const billingOptions: { value: Billing; label: string }[] = [
    { value: "unico", label: "Pago único" },
    { value: "mensual", label: "Mensual" },
  ];
  // Montos siempre en dólares enteros.
  const toWhole = (raw: string): number | null => (raw === "" ? null : Math.max(0, Math.round(Number(raw)) || 0));

  return (
    <li className="rounded-xl border border-white/10 bg-signal-graphite p-4">
      <div className="flex items-start gap-3">
        <span className="mt-2 font-mono text-xs text-signal-orange">{String(index + 1).padStart(2, "0")}</span>
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
          <Field label="Servicio" htmlFor={`${id}-name`} className="sm:col-span-2">
            <input
              id={`${id}-name`}
              value={line.name}
              maxLength={160}
              onChange={(e) => onChange({ name: e.target.value })}
              className={inputCls}
            />
          </Field>

          {/* Tarifa base: es la base de todo cálculo de esta línea; interna, no sale en el PDF */}
          <Field
            label="Tarifa base (USD) · interno"
            htmlFor={`${id}-cost`}
            className="print:hidden"
            hint="Parte del catálogo; si la edita, esta pasa a ser la base de los botones de margen."
          >
            <input
              id={`${id}-cost`}
              type="number"
              inputMode="numeric"
              min={0}
              step="1"
              placeholder="A cotizar"
              value={line.cost ?? ""}
              onChange={(e) => onChange({ cost: toWhole(e.target.value) })}
              className={inputCls}
            />
          </Field>
          <Field
            label="Precio con margen (USD)"
            htmlFor={`${id}-price`}
            hint={
              line.manualPrice
                ? "Ajustado a mano: el próximo margen global lo vuelve a calcular."
                : `Tarifa base + ${margin}%. Puede ajustarlo a mano.`
            }
          >
            <input
              id={`${id}-price`}
              type="number"
              inputMode="numeric"
              min={0}
              step="1"
              placeholder="A cotizar"
              value={line.price ?? ""}
              onChange={(e) =>
                onChange({
                  price: toWhole(e.target.value),
                  // Con tarifa base, escribir el precio lo fija a mano (hasta el próximo margen global).
                  manualPrice: base !== null ? true : undefined,
                })
              }
              className={inputCls}
            />
          </Field>

          <Field
            label="Descripción"
            htmlFor={`${id}-desc`}
            className="sm:col-span-2"
            hint="Puede ampliarla o ajustarla: lo que escriba aquí sale tal cual en el PDF."
          >
            <textarea
              id={`${id}-desc`}
              value={line.description}
              rows={3}
              maxLength={1500}
              onChange={(e) => onChange({ description: e.target.value })}
              className={`${inputCls} resize-y leading-relaxed`}
            />
          </Field>

          {/* Referencia interna: no sale en el PDF ni en la impresión */}
          <div className="rounded-xl border border-dashed border-white/15 px-3 py-2.5 sm:col-span-2 print:hidden">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <p className="text-xs text-signal-mist" aria-live="polite">
                {gain === null ? (
                  <span className="text-signal-mist-dim">
                    {line.price === null
                      ? "Sin precio: no suma a la ganancia."
                      : "Sin tarifa base: al elegir un margen, el precio actual pasa a ser la base."}
                  </span>
                ) : (
                  <>
                    Ganancia{" "}
                    <span className={`font-semibold ${gain < 0 ? "text-red-300" : "text-emerald-300"}`}>
                      {formatMoney(gain)}
                    </span>
                    {gainPct !== null && <span className="text-signal-mist-dim"> ({gainPct}% sobre la base)</span>}
                  </>
                )}
              </p>
              {line.price !== null && (
                <p className="text-xs text-signal-mist">
                  En el PDF{" "}
                  <span className="font-semibold text-signal-paper">{pdfPrice === null ? "—" : formatMoney(pdfPrice)}</span>
                  {feeEnabled && <span className="text-signal-mist-dim"> (incluye fee de Stripe)</span>}
                </p>
              )}
              {base !== null && line.manualPrice && (
                <button type="button" onClick={onResetPrice} className={btnGhost}>
                  ↺ Volver a +{margin}%
                </button>
              )}
              <span className="ml-auto font-mono text-[0.6rem] uppercase tracking-wide text-signal-mist-dim">
                Solo interno
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3">
        {modalidad === "contrato" ? (
          <div role="group" aria-label="Tipo de cobro" className="inline-flex rounded-full border border-white/15 p-0.5">
            {billingOptions.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={line.billing === o.value}
                onClick={() => onChange({ billing: o.value })}
                className={`min-h-8 rounded-full px-3.5 text-xs font-medium transition-colors ${
                  line.billing === o.value
                    ? "bg-signal-orange text-signal-dark"
                    : "text-signal-mist hover:text-signal-paper"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="font-mono text-[0.65rem] uppercase tracking-wide text-signal-mist-dim">
            Proyecto puntual · pago único
          </span>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0}
            aria-label={`Subir ${line.name}`}
            className={btnGhost}
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === total - 1}
            aria-label={`Bajar ${line.name}`}
            className={btnGhost}
          >
            ↓
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Quitar ${line.name}`}
            className={`${btnGhost} hover:border-red-400/60 hover:text-red-300`}
          >
            Quitar
          </button>
        </div>
      </div>
    </li>
  );
}
