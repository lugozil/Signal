"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  COOKIE_PATH,
  LOGIN_PATH,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  checkPassword,
  isAuthConfigured,
  requireLogin,
  sessionToken,
} from "@/lib/cotizaciones/auth";
import { duplicateOf } from "@/lib/cotizaciones/defaults";
import { sanitizeQuote } from "@/lib/cotizaciones/sanitize";
import { NUMBER_PATTERN, createQuote, getQuote, updateQuote } from "@/lib/cotizaciones/store";

export type FormState = { error?: string };

export type SaveResult =
  | { ok: true; number: string; updatedAt: string; created: boolean }
  | { ok: false; error: string };

/** Guarda una cotización: nueva (number = null) o existente. */
export async function saveQuoteAction(number: string | null, payload: unknown): Promise<SaveResult> {
  await requireLogin();

  const input = sanitizeQuote(payload);
  if ("error" in input) return { ok: false, error: input.error };

  try {
    if (number === null) {
      const record = await createQuote(input);
      revalidatePath("/cotizaciones");
      return { ok: true, number: record.number, updatedAt: record.updatedAt, created: true };
    }
    if (!NUMBER_PATTERN.test(number)) return { ok: false, error: "Número de cotización inválido." };
    const record = await updateQuote(number, input);
    if (!record) return { ok: false, error: "Esta cotización ya no existe." };
    revalidatePath("/cotizaciones");
    revalidatePath(`/cotizaciones/editar/${number}`);
    return { ok: true, number: record.number, updatedAt: record.updatedAt, created: false };
  } catch (error) {
    console.error("saveQuoteAction", error);
    return { ok: false, error: "No se pudo guardar la cotización. Inténtalo de nuevo." };
  }
}

/** Crea una copia de una cotización guardada y abre la copia para editarla. */
export async function duplicateQuoteAction(formData: FormData) {
  await requireLogin();
  const number = String(formData.get("number") ?? "");
  const source = await getQuote(number);
  if (!source) redirect("/cotizaciones");

  const copy = await createQuote(duplicateOf(source));
  revalidatePath("/cotizaciones");
  redirect(`/cotizaciones/editar/${copy.number}?duplicada=${source.number}`);
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isAuthConfigured()) {
    return { error: "Falta configurar QR_TEAM_PASSWORD en el servidor." };
  }
  // Pequeña espera fija para frenar intentos de adivinar la clave.
  await new Promise((r) => setTimeout(r, 400));
  if (!checkPassword(String(formData.get("password") ?? ""))) {
    return { error: "Clave incorrecta." };
  }
  (await cookies()).set(SESSION_COOKIE, sessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: COOKIE_PATH,
    maxAge: SESSION_MAX_AGE,
  });
  redirect("/cotizaciones");
}

export async function logoutAction() {
  (await cookies()).delete({ name: SESSION_COOKIE, path: COOKIE_PATH });
  redirect(LOGIN_PATH);
}
