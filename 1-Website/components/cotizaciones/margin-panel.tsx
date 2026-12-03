"use client";

// Panel de gerencia: margen de ganancia global y resumen costo vs. precio al cliente.
// Es parte del editor interno; nada de lo que muestra llega al PDF del cliente (ver publicQuote).

import { useState } from "react";
import { formatMoney } from "@/lib/cotizaciones/format";
import {
  MARGIN_MAX,
  MARGIN_PRESETS,
  clampMargin,
  type ProfitSummary,
} from "@/lib/cotizaciones/margin";
import { Card, inputCls } from "./ui";

export function MarginPanel({
  margin,
  onApply,
  profit,
  isContract,
  months,
  lineCount,
}: {
  margin: number;
  /** Aplica el margen a todos los servicios de la cotización. */
  onApply: (margin: number) => void;
  profit: ProfitSummary;
  isContract: boolean;
  months: number;
  lineCount: number;
}) {
  const isPreset = (MARGIN_PRESETS as readonly number[]).includes(margin);
  // null = el campo muestra el margen vigente (si es personalizado); string = lo que se está escribiendo.
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (isPreset ? "" : String(margin));
  const draftValid = draft !== null && draft.trim() !== "" && Number.isFinite(Number(draft));

  function applyPreset(m: number) {
    setDraft(null);
    onApply(m);
  }

  function applyCustom() {
    if (!draftValid) return;
    setDraft(null);
    onApply(clampMargin(draft));
  }

  const atCost = margin === 0 && lineCount > 0;
  const periodLabel = isContract
    ? `contrato de ${months} ${months === 1 ? "mes" : "meses"}`
    : "proyecto puntual";

  return (
    <Card
      step="Interno · gerencia"
      title="Margen de ganancia gerencial"
      aside={
        <span className="rounded-full border border-signal-orange/40 bg-signal-orange/10 px-3 py-1 font-mono text-[0.65rem] uppercase tracking-wide text-signal-orange">
          No sale en el PDF
        </span>
      }
    >
      <p className="text-xs leading-relaxed text-signal-mist">
        Los precios del catálogo son <strong className="font-semibold text-signal-paper">costos internos</strong>. Elija un
        margen y se recalcula el precio al cliente de todos los servicios:{" "}
        <span className="font-mono text-signal-orange">precio = costo × (1 + margen)</span>, redondeado al dólar.
        Después puede ajustar el precio de cada servicio a mano.
      </p>

      <div role="group" aria-label="Margen de ganancia" className="mt-4 flex flex-wrap items-center gap-2">
        {MARGIN_PRESETS.map((m) => {
          const active = margin === m;
          return (
            <button
              key={m}
              type="button"
              aria-pressed={active}
              onClick={() => applyPreset(m)}
              className={`min-h-9 rounded-full border px-4 text-xs font-semibold transition-colors ${
                active
                  ? "border-signal-orange bg-signal-orange text-signal-dark"
                  : "border-white/15 text-signal-paper hover:border-white/40"
              }`}
            >
              {m === 0 ? "0% (Costo interno)" : `+${m}%`}
            </button>
          );
        })}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyCustom();
          }}
          className="flex items-center gap-2"
        >
          <label htmlFor="margin-custom" className="sr-only">
            Porcentaje personalizado
          </label>
          <div className="relative">
            <input
              id="margin-custom"
              type="number"
              inputMode="decimal"
              min={0}
              max={MARGIN_MAX}
              step="any"
              placeholder="% personalizado"
              value={shown}
              onChange={(e) => setDraft(e.target.value)}
              className={`${inputCls} !w-40 !rounded-full !py-2 pr-8 text-xs ${
                !isPreset && draft === null ? "!border-signal-orange" : ""
              }`}
            />
            <span aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-signal-mist-dim">
              %
            </span>
          </div>
          <button
            type="submit"
            disabled={!draftValid}
            className="min-h-9 rounded-full border border-white/15 px-4 text-xs font-medium text-signal-paper transition-colors hover:border-white/40 disabled:opacity-40"
          >
            Aplicar
          </button>
        </form>
      </div>

      <p className="mt-3 text-[0.7rem] text-signal-mist-dim" aria-live="polite">
        Margen vigente:{" "}
        <span className="font-semibold text-signal-paper">{margin === 0 ? "0% (costo interno)" : `+${margin}% sobre el costo`}</span>
        {profit.manualLines > 0 && (
          <>
            {" "}
            · {profit.manualLines} {profit.manualLines === 1 ? "servicio ajustado" : "servicios ajustados"} a mano (al elegir un
            margen se vuelven a calcular)
          </>
        )}
      </p>

      {atCost && (
        <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-xs text-amber-200">
          Margen en 0%: los precios del PDF son el costo interno. Elija un margen antes de enviar la cotización al cliente.
        </p>
      )}

      {/* Costo interno vs. precio final */}
      <div className="mt-5 rounded-xl border border-dashed border-white/15 bg-signal-graphite p-4">
        <p className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-signal-mist-dim">
          Referencia interna · {periodLabel}
        </p>
        {profit.hasCosts ? (
          <dl className="mt-3 grid gap-4 sm:grid-cols-3">
            <Stat label="Costo interno total" value={formatMoney(profit.cost)} />
            <Stat label="Precio final al cliente" value={formatMoney(profit.revenue)} />
            <Stat
              label="Ganancia neta estimada"
              value={formatMoney(profit.profit)}
              tone={profit.profit < 0 ? "bad" : profit.profit > 0 ? "good" : "plain"}
              note={profit.markup === null ? undefined : `${profit.markup}% sobre el costo`}
            />
          </dl>
        ) : (
          <p className="mt-2 text-xs text-signal-mist">
            {lineCount === 0
              ? "Añada servicios del catálogo para ver el costo y la ganancia estimada."
              : "Ningún servicio tiene costo interno (cotización anterior o líneas personalizadas): no hay base para estimar la ganancia."}
          </p>
        )}
        {profit.hasCosts && (
          <p className="mt-3 text-[0.7rem] leading-snug text-signal-mist-dim">
            Precio sin IVU y con el descuento aplicado.
            {profit.uncostedLines > 0 &&
              ` ${profit.uncostedLines} ${profit.uncostedLines === 1 ? "línea sin costo interno cuenta" : "líneas sin costo interno cuentan"} con costo $0.`}
          </p>
        )}
      </div>
    </Card>
  );
}

function Stat({
  label,
  value,
  note,
  tone = "plain",
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "plain" | "good" | "bad";
}) {
  const color = tone === "good" ? "text-emerald-300" : tone === "bad" ? "text-red-300" : "text-signal-paper";
  return (
    <div>
      <dt className="text-[0.7rem] text-signal-mist-dim">{label}</dt>
      <dd className={`mt-0.5 text-xl font-bold tracking-tight ${color}`}>{value}</dd>
      {note && <p className="text-[0.7rem] text-signal-mist-dim">{note}</p>}
    </div>
  );
}
