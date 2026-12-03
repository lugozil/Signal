// Términos y condiciones por defecto de las cotizaciones.
//
// BORRADOR para revisión de la dirección / un abogado. Se redactó a partir de:
//  - la cotización de referencia (propuesta-1): vigencia 10 días, depósito 50 %, cancelación,
//    cambios de alcance y propiedad intelectual hasta el pago;
//  - la presentación comercial: compromiso mínimo de 3 meses, inversión publicitaria aparte,
//    tiempos sujetos a accesos y aprobaciones;
//  - las páginas /privacy y /terms del sitio (confidencialidad, SMS/TCPA).
// No se inventaron montos ni plazos que no estén en esas fuentes.
//
// Cada bloque es editable por cotización. Marcadores: {dias}, {meses}, {plazo} ("tres (3) meses"),
// {deposito} (% numérico) y {pagos_unicos} (cambia solo según el depósito: con 0 % dice
// "100% contra entrega del proyecto"). Stripe es el único método de pago (indicación de la dirección,
// 2026-12-03); no mencionar ATH Móvil, transferencia ni cheque.

import type { TermBlock } from "./types";

export function defaultTerms(): TermBlock[] {
  return [
    {
      id: "vigencia",
      scope: "comun",
      title: "Vigencia de la propuesta",
      body:
        "Esta propuesta es válida por {dias} días a partir de su fecha de emisión. Pasado ese plazo, los precios y el alcance pueden variar.",
      enabled: true,
    },
    {
      id: "pago-contrato",
      scope: "contrato",
      title: "Forma de pago",
      body:
        "Pagos únicos: {pagos_unicos}. Servicios recurrentes: pago por adelantado al inicio de cada mes. Método de pago: Stripe es el único método de pago oficial; realiza el cobro automático recurrente de las mensualidades y procesa los pagos únicos.",
      enabled: true,
    },
    {
      id: "pago-proyecto",
      scope: "proyecto",
      title: "Forma de pago",
      body:
        "Pagos únicos: {pagos_unicos}. Método de pago: Stripe es el único método de pago oficial y procesa los pagos únicos.",
      enabled: true,
    },
    {
      id: "compromiso",
      scope: "contrato",
      title: "Compromiso mínimo y renovación",
      body:
        "Los servicios recurrentes se contratan por un mínimo de {plazo}, el tiempo necesario para que Google y Meta completen su fase de aprendizaje y el costo por prospecto se estabilice. Al terminar el período se renueva por el mismo plazo o el que el cliente prefiera, con aviso previo por escrito.",
      enabled: true,
    },
    {
      id: "cancelacion-contrato",
      scope: "contrato",
      title: "Cancelación",
      body:
        "El contrato tiene un compromiso mínimo de {plazo}. En caso de cancelación anticipada, antes de cumplir dicho período, se cobrará la totalidad de los {plazo} completos, sin importar la fecha en que se cancele. Los pagos ya facturados no son reembolsables.",
      enabled: true,
    },
    {
      id: "cancelacion-proyecto",
      scope: "proyecto",
      title: "Cancelación",
      body:
        "Si el proyecto se cancela una vez iniciado, se facturará el trabajo realizado y cualquier gasto incurrido hasta la fecha de cancelación.",
      enabled: true,
    },
    {
      id: "alcance",
      scope: "comun",
      title: "Alcance y cambios",
      body:
        "El alcance es el descrito en esta propuesta. Cambios de alcance, piezas adicionales o rondas de revisión extra se cotizan por separado y se aprueban por escrito antes de ejecutarse.",
      enabled: true,
    },
    {
      id: "materiales",
      scope: "comun",
      title: "Materiales, accesos y tiempos",
      body:
        "El calendario se activa al contar con los accesos, materiales (logos, fotos, textos) y aprobaciones del cliente. Los tiempos pueden variar según accesos, aprobaciones y complejidad.",
      enabled: true,
    },
    {
      id: "propiedad",
      scope: "comun",
      title: "Propiedad intelectual",
      body:
        "Los diseños, artes y desarrollos entregados pasan a ser propiedad del cliente una vez recibido el pago total del servicio correspondiente. Hasta entonces permanecen como propiedad de SIGNAL y no pueden usarse sin autorización escrita. SIGNAL podrá mostrar el trabajo en su portafolio, salvo que el cliente indique lo contrario por escrito.",
      enabled: true,
    },
    {
      id: "privacidad",
      scope: "comun",
      title: "Privacidad y confidencialidad",
      body:
        "SIGNAL trata como confidencial la información del cliente (accesos, bases de datos de prospectos y datos comerciales) y la usa únicamente para prestar los servicios contratados. No se comparte con terceros, salvo los proveedores necesarios para ejecutar el servicio (plataformas publicitarias, CRM, hosting) o por requerimiento legal. Los datos de consentimiento (opt-in) de mensajes de texto no se comparten con terceros. El cliente es responsable de contar con el consentimiento de sus propios contactos. Más información en viralsignal.net/privacy y viralsignal.net/terms.",
      enabled: true,
    },
  ];
}
