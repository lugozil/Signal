"use client";

import { useState } from "react";
import { formatMoneyShort } from "@/lib/cotizaciones/format";
import { priceWithMargin } from "@/lib/cotizaciones/margin";
import type { CatalogCategory, CatalogItem } from "@/lib/cotizaciones/types";
import { btnGhost } from "./ui";

export function ServicePicker({
  catalog,
  counts,
  margin,
  onAdd,
  onAddCustom,
}: {
  catalog: CatalogCategory[];
  /** Cuántas veces está ya añadido cada servicio (por id de catálogo). */
  counts: Record<string, number>;
  /** Margen global vigente (%): el precio mostrado ya lo incluye. */
  margin: number;
  onAdd: (item: CatalogItem) => void;
  onAddCustom: () => void;
}) {
  const [active, setActive] = useState(catalog[0]?.id ?? "");
  const category = catalog.find((c) => c.id === active) ?? catalog[0];

  return (
    <div>
      <div role="tablist" aria-label="Categorías de servicios" className="flex flex-wrap gap-2">
        {catalog.map((c) => {
          const added = c.items.reduce((n, i) => n + (counts[i.id] ?? 0), 0);
          const selected = c.id === category?.id;
          return (
            <button
              key={c.id}
              role="tab"
              type="button"
              aria-selected={selected}
              onClick={() => setActive(c.id)}
              className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors ${
                selected
                  ? "border-signal-orange bg-signal-orange/10 text-signal-orange"
                  : "border-white/15 text-signal-mist hover:border-white/40 hover:text-signal-paper"
              }`}
            >
              {c.name}
              {added > 0 && (
                <span className="rounded-full bg-signal-orange px-1.5 text-[0.65rem] font-semibold text-signal-dark">
                  {added}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {category && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2" role="tabpanel">
          {category.items.map((item) => {
            const n = counts[item.id] ?? 0;
            return (
              <li
                key={item.id}
                className={`flex flex-col rounded-xl border p-4 transition-colors ${
                  n > 0 ? "border-signal-orange/50 bg-signal-orange/5" : "border-white/10 bg-signal-graphite"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold leading-snug">{item.name}</h3>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold">
                      {item.cost === null ? "A cotizar" : formatMoneyShort(priceWithMargin(item.cost, margin))}
                    </span>
                    <span className="block font-mono text-[0.6rem] uppercase tracking-wide text-signal-mist-dim">
                      {item.billing === "mensual" ? "por mes" : "pago único"}
                    </span>
                  </span>
                </div>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-signal-mist">{item.description}</p>
                <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-[0.65rem] uppercase tracking-wide text-signal-mist-dim">
                    {item.cost !== null && `Costo ${formatMoneyShort(item.cost)}`}
                    {item.cost !== null && (item.tag || item.adsFee) && " · "}
                    {item.tag ?? (item.adsFee ? "Pauta aparte" : "")}
                  </span>
                  <button type="button" onClick={() => onAdd(item)} className={btnGhost}>
                    {n > 0 ? `+ Añadir otra (${n})` : "+ Añadir"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <button type="button" onClick={onAddCustom} className={`${btnGhost} mt-4 border-dashed`}>
        + Línea personalizada
      </button>
    </div>
  );
}
