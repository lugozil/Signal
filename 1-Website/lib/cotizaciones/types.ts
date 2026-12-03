// Tipos compartidos del módulo de cotizaciones (servidor y cliente).

export type Modalidad = "contrato" | "proyecto";
/** "unico" = pago único; "mensual" = servicio recurrente (solo cuenta en contrato). */
export type Billing = "unico" | "mensual";
export type TermScope = "comun" | Modalidad;

export interface QuoteLine {
  /** Identificador interno de la línea (estable mientras se edita). */
  id: string;
  /** Id del servicio del catálogo del que partió; vacío en líneas personalizadas. */
  catalogId?: string;
  name: string;
  description: string;
  /**
   * Precio con margen (USD enteros). En el PDF sale este precio más el fee de Stripe cuando la
   * cotización lo lleva (ver `stripeFee`). null = "A cotizar".
   */
  price: number | null;
  /**
   * Tarifa base / costo interno (USD enteros). SOLO USO INTERNO: nunca sale en el PDF. Arranca con
   * el valor del catálogo y es editable por línea; es la base de todo recálculo:
   * precio = tarifa base x (1 + margen). Ausente en líneas personalizadas y en cotizaciones
   * anteriores al margen gerencial (al aplicar un margen, su precio actual pasa a ser la base).
   */
  cost?: number | null;
  /** El precio con margen se escribió a mano (ajuste puntual); lo reemplaza el próximo margen global. */
  manualPrice?: boolean;
  billing: Billing;
  /** Servicio de pauta: añade la nota "inversión publicitaria no incluida". */
  adsFee?: boolean;
}

export interface QuoteClient {
  company: string;
  /** Persona a quien va dirigida la cotización. */
  contactName: string;
  contactRole: string;
  email: string;
  phone: string;
  address: string;
}

export interface TermBlock {
  id: string;
  scope: TermScope;
  title: string;
  /** Admite los marcadores {dias}, {meses}, {plazo}, {deposito} y {pagos_unicos}. */
  body: string;
  enabled: boolean;
}

export interface Quote {
  /** Número correlativo (SIG-2026-001). Vacío hasta que se guarda por primera vez. */
  number?: string;
  createdAt?: string;
  updatedAt?: string;

  modalidad: Modalidad;
  /** AAAA-MM-DD */
  date: string;
  validityDays: number;
  preparedBy: string;
  client: QuoteClient;
  projectTitle: string;
  intro: string;
  objective: string;
  lines: QuoteLine[];
  /** Duración del contrato (solo modalidad "contrato"). */
  months: number;
  /** Descuento fijo en USD, se aplica al pago de inicio. */
  discount: number;
  taxEnabled: boolean;
  /** Porcentaje (4 = 4 %). */
  taxRate: number;
  /** Porcentaje de depósito sobre los pagos únicos. */
  depositRate: number;
  /**
   * Margen de ganancia gerencial (%) sobre el costo interno. SOLO USO INTERNO: no sale en el PDF.
   * Ausente en cotizaciones guardadas antes del margen (se lee como 0).
   */
  margin?: number;
  /**
   * Suma el fee de Stripe (+7 %) a los precios del PDF, sin mencionarlo. SOLO USO INTERNO. Activo en las
   * cotizaciones nuevas; ausente en las anteriores, para que reabrirlas no cambie lo ya enviado.
   */
  stripeFee?: boolean;
  notes: string;
  terms: TermBlock[];
}

export interface CatalogItem {
  id: string;
  name: string;
  description: string;
  /** COSTO INTERNO base (USD); el precio al cliente sale de aplicarle el margen. null = "A cotizar". */
  cost: number | null;
  billing: Billing;
  /** Servicio de pauta: la inversión publicitaria no está incluida. */
  adsFee?: boolean;
  /** Etiqueta corta en el selector. */
  tag?: string;
}

export interface CatalogCategory {
  id: string;
  name: string;
  items: CatalogItem[];
}

export type StoredQuote =Quote & { number: string; createdAt: string; updatedAt: string };
