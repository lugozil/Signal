"use client";

// Plantilla del PDF de la cotización (react-pdf). Solo se ejecuta en el navegador.
// Diseño: papel claro, naranja de marca (#FF5A00) como acento, Poppins + JetBrains Mono.

import {
  Circle,
  Document,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import { calcTotals, type Totals } from "@/lib/cotizaciones/calc";
import { COMPANY } from "@/lib/cotizaciones/company";
import {
  ADS_NOTE,
  MODALIDAD_LABEL,
  NEXT_STEPS,
  PAYMENT_AUTH_NOTE,
  TIMING_NOTE,
  stepsFor,
} from "@/lib/cotizaciones/copy";
import {
  addDays,
  formatDateLong,
  formatMoney,
  interpolate,
} from "@/lib/cotizaciones/format";
import type { Quote, QuoteLine } from "@/lib/cotizaciones/types";
import { registerPdfFonts } from "./pdf-fonts";

registerPdfFonts();

const C = {
  ink: "#0E0E10",
  text: "#2B2B30",
  gray: "#55555C",
  muted: "#8A8A92",
  line: "#E4E4E7",
  tint: "#F6F6F7",
  orange: "#FF5A00",
  orangeText: "#E04E00",
  orangeTint: "#FFF1EA",
};

// Hoja carta en puntos.
const PAGE_W = 612;
const PAGE_H = 792;

const s = StyleSheet.create({
  page: {
    fontFamily: "Poppins",
    fontSize: 9,
    color: C.text,
    paddingTop: 56,
    paddingBottom: 70,
    paddingHorizontal: 44,
    lineHeight: 1.4,
  },
  // Cabecera delgada de las páginas 2+ (textos fijos con `render`; coordenadas absolutas
  // sobre la hoja carta, 612 x 792 pt).
  slimBrand: {
    position: "absolute",
    top: 24,
    left: 44,
    fontWeight: 700,
    fontSize: 10,
    color: C.ink,
    letterSpacing: -0.2,
  },
  slimRef: {
    position: "absolute",
    top: 26,
    left: 140,
    width: PAGE_W - 44 - 140,
    textAlign: "right",
    fontFamily: "JetBrains Mono",
    fontWeight: 500,
    fontSize: 7.5,
    letterSpacing: 0.8,
    color: C.muted,
    maxLines: 1,
    textOverflow: "ellipsis",
  },
  footer: {
    position: "absolute",
    top: PAGE_H - 62,
    left: 44,
    width: PAGE_W - 88,
    borderTopWidth: 1.5,
    borderTopColor: C.orange,
    paddingTop: 7,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  mono: { fontFamily: "JetBrains Mono", fontWeight: 500 },
  kickerRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  kickerBar: { width: 14, height: 1.5, backgroundColor: C.orange },
  kicker: {
    fontFamily: "JetBrains Mono",
    fontWeight: 500,
    fontSize: 7.5,
    letterSpacing: 1.4,
    color: C.orangeText,
    textTransform: "uppercase",
  },
  section: { marginTop: 20 },
});

function Logo({ size = 26 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Circle cx={6} cy={26} r={3} fill={C.orange} />
      <Path d="M6 18 a10 10 0 0 1 10 10" stroke={C.orange} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Path d="M6 10 a18 18 0 0 1 18 18" stroke={C.orange} strokeWidth={3} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

function Brand({ size = 26, textSize = 17 }: { size?: number; textSize?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
      <Logo size={size} />
      <Text style={{ fontWeight: 700, fontSize: textSize, color: C.ink, letterSpacing: -0.3 }}>
        {COMPANY.brand}
      </Text>
    </View>
  );
}

function Kicker({ children }: { children: string }) {
  return (
    <View style={s.kickerRow}>
      <View style={s.kickerBar} />
      <Text style={s.kicker}>{children}</Text>
    </View>
  );
}

function InfoBlock({ label, lines }: { label: string; lines: (string | undefined)[] }) {
  const visible = lines.filter((l): l is string => !!l && l.trim().length > 0);
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ ...s.mono, fontSize: 7, letterSpacing: 1.2, color: C.muted, textTransform: "uppercase", marginBottom: 4 }}>
        {label}
      </Text>
      {visible.map((l, i) => (
        <Text
          key={i}
          style={i === 0 ? { fontWeight: 600, fontSize: 10, color: C.ink } : { fontSize: 8.5, color: C.gray }}
        >
          {l}
        </Text>
      ))}
    </View>
  );
}

function LineRow({ line, isContract }: { line: QuoteLine; isContract: boolean }) {
  const recurring = isContract && line.billing === "mensual";
  return (
    <View
      wrap={false}
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 8,
        borderBottomWidth: 0.5,
        borderBottomColor: C.line,
        gap: 16,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: 600, fontSize: 10, color: C.ink }}>{line.name}</Text>
        {line.description.trim() ? (
          <Text style={{ fontSize: 8.5, color: C.gray, marginTop: 2 }}>{line.description}</Text>
        ) : null}
      </View>
      <View style={{ width: 92, alignItems: "flex-end" }}>
        <Text style={{ fontWeight: 700, fontSize: 11, color: line.price === null ? C.muted : C.ink }}>
          {line.price === null ? "A cotizar" : formatMoney(line.price)}
        </Text>
        <Text style={{ ...s.mono, fontSize: 6.5, letterSpacing: 0.8, color: C.muted, textTransform: "uppercase", marginTop: 1 }}>
          {recurring ? "por mes" : "pago único"}
        </Text>
      </View>
    </View>
  );
}

