import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { descargarArchivo, type Factura } from "@/lib/cfdiexpress";
import { htmlFormatoClasico } from "@/lib/formatoClasico.mjs";
import { htmlAPdf } from "@/lib/pdf";

const ESPERA_MS = 2000;
const INTENTOS = 6;

/** El XML tarda unos segundos en quedar listo después de timbrar. */
export async function xmlConEspera(id: string): Promise<Uint8Array> {
  for (let i = 0; ; i++) {
    try {
      return await descargarArchivo(id, "xmlUrl");
    } catch (err) {
      if (i >= INTENTOS - 1) throw err;
      await new Promise((resolve) => setTimeout(resolve, ESPERA_MS));
    }
  }
}

/**
 * PDF con el formato del portal del SAT, armado desde el XML timbrado.
 * Si no hay Chrome ni Edge en la computadora, usa el PDF que genera el PAC.
 */
export async function pdfDeFactura(id: string, xml?: Uint8Array): Promise<Uint8Array> {
  try {
    const contenido = xml ?? (await xmlConEspera(id));
    return await htmlAPdf(await htmlFormatoClasico(new TextDecoder().decode(contenido)));
  } catch {
    return descargarArchivo(id, "pdfUrl");
  }
}

const limpio = (t: string) => t.replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim().slice(0, 60);

/** Expande ~ al inicio de la ruta. */
export function rutaReal(carpeta: string): string {
  return carpeta.startsWith("~") ? path.join(os.homedir(), carpeta.slice(1)) : carpeta;
}

/**
 * Guarda XML y PDF en <carpeta_facturas>/<fecha> <cliente>/.
 * Devuelve la carpeta donde quedaron.
 */
export async function guardarArchivos(factura: Factura, cliente: string, carpetaBase: string): Promise<string> {
  const fecha = (factura.fecha ?? new Date().toISOString()).slice(0, 10);
  const carpeta = path.join(rutaReal(carpetaBase), `${fecha} ${limpio(cliente)}`);
  const nombre = `Factura ${factura.serie ?? ""}${factura.folio ?? ""} ${limpio(cliente)}`.replace(/\s+/g, " ");

  await mkdir(carpeta, { recursive: true });
  const xml = await xmlConEspera(factura.id);
  await writeFile(path.join(carpeta, `${nombre}.xml`), xml);
  await writeFile(path.join(carpeta, `${nombre}.pdf`), await pdfDeFactura(factura.id, xml));
  return carpeta;
}
