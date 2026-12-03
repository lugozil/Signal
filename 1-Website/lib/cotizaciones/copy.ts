// Copy fijo del PDF (aparece tal cual en todas las cotizaciones).
// La apertura se puede editar por cotización; el resto se mantiene aquí.

import type { Modalidad } from "./types";

export const INTRO_DEFAULT =
  "En SIGNAL no trabajamos acciones aisladas: conectamos cada pieza para que tenga un propósito claro. " +
  "Más que una agencia de marketing, somos aliados comerciales de su negocio. Construimos como ingenieros, " +
  "comunicamos como creativos y medimos todo, para que su inversión se traduzca en prospectos y ventas, " +
  "con reportes claros desde el primer día.";

export interface Step {
  title: string;
  detail: string;
  /** Referencia de tiempo, p. ej. "Días 1–3". */
  when?: string;
}

// Basado en el onboarding de 14 días de la presentación comercial.
export const STEPS: Record<Modalidad, Step[]> = {
  contrato: [
    { title: "Accesos y kickoff", detail: "Reunión de alineación y recolección de accesos, materiales y objetivos.", when: "Días 1–3" },
    { title: "Setup", detail: "Configuración de plataformas, píxeles, métricas y herramientas.", when: "Días 3–5" },
    { title: "Estrategia y diseño", detail: "Grilla de contenido, piezas creativas y estructura de campañas.", when: "Días 5–12" },
    { title: "Lanzamiento", detail: "Publicación y encendido de campañas, con monitoreo diario.", when: "Días 10–14" },
    { title: "Optimización continua", detail: "Ajustes y reporte de resultados cada mes.", when: "Mensual" },
  ],
  proyecto: [
    { title: "Aprobación y depósito", detail: "Firma de la propuesta y pago inicial para reservar fecha de producción." },
    { title: "Kickoff y materiales", detail: "Reunión de alineación y entrega de logos, textos, fotos y accesos necesarios." },
    { title: "Producción y revisiones", detail: "Desarrollo del proyecto con rondas de revisión coordinadas." },
    { title: "Entrega final", detail: "Archivos finales, cierre del proyecto y pago del balance." },
  ],
};

/** Pasos del PDF. En proyecto, con depósito 0 % no se habla de "pago inicial" ni de "balance". */
export function stepsFor(modalidad: Modalidad, hasDeposit: boolean): Step[] {
  const steps = STEPS[modalidad];
  if (modalidad !== "proyecto" || hasDeposit) return steps;
  return steps.map((st, i) =>
    i === 0
      ? { title: "Aprobación", detail: "Firma de la propuesta para reservar fecha de producción." }
      : i === steps.length - 1
        ? { title: "Entrega final", detail: "Archivos finales, cierre del proyecto y pago contra entrega." }
        : st,
  );
}

export const TIMING_NOTE =
  "Los tiempos pueden variar según accesos, aprobaciones y complejidad. El calendario se activa al contar con accesos y materiales completos.";

export const NEXT_STEPS =
  "Una vez aprobada esta propuesta, procederemos con la firma y la recolección de accesos e información clave " +
  "para iniciar en los primeros 3 a 5 días hábiles.";

/** Cierre del acuerdo: va siempre al final de los términos, no es editable por cotización. */
export const PAYMENT_AUTH_NOTE =
  "Se le adjunta al presente acuerdo formato de autorización de pago como parte integral del mismo.";

export const ADS_NOTE =
  "La inversión publicitaria (pauta) no está incluida: se paga directamente a las plataformas (Meta, Google). " +
  "Los montos se definen con usted antes de activar las campañas.";

export const MODALIDAD_LABEL: Record<Modalidad, string> = {
  contrato: "Contrato de servicios",
  proyecto: "Proyecto puntual",
};
