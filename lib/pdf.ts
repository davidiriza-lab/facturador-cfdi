import { existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const ESPERA_MS = 20000;

/** Navegadores donde suelen estar instalados Chrome, Edge o Chromium. */
const NAVEGADORES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

export function navegadorDisponible(): string | null {
  return NAVEGADORES.find((ruta) => existsSync(ruta)) ?? null;
}

/** Imprime HTML a PDF con el Chrome o Edge que ya tengas instalado. */
export async function htmlAPdf(html: string): Promise<Uint8Array> {
  const executablePath = navegadorDisponible();
  if (!executablePath) throw new Error("No encontré Google Chrome ni Microsoft Edge para hacer el PDF.");

  const navegador = await puppeteer.launch({ executablePath, headless: true });
  try {
    const pagina = await navegador.newPage();
    await pagina.setContent(html, { waitUntil: "load", timeout: ESPERA_MS });
    return await pagina.pdf({ printBackground: true, preferCSSPageSize: true });
  } finally {
    await navegador.close();
  }
}
