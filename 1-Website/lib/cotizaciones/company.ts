// Datos de Signal que salen en el encabezado y el pie del PDF.
// Fuente: contacto de la web y de la presentación comercial (confirmado con Miguel el 2026-12-02).
// Cambiar aquí cambia todas las cotizaciones nuevas.

export const COMPANY = {
  brand: "SIGNAL",
  legalName: "Viral Signal LLC",
  descriptor: "Marketing + Tecnología",
  region: "Puerto Rico y EE. UU.",
  email: "info@viralsignal.net",
  web: "viralsignal.net",
  whatsapp: "+1 787 528 8989",
  phone: "(787) 558-2671",
  instagram: "@signalagency.pr",
  privacyUrl: "viralsignal.net/privacy",
  termsUrl: "viralsignal.net/terms",
} as const;

/** Sugerencias para el campo "Preparado por" (el campo sigue siendo de texto libre). */
export const TEAM = ["Oscar Flores", "Jeanette", "Miguel Lugo", "Yajeli"] as const;

/** Valores por defecto de condiciones comerciales. */
export const DEFAULTS = {
  validityDays: 10,
  months: 3,
  depositRate: 50,
  taxRate: 4,
} as const;
