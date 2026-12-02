import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireLogin } from "@/lib/cotizaciones/auth";
import { CATALOG } from "@/lib/cotizaciones/catalog";
import { TEAM } from "@/lib/cotizaciones/company";
import { getQuote } from "@/lib/cotizaciones/store";
import { QuoteBuilderLoader } from "@/components/cotizaciones/quote-builder-loader";

export const metadata: Metadata = { title: "Editar cotización" };
export const dynamic = "force-dynamic";

export default async function EditarCotizacionPage({
  params,
  searchParams,
}: {
  params: Promise<{ number: string }>;
  searchParams: Promise<{ duplicada?: string; nuevo?: string }>;
}) {
  await requireLogin();
  const { number } = await params;
  const quote = await getQuote(number);
  if (!quote) notFound();
  const { duplicada, nuevo } = await searchParams;

  return (
    <QuoteBuilderLoader
      // La clave fuerza un estado limpio al pasar de una cotización a otra.
      key={quote.number}
      initial={quote}
      catalog={CATALOG}
      team={[...TEAM]}
      duplicatedFrom={duplicada}
      justCreated={nuevo === "1"}
    />
  );
}
