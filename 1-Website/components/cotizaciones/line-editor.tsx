"use client";

import type { Billing, Modalidad, QuoteLine } from "@/lib/cotizaciones/types";
import { Field, btnGhost, inputCls } from "./ui";

export function LineEditor({
  line,
  index,
  total,
  modalidad,
  onChange,
  onRemove,
  onMove,
}: {
  line: QuoteLine;
  index: number;
  total: number;
  modalidad: Modalidad;
  onChange: (patch: Partial<QuoteLine>) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const id = `line-${line.id}`;
  const billingOptions: { value: Billing; label: string }[] = [
    { value: "unico", label: "Pago único" },
    { value: "mensual", label: "Mensual" },
  ];

  return (
    <li className="rounded-xl border border-white/10 bg-signal-graphite p-4">
      <div className="flex items-start gap-3">
        <span className="mt-2 font-mono text-xs text-signal-orange">{String(index + 1).padStart(2, "0")}</span>
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
          <Field label="Servicio" htmlFor={`${id}-name`}>
            <input
              id={`${id}-name`}
              value={line.name}
              maxLength={160}
              onChange={(e) => onChange({ name: e.target.value })}
              className={inputCls}
            />
          </Field>
          <Field label="Precio (USD)" htmlFor={`${id}-price`}>
            <input
              id={`${id}-price`}
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              placeholder="A cotizar"
              value={line.price ?? ""}
              onChange={(e) =>
                onChange({ price: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })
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
