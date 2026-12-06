import { chmod, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Todo lo personal vive en la carpeta privado/ (está en .gitignore):
 *   configuracion.json  datos del emisor y valores por omisión (los escribe Claude)
 *   secreto.json        llave de CFDI Express e id del emisor (lo escribe /configurar)
 *   csd.cer, csd.key    el Certificado de Sello Digital (los copia Claude)
 */
export const CARPETA_PRIVADA = path.join(process.cwd(), "privado");

export const RUTAS = {
  configuracion: path.join(CARPETA_PRIVADA, "configuracion.json"),
  secreto: path.join(CARPETA_PRIVADA, "secreto.json"),
  cer: path.join(CARPETA_PRIVADA, "csd.cer"),
  key: path.join(CARPETA_PRIVADA, "csd.key"),
};

export type Configuracion = {
  emisor: { rfc: string; nombre: string; regimen: string; cp: string };
  factura: {
    clave_producto: string;
    clave_unidad: string;
    uso_cfdi: string;
    forma_pago: string;
    metodo_pago: string;
  };
  /** Tasas que se retienen cuando el cliente es empresa (persona moral). 0 si no aplica. */
  retenciones_a_empresas: { isr: number; iva: number };
  /** Carpeta donde se guardan el XML y el PDF de cada factura. */
  carpeta_facturas: string;
};

export type Secreto = {
  llave: string;
  emisor_id: string;
  modo: "prueba" | "real";
};

async function leerJson<T>(ruta: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(ruta, "utf8")) as T;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new Error(`No se pudo leer ${path.basename(ruta)}: ${(err as Error).message}`);
  }
}

export async function leerConfiguracion(): Promise<Configuracion | null> {
  const c = await leerJson<Configuracion>(RUTAS.configuracion);
  if (!c) return null;
  const faltan = [
    !c.emisor?.rfc && "emisor.rfc",
    !c.emisor?.nombre && "emisor.nombre",
    !c.emisor?.regimen && "emisor.regimen",
    !/^\d{5}$/.test(c.emisor?.cp ?? "") && "emisor.cp",
    !/^\d{8}$/.test(c.factura?.clave_producto ?? "") && "factura.clave_producto",
    !c.carpeta_facturas && "carpeta_facturas",
  ].filter(Boolean);
  if (faltan.length) throw new Error(`A configuracion.json le falta: ${faltan.join(", ")}.`);
  return c;
}

export async function leerSecreto(): Promise<Secreto | null> {
  return leerJson<Secreto>(RUTAS.secreto);
}

export async function guardarSecreto(secreto: Secreto): Promise<void> {
  await writeFile(RUTAS.secreto, JSON.stringify(secreto, null, 2) + "\n", { mode: 0o600 });
  await chmod(RUTAS.secreto, 0o600);
}