function LineGroup({
  title,
  lines,
  isContract,
  subtotal,
  subtotalLabel,
}: {
  title?: string;
  lines: QuoteLine[];
  isContract: boolean;
  subtotal?: number;
  subtotalLabel?: string;
}) {
  if (lines.length === 0) return null;
  return (
    <View style={{ marginTop: title ? 10 : 0 }}>
      {title ? (
        <View wrap={false} minPresenceAhead={60}>
          <Text style={{ fontWeight: 700, fontSize: 9.5, color: C.ink, marginBottom: 2 }}>{title}</Text>
        </View>
      ) : null}
      {lines.map((l) => (
        <LineRow key={l.id} line={l} isContract={isContract} />
      ))}
      {subtotal !== undefined && subtotalLabel ? (
        <View wrap={false} style={{ flexDirection: "row", justifyContent: "flex-end", paddingTop: 6, gap: 10 }}>
          <Text style={{ fontSize: 8.5, color: C.gray }}>{subtotalLabel}</Text>
          <Text style={{ fontWeight: 700, fontSize: 9.5, color: C.ink }}>{formatMoney(subtotal)}</Text>
        </View>
      ) : null}
    </View>
  );
}

function SumRow({
  label,
  value,
  note,
  strong,
}: {
  label: string;
  value: string;
  note?: string;
  strong?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingVertical: 3.5, gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 9, color: strong ? C.ink : C.gray, fontWeight: strong ? 600 : 400 }}>{label}</Text>
        {note ? <Text style={{ fontSize: 7.5, color: C.muted }}>{note}</Text> : null}
      </View>
      <Text style={{ fontSize: 9.5, color: C.ink, fontWeight: strong ? 700 : 500 }}>{value}</Text>
    </View>
  );
}

