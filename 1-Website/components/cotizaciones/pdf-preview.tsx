"use client";

// Vista previa en vivo: el propio PDF (react-pdf) dentro de un <iframe>. Dos iframes alternados
// evitan el parpadeo al regenerar: el nuevo carga detrás y solo pasa al frente cuando terminó.

import { useEffect, useRef, useState } from "react";
import { usePDF } from "@react-pdf/renderer";
import type { Quote } from "@/lib/cotizaciones/types";
import { QuotePdf } from "./quote-pdf";

const DEBOUNCE_MS = 700;

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

interface View {
  urls: [string | null, string | null];
  /** Iframe visible. */
  front: 0 | 1;
  /** Iframe que está cargando una versión nueva (aún oculto). */
  incoming: 0 | 1 | null;
}

export default function PdfPreview({ quote, fileName }: { quote: Quote; fileName: string }) {
  const debounced = useDebounced(quote, DEBOUNCE_MS);
  const [instance, update] = usePDF({ document: <QuotePdf quote={debounced} /> });

  // Regenerar cuando cambia el contenido (ya con debounce). La primera vez la genera usePDF.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    update(<QuotePdf quote={debounced} />);
    // `update` es estable; solo reaccionamos al contenido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  // Doble búfer: se ajusta durante el render cuando llega un PDF nuevo.
  const [view, setView] = useState<View>({ urls: [null, null], front: 0, incoming: null });
  const url = instance.url;
  if (url && !view.urls.includes(url)) {
    if (view.urls[0] === null) {
      setView({ urls: [url, null], front: 0, incoming: null });
    } else {
      const slot: 0 | 1 = view.front === 0 ? 1 : 0;
      const urls: View["urls"] = [view.urls[0], view.urls[1]];
      urls[slot] = url;
      setView({ urls, front: view.front, incoming: slot });
    }
  }

  const handleLoad = (slot: 0 | 1) =>
    setView((v) => (v.incoming === slot ? { ...v, front: slot, incoming: null } : v));

  const stale = debounced !== quote;
  const busy = stale || instance.loading || view.incoming !== null;
  const canDownload = !!quote.number && !stale && !instance.loading && !!instance.url;

  return (
    <div className="flex h-full min-h-[32rem] flex-col overflow-hidden rounded-2xl border border-white/10 bg-signal-graphite">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <p className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-signal-mist-dim">
            Vista previa del PDF
          </p>
          <p className="truncate text-xs text-signal-mist" aria-live="polite">
            {instance.error
              ? "No se pudo generar el PDF"
              : busy
                ? "Actualizando…"
                : "Al día · lo que ves es lo que se descarga"}
          </p>
        </div>
        {canDownload ? (
          <a
            href={instance.url ?? undefined}
            download={fileName}
            className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-signal-orange px-5 text-sm font-semibold text-signal-dark shadow-glow transition-colors hover:bg-signal-orange-light"
          >
            Descargar PDF
          </a>
        ) : (
          <span
            title={
              !quote.number
                ? "Guarda la cotización para asignarle su número y poder descargarla."
                : "Espera a que termine de actualizarse."
            }
            className="inline-flex min-h-10 shrink-0 cursor-not-allowed items-center rounded-full bg-white/10 px-5 text-sm font-semibold text-signal-mist-dim"
          >
            {!quote.number ? "Guarda para descargar" : "Actualizando…"}
          </span>
        )}
      </div>

      <div className="relative min-h-0 flex-1 bg-neutral-700">
        {instance.error ? (
          <p role="alert" className="p-6 text-sm text-red-300">
            Error al generar el PDF: {String(instance.error)}
          </p>
        ) : (
          ([0, 1] as const).map((slot) =>
            view.urls[slot] ? (
              <iframe
                key={slot}
                src={`${view.urls[slot]}#navpanes=0&view=FitH`}
                title={`Vista previa de la cotización (${slot + 1})`}
                onLoad={() => handleLoad(slot)}
                className={`absolute inset-0 h-full w-full border-0 bg-white ${
                  view.front === slot ? "z-10" : "z-0"
                } ${view.incoming === slot ? "pointer-events-none opacity-0" : ""}`}
              />
            ) : null,
          )
        )}
        {!view.urls[0] && !instance.error && (
          <p className="absolute inset-0 grid place-items-center text-sm text-signal-mist">
            Generando vista previa…
          </p>
        )}
      </div>
    </div>
  );
}
