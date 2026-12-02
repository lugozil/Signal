// Auth del módulo de cotizaciones. Reutiliza la clave de equipo del panel de QR
// (QR_TEAM_PASSWORD / QR_SESSION_SECRET) pero con su propia cookie: la del QR tiene
// path "/qr" y no viajaría a "/cotizaciones".

import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkPassword, isAuthConfigured, sessionToken } from "@/lib/qr/auth";

export { checkPassword, isAuthConfigured, sessionToken };

export const SESSION_COOKIE = "signal_cot_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 180; // 180 días
export const COOKIE_PATH = "/cotizaciones";
export const LOGIN_PATH = "/cotizaciones/login";

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export async function isLoggedIn() {
  // Leer cookies primero para que todo se renderice por petición.
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!isAuthConfigured()) return false;
  return !!value && safeEqual(value, sessionToken());
}

/** Úsalo al inicio de cada página y de cada server action del módulo. */
export async function requireLogin() {
  if (!(await isLoggedIn())) redirect(LOGIN_PATH);
}
