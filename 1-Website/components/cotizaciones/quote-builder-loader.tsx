"use client";

// El constructor solo se renderiza en el navegador (no hay nada útil que prerenderizar: depende
// del borrador local y del generador de PDF). Así puede leer localStorage al iniciar sin
// provocar diferencias de hidratación.

import dynamic from "next/dynamic";

export const QuoteBuilderLoader = dynamic(
  () => import("./quote-builder").then((m) => m.QuoteBuilder),
  {
    ssr: false,
    loading: () => (
      <div className="grid min-h-[60vh] place-items-center text-sm text-signal-mist">
        Cargando el generador de cotizaciones…
      </div>
    ),
  },
);