function Summary({ q, t }: { q: Quote; t: Totals }) {
  const hasTax = t.taxRate > 0;
  const hasDeposit = t.deposit > 0;
  const monthsLabel = `${t.months} ${t.months === 1 ? "mes" : "meses"}`;
  // Contrato con servicios recurrentes: el protagonista es la inversión mensual (sin total acumulado).
  // Proyecto, o contrato sin recurrentes: resumen simple con el total de pagos únicos.
  const showMonthly = t.isContract && t.monthlyWithTax > 0;
  const showOneTime = t.oneTime > 0;
  const oneTimeDetailed = t.oneTimeDiscount > 0 || (hasTax && t.oneTimeTax > 0);
  // Descuento que sobra después de los pagos únicos y baja la 1.ª mensualidad.
  const firstMonthDiffers = showMonthly && t.firstMonth !== t.monthlyWithTax;

  const startNote = [
    hasDeposit ? `Depósito del ${q.depositRate} % de pagos únicos` : null,
    t.firstMonth > 0 ? "1.ª mensualidad (pago por adelantado)" : null,
  ]
    .filter(Boolean)
    .join(" + ");

  return (
    <View wrap={false} style={{ marginTop: 20 }}>
      <Kicker>Resumen de inversión</Kicker>
      <View style={{ flexDirection: "row", gap: 14 }}>
        {/* Resumen económico */}
        <View style={{ flex: 1.15, backgroundColor: C.tint, borderRadius: 6, padding: 14 }}>
          {showMonthly ? (
            <>
              {showOneTime &&
                (oneTimeDetailed ? (
                  <>
                    <SumRow label="Pagos únicos" value={formatMoney(t.oneTime)} />
                    {t.oneTimeDiscount > 0 && (
                      <SumRow label="Descuento" value={`-${formatMoney(t.oneTimeDiscount)}`} />
                    )}
                    {hasTax && t.oneTimeTax > 0 && (
                      <SumRow label={`IVU (${t.taxRate} %)`} value={formatMoney(t.oneTimeTax)} />
                    )}
                    <View style={{ height: 1, backgroundColor: C.line, marginVertical: 4 }} />
                    <SumRow label="Total pagos únicos" value={formatMoney(t.oneTimeTotal)} strong />
                  </>
                ) : (
                  <SumRow label="Pagos únicos" value={formatMoney(t.oneTime)} strong />
                ))}

              <View style={{ marginTop: showOneTime ? 8 : 0 }}>
                {showOneTime && <View style={{ height: 1, backgroundColor: C.line, marginBottom: 10 }} />}
                <Text style={{ ...s.mono, fontSize: 7, letterSpacing: 1.2, color: C.muted, textTransform: "uppercase" }}>
                  Inversión mensual
                </Text>
                <View style={{ flexDirection: "row", alignItems: "flex-end", marginTop: 3 }}>
                  <Text
                    style={{ fontWeight: 800, fontSize: 24, lineHeight: 1.1, color: C.orangeText, letterSpacing: -0.5 }}
                  >
                    {formatMoney(t.monthlyWithTax)}
                  </Text>
                  <Text style={{ fontWeight: 600, fontSize: 9.5, color: C.gray, marginLeft: 4, marginBottom: 3 }}>
                    / mes
                  </Text>
                </View>
                {hasTax && (
                  <Text style={{ fontSize: 7.5, color: C.muted }}>IVU ({t.taxRate} %) incluido</Text>
                )}
                {firstMonthDiffers && (
                  <Text style={{ fontSize: 7.5, color: C.muted }}>
                    1.ª mensualidad: {formatMoney(t.firstMonth)} (con descuento aplicado)
                  </Text>
                )}
                <Text style={{ fontWeight: 600, fontSize: 8.5, color: C.ink, marginTop: 8 }}>
                  Compromiso mínimo de contrato: {monthsLabel}.
                </Text>
              </View>
            </>
          ) : (
            <>
              <SumRow label="Subtotal" value={formatMoney(t.subtotal)} />
              {t.discount > 0 && <SumRow label="Descuento" value={`-${formatMoney(t.discount)}`} />}
              {hasTax && <SumRow label={`IVU (${t.taxRate} %)`} value={formatMoney(t.tax)} />}
              <View style={{ height: 1, backgroundColor: C.line, marginVertical: 6 }} />
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
                <Text style={{ fontWeight: 700, fontSize: 9.5, color: C.ink }}>Total de la inversión</Text>
                <Text style={{ fontWeight: 800, fontSize: 17, color: C.orangeText }}>{formatMoney(t.total)}</Text>
              </View>
            </>
          )}
        </View>

        {/* Calendario de pagos */}
        <View style={{ flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 14 }}>
          <Text style={{ ...s.mono, fontSize: 7, letterSpacing: 1.2, color: C.muted, textTransform: "uppercase", marginBottom: 6 }}>
            Calendario de pagos
          </Text>
          {t.isContract ? (
            <>
              {t.startPayment > 0 && (
                <SumRow label="Al firmar" note={startNote} value={formatMoney(t.startPayment)} />
              )}
              {t.balance > 0 && (
                <SumRow
                  label="A la entrega"
                  note={hasDeposit ? "Balance de pagos únicos" : "100 % de los pagos únicos"}
                  value={formatMoney(t.balance)}
                />
              )}
              {t.months > 1 && t.monthlyWithTax > 0 && (
                <SumRow
                  label={t.months === 2 ? "Mensualidad (mes 2)" : `Mensualidad (meses 2 a ${t.months})`}
                  note="Pago por adelantado de la mensualidad, cada mes"
                  value={formatMoney(t.monthlyWithTax)}
                />
              )}
            </>
          ) : (
            <>
              {hasDeposit && (
                <SumRow label="Para iniciar" note={`Depósito del ${q.depositRate} %`} value={formatMoney(t.deposit)} />
              )}
              {t.balance > 0 && (
                <SumRow
                  label="A la entrega"
                  note={hasDeposit ? "Balance final" : "Pago único contra entrega"}
                  value={formatMoney(t.balance)}
                />
              )}
            </>
          )}
        </View>
      </View>
    </View>
  );
}

