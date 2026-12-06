import { leerSecreto } from "@/lib/privado";

/**
 * Cliente de CFDI Express, el PAC que timbra las facturas ante el SAT.
 * No tiene SDK: es REST con llave Bearer. Documentación: https://cfdi.express/docs/api
 *
 * Llave sk_test_  → modo prueba (sandbox, sin valor fiscal).
 * Llave sk_live_  → modo real (cada timbre cuesta $1 MXN de tu saldo).
 * Cada modo tiene sus propios emisores, saldo y facturas.
 */
const BASE_URL = "https://api.cfdi.express";

export class CfdiExpressError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export type Receptor = {
  rfc: string;
  nombre: string;
  regimenFiscal: string;
  domicilioFiscal: string;
};

export type Factura = {
  id: string;
  merchantId?: string;
  status: "stamping" | "stamped" | "stamp_failed" | "cancel_pending" | "cancelled";
  uuid: string | null;
  serie?: string | null;
  folio: number | null;
  total: number;
  fecha: string | null;
  receiver?: Receptor;
  failure?: { code?: string; detail?: string };
  files?: { status: string; xmlUrl?: string; pdfUrl?: string };
};

export type Emisor = {
  id: string;
  rfc: string;
  legalName: string;
  csd: { status: string; validTo: string; registeredWithPac: boolean; serialNumber: string } | null;
};

export type Saldo = {
  livemode: boolean;
  balanceCentavos: number;
  timbresRemaining: number;
};

type Lista<T> = { data: T[]; has_more: boolean };

type Problema = {
  title?: string;
  detail?: string;
  subcode?: string;
  errors?: { path?: string; message?: string }[];
};

type Opciones = {
  method?: "GET" | "POST";
  idempotencyKey?: string;
  body?: unknown;
  /** Solo para /configurar, antes de que exista privado/secreto.json. */
  llave?: string;
};

export async function cfdiExpress<T>(ruta: string, opciones: Opciones = {}): Promise<T> {
  const llave = opciones.llave ?? (await leerSecreto())?.llave;
  if (!llave) {
    throw new CfdiExpressError("Falta conectar tu cuenta de CFDI Express: abre la página Configuración.", 400);
  }

  const res = await fetch(`${BASE_URL}${ruta}`, {
    method: opciones.method ?? "GET",
    headers: {
      Authorization: `Bearer ${llave}`,
      "Content-Type": "application/json",
      ...(opciones.idempotencyKey ? { "Idempotency-Key": opciones.idempotencyKey } : {}),
    },
    body: opciones.body === undefined ? undefined : JSON.stringify(opciones.body),
    cache: "no-store",
  });

  const data = (await res.json().catch(() => null)) as (T & Problema) | null;
  if (!res.ok || data === null) {
    const campos = (data?.errors ?? []).map((e) => `${e.path}: ${e.message}`).join("; ");
    const mensaje = data?.detail ?? data?.title ?? `CFDI Express respondió ${res.status}`;
    const codigo = data?.subcode ? ` [${data.subcode}]` : "";
    throw new CfdiExpressError(`${mensaje}${codigo}${campos ? ` (${campos})` : ""}`, res.status);
  }
  return data;
}

/** Las facturas más recientes de este emisor (máximo 100). */
export async function listarFacturasPac(emisorId: string): Promise<Factura[]> {
  const lista = await cfdiExpress<Lista<Factura>>("/v1/invoices?limit=100");
  return lista.data.filter((f) => !f.merchantId || f.merchantId === emisorId);
}

/** Baja el PDF o XML del PAC. Las URLs firmadas caducan en 15 min: se piden cada vez. */
export async function descargarArchivo(id: string, tipo: "pdfUrl" | "xmlUrl"): Promise<Uint8Array> {
  const factura = await cfdiExpress<Factura>(`/v1/invoices/${encodeURIComponent(id)}`);
  const url = factura.files?.[tipo];
  if (!url) {
    throw new CfdiExpressError("El archivo aún no está listo. Intenta en unos segundos.", 409);
  }
  const archivo = await fetch(url, { cache: "no-store" });
  if (!archivo.ok) {
    throw new CfdiExpressError(`No se pudo descargar el archivo (${archivo.status}).`, 502);
  }
  return new Uint8Array(await archivo.arrayBuffer());
}
