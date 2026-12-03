"use client";

// Panel de gerencia: margen de ganancia global y resumen costo vs. precio al cliente.
// Es parte del editor interno; nada de lo que muestra llega al PDF del cliente (ver publicQuote) y todo
// el panel se oculta al imprimir (`print:hidden`). Incluye el desglose del fee de Stripe (+7 %).

import { useState } from "react";
import { formatMoney } from "@/lib/cotizaciones/format";
import {
  MARGIN_MAX,
  MARGIN_PRESETS,
  STRIPE_FEE_PERCENT,
  clampMargin,
  type FeeBreakdown,
  type ProfitSummary,
} from "@/lib/cotizaciones/margin";
import { Card, Toggle, inputCls } from "./ui";

export function MarginPanel({
  margin,
  onApply,
  profit,
  fee,
  onToggleFee,
  isContract,
  months,
  lineCount,
}: {
  margin: number;
  /** Aplica el margen a todos los servicios de la cotización. */
  onApply: (margin: number) => void;
  profit: ProfitSummary;
  /** Desglose interno del fee de Stripe (+7 %). */
  fee: FeeBreakdown;
  onToggleFee: (enabled: boolean) => void;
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
    <div className="print:hidden">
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
        Los precios del catálogo son <strong className="font-semibold text-signal-paper">tarifas base internas</strong> y
        cada servicio puede tener la suya editada. Elija un margen y se recalcula el precio de todos los servicios desde su
        tarifa base actual:{" "}
        <span className="font-mono text-signal-orange">precio = tarifa base × (1 + margen)</span>, redondeado al dólar
        entero. Después puede ajustar el precio de cada servicio a mano.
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
          Margen en 0%: los precios del PDF son la tarifa base interna. Elija un margen antes de enviar la cotización al cliente.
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
            <Stat label="Precio con margen" value={formatMoney(profit.revenue)} />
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
            Precio con margen, sin fee de Stripe ni IVU y con el descuento aplicado.
            {profit.uncostedLines > 0 &&
              ` ${profit.uncostedLines} ${profit.uncostedLines === 1 ? "línea sin costo interno cuenta" : "líneas sin costo interno cuentan"} con costo $0.`}
          </p>
        )}
      </div>

      <StripeFeeBlock fee={fee} margin={margin} onToggle={onToggleFee} />
    </Card>
    </div>
  );
}

