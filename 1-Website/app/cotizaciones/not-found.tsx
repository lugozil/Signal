import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center pt-16 text-center">
      <span className="kicker">404</span>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">Esta cotización no existe</h1>
      <p className="mt-2 text-signal-mist">Puede que el número esté mal escrito.</p>
      <Link
        href="/cotizaciones"
        className="mt-8 inline-flex min-h-11 items-center rounded-full bg-signal-orange px-6 text-sm font-semibold text-signal-dark hover:bg-signal-orange-light"
      >
        Volver al historial
      </Link>
    </div>
  );
}