function Steps({ modalidad, hasDeposit }: { modalidad: Quote["modalidad"]; hasDeposit: boolean }) {
  const steps = stepsFor(modalidad, hasDeposit);
  return (
    <View wrap={false} style={s.section}>
      <Kicker>Cómo trabajamos</Kicker>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {steps.map((st, i) => (
          <View key={st.title} style={{ flex: 1, borderTopWidth: 1.5, borderTopColor: i === 0 ? C.orange : C.line, paddingTop: 8 }}>
            <Text style={{ ...s.mono, fontSize: 7, color: C.orangeText }}>{String(i + 1).padStart(2, "0")}</Text>
            <Text style={{ fontWeight: 600, fontSize: 8.5, color: C.ink, marginTop: 2 }}>{st.title}</Text>
            {st.when ? (
              <Text style={{ ...s.mono, fontSize: 6.5, color: C.muted, marginTop: 1 }}>{st.when}</Text>
            ) : null}
            <Text style={{ fontSize: 7.5, color: C.gray, marginTop: 3 }}>{st.detail}</Text>
          </View>
        ))}
      </View>
      <Text style={{ fontSize: 7.5, color: C.muted, marginTop: 8 }}>{TIMING_NOTE}</Text>
    </View>
  );
}

function SignatureBox({ title, name }: { title: string; name?: string }) {
  const field = (label: string, value?: string) => (
    <View style={{ marginTop: 14 }}>
      <Text style={{ fontSize: 8.5, color: C.ink, minHeight: 11 }}>{value ?? ""}</Text>
      <View style={{ height: 0.75, backgroundColor: C.gray }} />
      <Text style={{ ...s.mono, fontSize: 6.5, letterSpacing: 1, color: C.muted, textTransform: "uppercase", marginTop: 2 }}>
        {label}
      </Text>
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ fontWeight: 700, fontSize: 9, color: C.ink }}>{title}</Text>
      <View style={{ marginTop: 22 }} />
      {field("Firma")}
      {field("Nombre", name)}
      {field("Cargo")}
      {field("Fecha")}
    </View>
  );
}

