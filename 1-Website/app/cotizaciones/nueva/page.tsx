import type { Metadata } from "next";
import { requireLogin } from "@/lib/cotizaciones/auth";
import { CATALOG } from "@/lib/cotizaciones/catalog";
import { TEAM } from "@/lib/cotizaciones/company";
import { newQuote } from "@/lib/cotizaciones/defaults";
import { QuoteBuilderLoader } from "@/components/cotizaciones/quote-builder-loader";

export const metadata: Metadata = { title: "Nueva cotización" };
export const dynamic = "force-dynamic";

export default async function NuevaCotizacionPage() {
  await requireLogin();
  return <QuoteBuilderLoader initial={newQuote()} catalog={CATALOG} team={[...TEAM]} />;
}
