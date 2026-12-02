// Persistencia de cotizaciones.
// Producción (Netlify): Netlify Blobs, un JSON por cotización (clave = número SIG-2026-001),
// con consistencia fuerte. Desarrollo local (`next dev`, sin contexto de Netlify): .data/cotizaciones.json.
//
// Trampas verificadas en producción con el módulo de QR (ver lib/qr/store.ts):
//  - get() de una clave inexistente nunca termina en el runtime de Netlify: antes se comprueba con getMetadata().
//  - Blobs debe usar el fetch original de Next, no el parcheado.

import { promises as fs } from "node:fs";
import path from "node:path";
import { getStore, type Store } from "@netlify/blobs";
import type { Quote, StoredQuote } from "./types";

const STORE_NAME = "cotizaciones";
const LOCAL_FILE = path.join(process.cwd(), ".data", "cotizaciones.json");

export const NUMBER_PATTERN = /^SIG-\d{4}-\d{3,}$/;

interface Backend {
  get(number: string): Promise<StoredQuote | null>;
  list(): Promise<StoredQuote[]>;
  /** Devuelve false si el número ya existe. */
  insert(record: StoredQuote): Promise<boolean>;
  put(record: StoredQuote): Promise<void>;
}

function blobsBackend(store: Store): Backend {
  return {
    async get(number) {
      if (!(await store.getMetadata(number))) return null;
      return ((await store.get(number, { type: "json" })) as StoredQuote | null) ?? null;
    },
    async list() {
      const { blobs } = await store.list();
      const records = await Promise.all(
        blobs.map((b) => store.get(b.key, { type: "json" }) as Promise<StoredQuote | null>),
      );
      return records.filter((r): r is StoredQuote => r !== null);
    },
    async insert(record) {
      const res = await store.setJSON(record.number, record, { onlyIfNew: true });
      return res.modified;
    },
    async put(record) {
      await store.setJSON(record.number, record);
    },
  };
}

async function readLocal(): Promise<Record<string, StoredQuote>> {
  try {
    return JSON.parse(await fs.readFile(LOCAL_FILE, "utf8"));
  } catch {
    return {};
  }
}

async function writeLocal(data: Record<string, StoredQuote>) {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(data, null, 2));
}

const localBackend: Backend = {
  async get(number) {
    return (await readLocal())[number] ?? null;
  },
  async list() {
    return Object.values(await readLocal());
  },
  async insert(record) {
    const data = await readLocal();
    if (data[record.number]) return false;
    data[record.number] = record;
    await writeLocal(data);
    return true;
  },
  async put(record) {
    const data = await readLocal();
    data[record.number] = record;
    await writeLocal(data);
  },
};

// Next.js parchea el fetch global; Blobs debe hablar con la API con el original.
function rawFetch(): typeof fetch {
  const f = globalThis.fetch as typeof fetch & { _nextOriginalFetch?: typeof fetch };
  return f._nextOriginalFetch ?? f;
}

function backend(): Backend {
  if (process.env.QR_LOCAL_STORE === "1") return localBackend;
  try {
    return blobsBackend(getStore({ name: STORE_NAME, consistency: "strong", fetch: rawFetch() }));
  } catch (error) {
    // Fuera de Netlify (desarrollo local) no hay contexto de Blobs.
    if (process.env.NODE_ENV !== "production") return localBackend;
    throw error;
  }
}

export async function getQuote(number: string) {
  if (!NUMBER_PATTERN.test(number)) return null;
  return backend().get(number);
}

export async function listQuotes() {
  const records = await backend().list();
  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function nextNumber(existing: StoredQuote[], year: number) {
  const prefix = `SIG-${year}-`;
  let max = 0;
  for (const q of existing) {
    if (q.number.startsWith(prefix)) max = Math.max(max, Number(q.number.slice(prefix.length)) || 0);
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

/** Guarda una cotización nueva con el siguiente número correlativo del año. */
export async function createQuote(input: Quote): Promise<StoredQuote> {
  const db = backend();
  const now = new Date().toISOString();
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 8; attempt++) {
    const number = nextNumber(await db.list(), year);
    const record: StoredQuote = { ...input, number, createdAt: now, updatedAt: now };
    if (await db.insert(record)) return record;
  }
  throw new Error("No se pudo asignar un número de cotización. Inténtalo de nuevo.");
}

/** Actualiza una cotización existente; el número y la fecha de creación nunca cambian. */
export async function updateQuote(number: string, input: Quote): Promise<StoredQuote | null> {
  if (!NUMBER_PATTERN.test(number)) return null;
  const db = backend();
  const current = await db.get(number);
  if (!current) return null;
  const next: StoredQuote = {
    ...input,
    number: current.number,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
  };
  await db.put(next);
  return next;
}