export function QuotePdf({ quote: q }: { quote: Quote }) {
  const t = calcTotals(q);
  const isContract = t.isContract;
  const validUntil = addDays(q.date, q.validityDays);
  const vars = { dias: q.validityDays, meses: t.months, deposito: q.depositRate };
  const terms = q.terms.filter(
    (b) => b.enabled && (b.scope === "comun" || b.scope === q.modalidad) && b.body.trim(),
  );
  const hasAds = q.lines.some((l) => l.adsFee);
  const oneTimeLines = q.lines.filter((l) => !isContract || l.billing === "unico");
  const monthlyLines = isContract ? q.lines.filter((l) => l.billing === "mensual") : [];
  const numberLabel = q.number ?? "BORRADOR";
  const title = q.projectTitle.trim() || "Propuesta de servicios";
  const modalLabel = isContract
    ? `${MODALIDAD_LABEL.contrato} · ${t.months} ${t.months === 1 ? "mes" : "meses"}`
    : MODALIDAD_LABEL.proyecto;

  return (
    <Document
      title={`Propuesta ${numberLabel} — ${q.client.company}`}
      author={COMPANY.brand}
      creator={COMPANY.brand}
      producer={COMPANY.brand}
      subject={title}
      language="es"
    >
      <Page size="LETTER" style={s.page}>
        {/* Cabecera fija de páginas 2+ */}
        <Text
          fixed
          style={s.slimBrand}
          render={({ pageNumber }) => (pageNumber > 1 ? COMPANY.brand : "")}
        />
        <Text
          fixed
          style={s.slimRef}
          render={({ pageNumber }) => (pageNumber > 1 ? `${numberLabel} · ${q.client.company}` : "")}
        />

        {/* Pie fijo */}
        <View fixed style={s.footer}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: 600, fontSize: 7.5, color: C.ink }}>
              {COMPANY.brand} · {COMPANY.legalName} · {COMPANY.descriptor}
            </Text>
            <Text style={{ fontSize: 7, color: C.gray, marginTop: 1 }}>
              {COMPANY.email} · {COMPANY.web} · WhatsApp {COMPANY.whatsapp} · {COMPANY.phone} · {COMPANY.instagram}
            </Text>
          </View>
          <Text
            style={{ ...s.mono, fontSize: 7, color: C.muted }}
            render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`}
          />
        </View>

        {/* Cabecera principal */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View>
            <Brand size={32} textSize={21} />
            <Text style={{ ...s.mono, fontSize: 7, letterSpacing: 1.2, color: C.muted, textTransform: "uppercase", marginTop: 4 }}>
              {COMPANY.descriptor}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ ...s.kicker }}>Propuesta comercial</Text>
            <Text style={{ fontWeight: 700, fontSize: 15, color: C.ink, marginTop: 2 }}>{numberLabel}</Text>
            <Text style={{ fontSize: 8, color: C.gray, marginTop: 7 }}>Fecha: {formatDateLong(q.date)}</Text>
            <Text style={{ fontSize: 8, color: C.gray }}>Válida hasta: {formatDateLong(validUntil)}</Text>
          </View>
        </View>

        {/* Título */}
        <View style={{ marginTop: 26 }}>
          <View
            style={{
              alignSelf: "flex-start",
              backgroundColor: C.orangeTint,
              borderRadius: 20,
              paddingHorizontal: 9,
              paddingVertical: 3,
            }}
          >
            <Text style={{ ...s.mono, fontSize: 7, letterSpacing: 1.2, color: C.orangeText, textTransform: "uppercase" }}>
              {modalLabel}
            </Text>
          </View>
          <Text style={{ fontWeight: 800, fontSize: 24, color: C.ink, letterSpacing: -0.6, lineHeight: 1.15, marginTop: 8 }}>
            {title}
          </Text>
        </View>

        {/* Cliente / Signal */}
        <View style={{ flexDirection: "row", gap: 20, marginTop: 18, backgroundColor: C.tint, borderRadius: 6, padding: 14 }}>
          <InfoBlock
            label="Preparada para"
            lines={[
              q.client.company,
              q.client.contactName
                ? q.client.contactRole
                  ? `Atn.: ${q.client.contactName} · ${q.client.contactRole}`
                  : `Atn.: ${q.client.contactName}`
                : undefined,
              q.client.email,
              q.client.phone,
              q.client.address,
            ]}
          />
          <InfoBlock
            label="Preparada por"
            lines={[
              q.preparedBy || COMPANY.brand,
              q.preparedBy ? `${COMPANY.brand} · ${COMPANY.legalName}` : COMPANY.legalName,
              COMPANY.email,
              `WhatsApp ${COMPANY.whatsapp}`,
            ]}
          />
        </View>

        {/* Apertura */}
        {q.intro.trim() ? (
          <View
            wrap={false}
            style={{ marginTop: 18, borderLeftWidth: 2, borderLeftColor: C.orange, paddingLeft: 12 }}
          >
            <Text style={{ fontSize: 9.5, color: C.text, lineHeight: 1.5 }}>{q.intro}</Text>
          </View>
        ) : null}

        {/* Objetivo */}
        {q.objective.trim() ? (
          <View style={s.section} wrap={false}>
            <Kicker>Objetivo</Kicker>
            <Text style={{ fontSize: 9.5, color: C.text, lineHeight: 1.5 }}>{q.objective}</Text>
          </View>
        ) : null}

        {/* Servicios */}
        <View style={s.section}>
          <Kicker>{isContract ? "Servicios incluidos" : "Alcance y entregables"}</Kicker>
          {isContract ? (
            <>
              <LineGroup
                title={monthlyLines.length > 0 && oneTimeLines.length > 0 ? "Pagos únicos (inicio)" : undefined}
                lines={oneTimeLines}
                isContract={isContract}
                subtotal={oneTimeLines.length > 1 ? t.oneTime : undefined}
                subtotalLabel="Subtotal pagos únicos"
              />
              <LineGroup
                title={monthlyLines.length > 0 && oneTimeLines.length > 0 ? "Servicios recurrentes (mensual)" : undefined}
                lines={monthlyLines}
                isContract={isContract}
                subtotal={monthlyLines.length > 1 ? t.monthly : undefined}
                subtotalLabel="Subtotal mensual"
              />
            </>
          ) : (
            <LineGroup lines={q.lines} isContract={false} />
          )}
        </View>

        {hasAds && (
          <View wrap={false} style={{ marginTop: 12, backgroundColor: C.orangeTint, borderRadius: 6, padding: 10 }}>
            <Text style={{ fontSize: 8.5, color: C.text }}>
              <Text style={{ fontWeight: 600 }}>Importante: </Text>
              {ADS_NOTE}
            </Text>
          </View>
        )}

        <Summary q={q} t={t} />

        {q.notes.trim() ? (
          <View style={s.section} wrap={false}>
            <Kicker>Notas</Kicker>
            <Text style={{ fontSize: 9, color: C.text, lineHeight: 1.5 }}>{q.notes}</Text>
          </View>
        ) : null}

        <Steps modalidad={q.modalidad} hasDeposit={t.deposit > 0} />

        {/* Términos */}
        {terms.length > 0 && (
          <View style={s.section}>
            <View wrap={false} minPresenceAhead={80}>
              <Kicker>Términos y condiciones</Kicker>
            </View>
            {terms.map((b, i) => (
              <View key={b.id} wrap={false} style={{ marginBottom: 9 }}>
                <Text style={{ fontWeight: 600, fontSize: 8.5, color: C.ink }}>
                  {i + 1}. {b.title}
                </Text>
                <Text style={{ fontSize: 8, color: C.gray, lineHeight: 1.45, marginTop: 1 }}>
                  {interpolate(b.body, vars)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Disclaimer de cierre: autorización de pago como parte del acuerdo */}
        <View
          wrap={false}
          style={{
            marginTop: 6,
            backgroundColor: C.orangeTint,
            borderLeftWidth: 2.5,
            borderLeftColor: C.orange,
            borderRadius: 4,
            paddingVertical: 9,
            paddingHorizontal: 12,
          }}
        >
          <Text style={{ fontWeight: 600, fontSize: 9, color: C.ink, lineHeight: 1.45 }}>{PAYMENT_AUTH_NOTE}</Text>
        </View>

        {/* Aceptación */}
        <View wrap={false} style={{ marginTop: 18 }}>
          <Kicker>Aceptación</Kicker>
          <Text style={{ fontSize: 8.5, color: C.gray, marginBottom: 4 }}>
            {NEXT_STEPS} Para aceptar esta propuesta, firme y devuélvala a {COMPANY.email}.
          </Text>
          <View style={{ flexDirection: "row", gap: 36, marginTop: 4 }}>
            <SignatureBox title="Aceptación del cliente" name={q.client.contactName || q.client.company} />
            <SignatureBox title={`${COMPANY.brand} · ${COMPANY.legalName}`} name={q.preparedBy} />
          </View>
        </View>
      </Page>
    </Document>
  );
}