/** Fee de Stripe (+7 %): nota interna y desglose paso a paso en tiempo real. Nunca llega al PDF. */
function StripeFeeBlock({
  fee,
  margin,
  onToggle,
}: {
  fee: FeeBreakdown;
  margin: number;
  onToggle: (enabled: boolean) => void;
}) {
  const marginLabel = margin === 0 ? "sin margen" : `+${margin}%`;
  const cols = fee.columns;
  return (
    <div className="mt-5 rounded-xl border border-signal-orange/40 bg-signal-orange/5 p-4 print:hidden">
      <p className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-signal-orange">
        Nota interna · Fee de Stripe (+{STRIPE_FEE_PERCENT}%)
      </p>
      <p className="mt-2 text-sm font-medium leading-relaxed text-signal-paper">
        Nota interna: Al monto final con margen se le sumará un {STRIPE_FEE_PERCENT}% adicional por concepto de comisión de
        facturación automática en Stripe.
      </p>
      <p className="mt-1 text-[0.7rem] leading-snug text-signal-mist-dim">
        El cliente no ve el {STRIPE_FEE_PERCENT}% en ninguna parte: el PDF solo muestra los montos finales, con el fee ya
        incluido en cada precio.
      </p>

      <div className="mt-3">
        <Toggle
          id="stripe-fee"
          checked={fee.enabled}
          onChange={onToggle}
          label={`Sumar el ${STRIPE_FEE_PERCENT}% de Stripe a los precios del PDF`}
        />
        {!fee.enabled && (
          <p className="mt-2 text-[0.7rem] text-amber-200">
            Desactivado: los precios del PDF son los precios con margen, sin el fee. Las cotizaciones anteriores al fee se
            abren así para no cambiar lo que ya se envió.
          </p>
        )}
      </div>

      {cols.length === 0 ? (
        <p className="mt-4 text-xs text-signal-mist">Añada servicios con precio para ver el desglose.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[26rem] border-collapse text-left text-xs">
            <thead>
              <tr className="text-signal-mist-dim">
                <th scope="col" className="w-[44%] pb-2 pr-3 font-medium">
                  Paso a paso (en vivo)
                </th>
                {cols.map((c) => (
                  <th key={c.key} scope="col" className="pb-2 pl-3 text-right font-medium">
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="align-top">
              <FeeRow step="1" label="Costo base de servicios" cells={cols.map((c) => ({ main: fee.hasCosts ? formatMoney(c.cost) : "—" }))} />
              <FeeRow
                step="2"
                label={`Total con margen gerencial (${marginLabel})`}
                cells={cols.map((c) => {
                  // Porcentaje efectivo: coincide con el margen global salvo que haya precios ajustados a mano.
                  const pct = c.cost > 0 ? Math.round(((c.withMargin - c.cost) / c.cost) * 1000) / 10 : null;
                  return {
                    main: formatMoney(c.withMargin),
                    sub: pct === null ? undefined : `${formatMoney(c.cost)} + ${pct}% = ${formatMoney(c.withMargin)}`,
                  };
                })}
              />
              <FeeRow
                step="3"
                label={`Fee de Stripe (+${STRIPE_FEE_PERCENT}%)`}
                cells={cols.map((c) => ({
                  main: fee.enabled ? `+${formatMoney(c.fee)}` : "—",
                  sub: !fee.enabled
                    ? undefined
                    : c.key === "total" && cols.length > 1
                      ? "suma de los cobros"
                      : `${STRIPE_FEE_PERCENT}% de ${formatMoney(c.withMargin)}`,
                }))}
              />
              <FeeRow
                strong
                step="="
                label="Total final con fee de Stripe"
                cells={cols.map((c) => ({
                  main: formatMoney(c.final),
                  sub: !fee.enabled
                    ? undefined
                    : c.key === "total" && cols.length > 1
                      ? "suma de los cobros"
                      : `${formatMoney(c.withMargin)} × 1.${String(STRIPE_FEE_PERCENT).padStart(2, "0")}`,
                }))}
              />
            </tbody>
          </table>
        </div>
      )}
      {cols.length > 0 && (
        <p className="mt-3 text-[0.7rem] leading-snug text-signal-mist-dim">
          Cada cobro (pagos únicos y mensualidad) se redondea al dólar entero. Es el monto que el PDF cobra, antes de
          descuento e IVU. La ganancia estimada de arriba no cuenta el fee: es un traspaso a Stripe.
        </p>
      )}
    </div>
  );
}

function FeeRow({
  step,
  label,
  cells,
  strong,
}: {
  step: string;
  label: string;
  cells: { main: string; sub?: string }[];
  strong?: boolean;
}) {
  return (
    <tr className={`border-t border-white/10 ${strong ? "text-signal-paper" : "text-signal-mist"}`}>
      <th scope="row" className="py-2 pr-3 text-left font-normal">
        <span className="mr-2 font-mono text-signal-orange">{step}</span>
        <span className={strong ? "font-semibold" : ""}>{label}</span>
      </th>
      {cells.map((c, i) => (
        <td key={i} className="py-2 pl-3 text-right">
          <span className={strong ? "text-base font-bold text-signal-orange" : "font-semibold text-signal-paper"}>
            {c.main}
          </span>
          {c.sub && <span className="block text-[0.65rem] text-signal-mist-dim">{c.sub}</span>}
        </td>
      ))}
    </tr>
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
