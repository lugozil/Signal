import Link from "next/link";
import { requireLogin } from "@/lib/cotizaciones/auth";
import { listQuotes } from "@/lib/cotizaciones/store";
import { calcTotals } from "@/lib/cotizaciones/calc";
import { MODALIDAD_LABEL } from "@/lib/cotizaciones/copy";
import { formatDateLong, formatMoney } from "@/lib/cotizaciones/format";
import { publicQuote } from "@/lib/cotizaciones/margin";
import { duplicateQuoteAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function CotizacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireLogin();
  const q = ((await searchParams).q ?? "").trim();
  const all = await listQuotes();
  const needle = q.toLowerCase();
  const items = needle
    ? all.filter((r) =>
        [r.number, r.client.company, r.client.contactName, r.projectTitle].some((v) =>
          v.toLowerCase().includes(needle),
        ),
      )
    : all;

  return (
    <>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="kicker">Cotizaciones</span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Historial</h1>
          <p className="mt-2 max-w-xl text-signal-mist">
            Cada cotización queda guardada con su número. Ábrela para editar precios o descripciones y
            descargar el PDF, o duplícala para partir de una ya armada.
          </p>
        </div>
        <form action="/cotizaciones" className="w-full sm:w-72">
          <label htmlFor="q" className="sr-only">
            Buscar
          </label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Buscar por cliente, número o proyecto…"
            className="w-full rounded-full border border-white/10 bg-signal-graphite px-5 py-3 text-sm outline-none placeholder:text-signal-mist-dim focus:border-signal-orange"
          />
        </form>
      </div>

      <p className="mt-8 font-mono text-xs uppercase tracking-wide text-signal-mist-dim">
        {items.length} {items.length === 1 ? "cotización" : "cotizaciones"}
        {q && ` para “${q}”`}
      </p>

      {items.length === 0 ? (
        <div className="bento-card mt-4 flex flex-col items-center px-6 py-16 text-center">
          <p className="text-lg font-semibold">{q ? "No hay resultados." : "Aún no hay cotizaciones."}</p>
          <p className="mt-1 text-signal-mist">
            {q ? "Prueba con otra búsqueda." : "Arma la primera en un par de minutos."}
          </p>
          {!q && (
            <Link
              href="/cotizaciones/nueva"
              className="mt-6 inline-flex min-h-11 items-center rounded-full bg-signal-orange px-6 text-sm font-semibold text-signal-dark hover:bg-signal-orange-light"
            >
              + Nueva cotización
            </Link>
          )}
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((r) => {
            // Los montos del historial son los del PDF del cliente (con el fee de Stripe ya absorbido).
            const t = calcTotals(publicQuote(r));
            return (
              <li key={r.number} className="bento-card flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-mono text-xs text-signal-orange">{r.number}</span>
                  <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-[0.65rem] uppercase tracking-wide text-signal-mist">
                    {r.modalidad === "contrato" ? `Contrato ${t.months} meses` : "Proyecto"}
                  </span>
                </div>
                <h2 className="mt-3 truncate text-lg font-semibold" title={r.client.company}>
                  {r.client.company}
                </h2>
                <p className="truncate text-sm text-signal-mist" title={r.projectTitle}>
                  {r.projectTitle || MODALIDAD_LABEL[r.modalidad]}
                </p>
                {t.isContract && t.monthlyWithTax > 0 ? (
                  // Contrato con mensualidad: lo que se ve es lo que paga el cliente cada mes;
                  // el total del compromiso mínimo va abajo, pequeño.
                  <>
                    <p className="mt-4 text-2xl font-bold tracking-tight">
                      {formatMoney(t.monthlyWithTax)}
                      <span className="ml-1 text-sm font-semibold text-signal-mist">/ mes</span>
                    </p>
                    <p className="text-[0.65rem] leading-snug text-signal-mist-dim">
                      Contrato mínimo de {t.months} {t.months === 1 ? "mes" : "meses"}: {formatMoney(t.total)}
                      {t.oneTimeTotal > 0 && ` (incluye ${formatMoney(t.oneTimeTotal)} en pagos únicos)`}
                      {t.pendingPrices > 0 && ` · ${t.pendingPrices} sin precio`}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-4 text-2xl font-bold tracking-tight">{formatMoney(t.total)}</p>
                    <p className="text-[0.65rem] leading-snug text-signal-mist-dim">
                      Pago único
                      {t.pendingPrices > 0 && ` · ${t.pendingPrices} sin precio`}
                    </p>
                  </>
                )}
                <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/5 pt-4">
                  <span className="text-xs text-signal-mist-dim">{formatDateLong(r.date)}</span>
                  <div className="flex gap-2">
                    <form action={duplicateQuoteAction}>
                      <input type="hidden" name="number" value={r.number} />
                      <button
                        type="submit"
                        className="rounded-full border border-white/15 px-4 py-1.5 text-xs font-medium hover:border-white/40"
                      >
                        Duplicar
                      </button>
                    </form>
                    <Link
                      href={`/cotizaciones/editar/${r.number}`}
                      className="rounded-full bg-white/10 px-4 py-1.5 text-xs font-medium hover:bg-white/20"
                    >
                      Abrir
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
