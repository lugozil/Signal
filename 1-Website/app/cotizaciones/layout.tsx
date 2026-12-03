import type { Metadata } from "next";
import Link from "next/link";
import { JetBrains_Mono, Poppins } from "next/font/google";
import { LogoMark } from "@/components/logo-mark";
import { isLoggedIn } from "@/lib/cotizaciones/auth";
import { logoutAction } from "./actions";
import "../globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

// Todo el panel depende de la cookie de sesión: nunca se prerenderiza.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Cotizaciones — SIGNAL", template: "%s — SIGNAL Cotizaciones" },
  description: "Generador de cotizaciones del equipo SIGNAL.",
  robots: { index: false, follow: false },
};

export default async function CotizacionesLayout({ children }: { children: React.ReactNode }) {
  const loggedIn = await isLoggedIn();

  return (
    // suppressHydrationWarning: extensiones del navegador (p. ej. LanguageTool) añaden atributos a <html>
    // antes de que React hidrate y disparaban un aviso de hidratación falso. Solo afecta a este elemento.
    <html
      lang="es"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${poppins.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased">
        <header className="sticky top-0 z-40 border-b border-white/5 bg-signal-dark/80 backdrop-blur-md">
          <nav className="mx-auto flex h-16 max-w-[88rem] items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/cotizaciones" className="flex items-center gap-2">
              <LogoMark />
              <span className="text-lg font-bold tracking-tight">SIGNAL</span>
              <span className="rounded-full border border-signal-orange/40 px-2 py-0.5 font-mono text-[0.65rem] uppercase tracking-[0.18em] text-signal-orange">
                Cotizaciones
              </span>
            </Link>
            {loggedIn && (
              <div className="flex items-center gap-2 sm:gap-4">
                <Link
                  href="/cotizaciones"
                  className="hidden font-mono text-xs uppercase tracking-wide text-signal-mist hover:text-signal-paper sm:inline"
                >
                  Historial
                </Link>
                <Link
                  href="/cotizaciones/nueva"
                  className="inline-flex min-h-10 items-center rounded-full bg-signal-orange px-4 text-sm font-semibold text-signal-dark transition-colors hover:bg-signal-orange-light"
                >
                  + Nueva cotización
                </Link>
                <form action={logoutAction}>
                  <button
                    type="submit"
                    className="font-mono text-xs uppercase tracking-wide text-signal-mist-dim hover:text-signal-paper"
                  >
                    Salir
                  </button>
                </form>
              </div>
            )}
          </nav>
        </header>
        <main className="grid-bg min-h-[calc(100vh-4rem)]">
          <div className="mx-auto max-w-[88rem] px-4 py-8 sm:px-6 sm:py-10">{children}</div>
        </main>
      </body>
    </html>
  );
}
