// Catálogo precargado de servicios y precios (USD).
// Fuente de precios: presentación comercial del 3 nov 2026 (decisión de Miguel, 2026-12-02).
// Solo se importa desde el servidor; llega al formulario como props tras el login.
// Todo es editable por cotización; para cambiar los valores por defecto, editar aquí.

import type { CatalogCategory } from "./types";

export const CATALOG: CatalogCategory[] = [
  {
    id: "branding",
    name: "Branding e identidad",
    items: [
      {
        id: "logo-guia",
        name: "Logo + Guideline básico",
        description:
          "Diseño de su logotipo con una guía básica de uso (colores, tipografías y aplicaciones) para mantener su marca consistente.",
        price: 350,
        billing: "unico",
      },
      {
        id: "branding-arranque",
        name: "Branding «Arranque»",
        description:
          "2 propuestas de logo, paleta de colores, tipografías y archivos finales listos para usar en digital e impresión.",
        price: 545,
        billing: "unico",
      },
      {
        id: "branding-profesional",
        name: "Branding «Marca Profesional»",
        description:
          "2–3 propuestas de logo, paleta completa, iconografía, guía de estilo y plantillas para redes sociales.",
        price: 750,
        billing: "unico",
      },
      {
        id: "branding-premium",
        name: "Branding estratégico (Premium)",
        description:
          "Investigación de mercado, identidad verbal (tono y mensajes), manual de marca, papelería y presentaciones.",
        price: 1350,
        billing: "unico",
      },
    ],
  },
  {
    id: "marketing",
    name: "Marketing digital y publicidad",
    items: [
      {
        id: "redes-basico",
        name: "Redes sociales — Básico",
        description:
          "8–12 publicaciones mensuales + 2 historias semanales, con planificación de contenido, diseño y copy.",
        price: 595,
        billing: "mensual",
      },
      {
        id: "redes-intermedio",
        name: "Redes sociales — Intermedio",
        description:
          "12–16 publicaciones mensuales + 4 historias semanales, con carruseles, reels y copys optimizados.",
        price: 625,
        billing: "mensual",
      },
      {
        id: "ads-google",
        name: "Publicidad digital — Ads Fee Google",
        description:
          "Estrategia, planificación, activación y monitoreo de campañas en Google Ads. La inversión en pauta no está incluida.",
        price: 240,
        billing: "mensual",
        adsFee: true,
      },
      {
        id: "ads-meta",
        name: "Publicidad digital — Ads Fee Meta",
        description:
          "Estrategia, planificación, activación y monitoreo de campañas en Facebook e Instagram. La inversión en pauta no está incluida.",
        price: 220,
        billing: "mensual",
        adsFee: true,
      },
      {
        id: "artes-ads",
        name: "Artes gráficas para Ads",
        description: "3 diseños base para anuncios + adaptaciones de formato para cada campaña.",
        price: 250,
        billing: "mensual",
      },
    ],
  },
  {
    id: "web",
    name: "Web, tecnología y automatización",
    items: [
      {
        id: "website",
        name: "Website (sitio web)",
        description:
          "Desarrollo o rediseño de un sitio web profesional, rápido y pensado para convertir visitas en clientes.",
        price: 1350,
        billing: "unico",
      },
      {
        id: "agentes-ia",
        name: "Agentes de IA",
        description:
          "Implementación de agentes de inteligencia artificial para atención al cliente o procesos internos.",
        price: 700,
        billing: "unico",
      },
      {
        id: "automatizaciones",
        name: "Automatizaciones",
        description:
          "Flujos automáticos para tareas y seguimiento de prospectos (formularios, WhatsApp, correo, hojas de cálculo).",
        price: 650,
        billing: "unico",
      },
      {
        id: "crm",
        name: "CRM (gestión de clientes)",
        description: "Configuración y puesta en marcha de su sistema de gestión de clientes.",
        price: 650,
        billing: "unico",
      },
      {
        id: "auditoria",
        name: "Auditoría del proceso comercial",
        description:
          "Análisis de su proceso comercial para detectar fugas de oportunidades y priorizar mejoras.",
        // Precio tomado de la hoja corporativa (propuesta-2); no está en la lista del 3 nov. Confirmar.
        price: 325,
        billing: "unico",
      },
      {
        id: "search-console",
        name: "Google Search Console",
        description:
          "Configuración y verificación de su sitio en Google Search Console: indexación, mapa del sitio y detección de errores para que Google lo encuentre y lo muestre correctamente.",
        // Precio indicado por Miguel (2026-12-02). Se cobra como pago único; editable por cotización.
        price: 150,
        billing: "unico",
      },
      {
        id: "email-sms",
        name: "Email + SMS marketing",
        description: "Configuración y gestión de campañas de comunicación por correo electrónico y SMS.",
        price: 425,
        billing: "mensual",
      },
      {
        id: "soporte-it",
        name: "Soporte IT (métricas)",
        description:
          "Ecosistema, integraciones y reportes de métricas para saber exactamente qué ocurre en su embudo.",
        // Precio tomado de la hoja corporativa (propuesta-2); no está en la lista del 3 nov. Confirmar.
        price: 325,
        billing: "mensual",
      },
      {
        id: "crm-soporte-it",
        name: "CRM + Soporte IT mensual",
        description:
          "Mantenimiento de su CRM y soporte técnico continuo: ajustes, integraciones, resolución de incidencias y acompañamiento para que sus herramientas funcionen sin interrupciones.",
        // Precio indicado por Miguel (2026-12-02).
        price: 250,
        billing: "mensual",
      },
    ],
  },
  {
    id: "produccion",
    name: "Producción audiovisual",
    items: [
      {
        id: "video",
        name: "Producción de video",
        description:
          "Grabación y edición de video profesional para reels, anuncios y campañas, pensado para convertir.",
        // Sin tarifa definida todavía: el PDF muestra "A cotizar" hasta que se ponga un precio.
        price: null,
        billing: "unico",
      },
    ],
  },
  {
    id: "paquetes",
    name: "Planes integrales SIGNAL",
    items: [
      {
        id: "plan-silver",
        name: "Plan Silver — Startup Essentials",
        description:
          "Para negocios que construyen las bases de su presencia digital: identidad de marca inicial, gestión básica de redes sociales con monitoreo de mensajes, reporte analítico mensual y 1–2 landing pages.",
        price: 899,
        billing: "mensual",
        tag: "Silver",
      },
      {
        id: "plan-gold",
        name: "Plan Gold — Business Growth Kit",
        description:
          "Para negocios que ya operan y quieren crecer: identidad profesional, gestión de redes con carruseles y reels, publicidad digital inicial, 3 diseños para anuncios y mantenimiento de CRM con automatizaciones básicas.",
        price: 1995,
        billing: "mensual",
        adsFee: true,
        tag: "Gold · Recomendado",
      },
      {
        id: "plan-platinum",
        name: "Plan Platinum — Digital Performance Suite",
        description:
          "Ecosistema digital completo: branding estratégico, gestión profesional de redes y comunidad, publicidad en Meta y Google, desarrollo web, chatbots y agentes de IA, e integraciones avanzadas con CRM.",
        price: 3450,
        billing: "mensual",
        adsFee: true,
        tag: "Platinum",
      },
    ],
  },
];
