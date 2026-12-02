// Piezas de UI compartidas por el formulario de cotizaciones (mismos estilos que components/qr/qr-form.tsx).

import type { ReactNode } from "react";

export const inputCls =
  "w-full rounded-xl border border-white/10 bg-signal-graphite px-4 py-2.5 text-sm text-signal-paper placeholder:text-signal-mist-dim outline-none transition-colors focus:border-signal-orange";

export const labelCls = "mb-1.5 block text-xs font-medium text-signal-mist";

export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-signal-orange px-7 text-sm font-semibold text-signal-dark shadow-glow transition-colors hover:bg-signal-orange-light disabled:opacity-60";

export const btnGhost =
  "inline-flex min-h-9 items-center justify-center rounded-full border border-white/15 px-4 text-xs font-medium text-signal-paper transition-colors hover:border-white/40 disabled:opacity-40";

export function Field({
  label,
  htmlFor,
  hint,
  className = "",
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className={labelCls}>
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-[0.7rem] leading-snug text-signal-mist-dim">{hint}</p>}
    </div>
  );
}

export function Card({
  step,
  title,
  aside,
  children,
}: {
  step: string;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="bento-card p-5 sm:p-6">
      <header className="mb-5 flex items-start justify-between gap-4">
        <div>
          <span className="kicker">{step}</span>
          <h2 className="mt-2 text-lg font-semibold tracking-tight">{title}</h2>
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  id: string;
}) {
  return (
    <label htmlFor={id} className="inline-flex cursor-pointer items-center gap-3 text-sm">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span className="relative h-6 w-11 rounded-full bg-white/15 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-signal-paper after:transition-transform peer-checked:bg-signal-orange peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-signal-orange/60" />
      <span>{label}</span>
    </label>
  );
}
