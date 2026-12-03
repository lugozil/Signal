// Catálogo precargado de servicios (USD).
// IMPORTANTE: los valores `cost` son COSTOS INTERNOS base (lista de Miguel del 2026-12-03). El precio al
// cliente sale de aplicarles el margen gerencial en el editor (precio = costo x (1 + margen / 100)).
// Solo se importa desde el servidor; llega al formulario como props tras el login, así que los costos
// no quedan en JS público. Todo es editable por cotización; para cambiar los valores por defecto, editar aquí.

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
        cost: 200,
        billing: "unico",
      },
      {
        id: "branding-arranque",
        name: "Branding «Arranque»",
        description:
          "2 propuestas de logo, paleta de colores, tipografías y archivos finales listos para usar en digital e impresión.",
        cost: 350,
        billing: "unico",
      },
      {
        id: "branding-profesional",
        name: "Branding «Marca Profesional»",
        description:
          "2–3 propuestas de logo, paleta completa, iconografía, guía de estilo y plantillas para redes sociales.",
        cost: 400,
        billing: "unico",
      },
      {
        id: "branding-premium",
        name: "Branding estratégico (Premium)",
        description:
          "Investigación de mercado, identidad verbal (tono y mensajes), manual de marca, papelería y presentaciones.",
        cost: 700,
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
        cost: 320,
        billing: "mensual",
      },
      {
        id: "redes-intermedio",
        name: "Redes sociales — Intermedio",
        description:
          "12–16 publicaciones mensuales + 4 historias semanales, con carruseles, reels y copys optimizados.",
        cost: 370,
        billing: "mensual",
      },
      {
        id: "ads-google",
        name: "Publicidad digital — Ads Fee Google",
        description:
          "Estrategia, planificación, activación y monitoreo de campañas en Google Ads. La inversión en pauta no está incluida.",
        cost: 140,
        billing: "mensual",
        adsFee: true,
      },
      {
        id: "ads-meta",
        name: "Publicidad digital — Ads Fee Meta",
        description:
          "Estrategia, planificación, activación y monitoreo de campañas en Facebook e Instagram. La inversión en pauta no está incluida.",
        cost: 120,
        billing: "mensual",
        adsFee: true,
      },
      {
        id: "artes-ads",
        name: "Artes gráficas para Ads",
        description: "3 diseños base para anuncios + adaptaciones de formato para cada campaña.",
        cost: 150,
        billing: "mensual",
      },
      {
        id: "estrategia-publicitaria",
        name: "Desarrollo de estrategia publicitaria",
        description:
          "Creación exclusiva de contenidos, copys persuasivos y conceptos creativos optimizados para campañas de pauta digital. La inversión en pauta no está incluida.",
        cost: 80,
        billing: "mensual",
        adsFee: true,
      },
      {
        id: "edicion-video",
        name: "Edición de videos para redes",
        description:
          "Edición de short films y reels para redes sociales (precio por unidad o paquete base).",
        cost: 20,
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
        cost: 500,
        billing: "unico",
      },
      {
        id: "agentes-ia",
        name: "Agentes de IA",
        description:
          "Implementación de agentes de inteligencia artificial para atención al cliente o procesos internos.",
        cost: 400,
        billing: "unico",
      },
      {
        id: "automatizaciones",
        name: "Automatizaciones",
        description:
          "Flujos automáticos para tareas y seguimiento de prospectos (formularios, WhatsApp, correo, hojas de cálculo).",
        cost: 250,
        billing: "unico",
      },
      {
        id: "crm",
        name: "CRM (gestión de clientes)",
        description: "Configuración y puesta en marcha de su sistema de gestión de clientes.",
        cost: 400,
        billing: "unico",
      },
      {
        id: "auditoria",
        name: "Auditoría del proceso comercial",
        description:
          "Análisis de su proceso comercial para detectar fugas de oportunidades y priorizar mejoras.",
        cost: 250,
        billing: "unico",
      },
      {
        id: "search-console",
        name: "Google Search Console",
        description:
          "Configuración y verificación de su sitio en Google Search Console: indexación, mapa del sitio y detección de errores para que Google lo encuentre y lo muestre correctamente.",
        // Fuera de la lista del 2026-12-03: sin cambios (antes era precio; ahora se trata como costo interno).
        cost: 150,
        billing: "unico",
      },
      {
        id: "email-sms",
        name: "Email + SMS marketing",
        description: "Configuración y gestión de campañas de comunicación por correo electrónico y SMS.",
        cost: 150,
        billing: "mensual",
      },
      {
        id: "soporte-it",
        name: "Soporte IT (métricas)",
        description:
          "Ecosistema, integraciones y reportes de métricas para saber exactamente qué ocurre en su embudo.",
        cost: 200,
        billing: "mensual",
      },
      {
        id: "crm-soporte-it",
        name: "CRM + Soporte IT mensual",
        description:
          "Mantenimiento de su CRM y soporte técnico continuo: ajustes, integraciones, resolución de incidencias y acompañamiento para que sus herramientas funcionen sin interrupciones.",
        // Fuera de la lista del 2026-12-03: sin cambios (antes era precio; ahora se trata como costo interno).
        cost: 250,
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
        cost: null,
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
        cost: 610,
        billing: "mensual",
        tag: "Silver",
      },
      {
        id: "plan-gold",
        name: "Plan Gold — Business Growth Kit",
        description:
          "Para negocios que ya operan y quieren crecer: identidad profesional, gestión de redes con carruseles y reels, publicidad digital inicial, 3 diseños para anuncios y mantenimiento de CRM con automatizaciones básicas.",
        cost: 1280,
        billing: "mensual",
        adsFee: true,
        tag: "Gold · Recomendado",
      },
      {
        id: "plan-platinum",
        name: "Plan Platinum — Digital Performance Suite",
        description:
          "Ecosistema digital completo: branding estratégico, gestión profesional de redes y comunidad, publicidad en Meta y Google, desarrollo web, chatbots y agentes de IA, e integraciones avanzadas con CRM.",
        cost: 1975,
        billing: "mensual",
        adsFee: true,
        tag: "Platinum",
      },
    ],
  },
];
