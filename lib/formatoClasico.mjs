/**
 * Arma el HTML del PDF con el formato de representación impresa del portal del SAT.
 * Parte del XML timbrado: no timbra ni cambia nada.
 */
import QRCode from "qrcode";

const REGIMENES = {
  601: "General de Ley Personas Morales",
  603: "Personas Morales con Fines no Lucrativos",
  605: "Sueldos y Salarios e Ingresos Asimilados a Salarios",
  606: "Arrendamiento",
  608: "Demás ingresos",
  612: "Personas Físicas con Actividades Empresariales y Profesionales",
  616: "Sin obligaciones fiscales",
  621: "Incorporación Fiscal",
  625: "Régimen de las Actividades Empresariales con ingresos a través de Plataformas Tecnológicas",
  626: "Régimen Simplificado de Confianza",
};
const USOS = {
  G01: "Adquisición de mercancías.",
  G02: "Devoluciones, descuentos o bonificaciones.",
  G03: "Gastos en general.",
  I04: "Equipo de cómputo y accesorios.",
  S01: "Sin efectos fiscales.",
  CP01: "Pagos.",
};
const FORMAS = {
  "01": "Efectivo",
  "02": "Cheque nominativo",
  "03": "Transferencia electrónica de fondos (incluye SPEI)",
  "04": "Tarjeta de crédito",
  28: "Tarjeta de débito",
  99: "Por definir",
};
const METODOS = { PUE: "Pago en una sola exhibición", PPD: "Pago en parcialidades o diferido" };
const EFECTOS = { I: "Ingreso", E: "Egreso", P: "Pago", T: "Traslado", N: "Nómina" };
const EXPORTACION = { "01": "No aplica", "02": "Definitiva", "03": "Temporal" };
const OBJETOS = { "01": "No objeto de impuesto.", "02": "Sí objeto de impuesto.", "03": "Sí objeto de impuesto y no obligado al desglose." };
const MONEDAS = { MXN: "Peso Mexicano", USD: "Dólar americano" };
const UNIDADES = { ACT: "Actividad", E48: "Unidad de servicio", H87: "Pieza" };
const IMPUESTOS = { "001": "ISR", "002": "IVA", "003": "IEPS" };

const desescapar = (t) =>
  t.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const html = (t) =>
  String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const atributos = (etiqueta) =>
  Object.fromEntries([...etiqueta.matchAll(/([\w:]+)="([^"]*)"/g)].map((m) => [m[1], desescapar(m[2])]));
const nodo = (xml, nombre) => {
  const m = xml.match(new RegExp(`<${nombre}\\b[^>]*>`));
  if (!m) throw new Error(`El XML no trae ${nombre}`);
  return atributos(m[0]);
};
const nodos = (xml, nombre) => [...xml.matchAll(new RegExp(`<${nombre}\\b[^>]*>`, "g"))].map((m) => atributos(m[0]));
const dinero = (n) => `$ ${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const miles = (t) => {
  const [entero, decimales] = String(t).split(".");
  return `${Number(entero).toLocaleString("en-US")}${decimales ? `.${decimales}` : ""}`;
};
const seis = (n) => miles(Number(n).toFixed(6));
const tasa = (t) => {
  const valor = (Number(t) * 100).toFixed(4).replace(/0+$/, "");
  const [entero, decimales = ""] = valor.split(".");
  return `${entero}.${decimales.padEnd(2, "0")}%`;
};
const fecha = (t) => t.replace("T", " ");

function bloqueConcepto(concepto) {
  const c = atributos(concepto.match(/<cfdi:Concepto\b[^>]*>/)[0]);
  const lineas = [
    ...nodos(concepto, "cfdi:Traslado").map((i) => ({ ...i, tipo: "Traslado" })),
    ...nodos(concepto, "cfdi:Retencion").map((i) => ({ ...i, tipo: "Retención" })),
  ];
  return `
  <table class="grid">
    <tr class="head">
      <th style="width:9%">Clave del producto y/o servicio</th><th style="width:10%">No. identificación</th>
      <th style="width:10%">Cantidad</th><th style="width:10%">Clave de unidad</th><th style="width:10%">Unidad</th>
      <th style="width:11%">Valor unitario</th><th style="width:13%">Importe</th><th style="width:13%">Descuento</th>
      <th style="width:14%">Objeto impuesto</th>
    </tr>
    <tr class="vals">
      <td>${html(c.ClaveProdServ)}</td><td>${html(c.NoIdentificacion)}</td><td>${Number(c.Cantidad).toFixed(2)}</td>
      <td>${html(c.ClaveUnidad)}</td><td>${html(c.Unidad ?? UNIDADES[c.ClaveUnidad] ?? "")}</td>
      <td>${miles(Number(c.ValorUnitario).toFixed(2))}</td><td>${seis(c.Importe)}</td>
      <td>${c.Descuento ? seis(c.Descuento) : ""}</td><td>${html(OBJETOS[c.ObjetoImp] ?? c.ObjetoImp)}</td>
    </tr>
  </table>
  <div class="detalle">
    <table class="desc">
      <tr class="alto"><th style="width:20%">Descripción</th><td colspan="2">${html(c.Descripcion)}</td></tr>
      <tr class="head"><th colspan="2" style="width:50%">Número de pedimento</th><th style="width:50%">Número de cuenta predial</th></tr>
      <tr class="vacia"><td colspan="2"></td><td></td></tr>
    </table>
    <table class="imp">
      <tr><th>Impuesto</th><th>Tipo</th><th>Base</th><th>Tipo<br>Factor</th><th>Tasa o<br>Cuota</th><th>Importe</th></tr>
      ${lineas
        .map(
          (i) => `<tr><td>${IMPUESTOS[i.Impuesto] ?? i.Impuesto}</td><td>${i.tipo}</td><td>${seis(i.Base)}</td>
          <td>${html(i.TipoFactor)}</td><td>${i.TasaOCuota ? tasa(i.TasaOCuota) : ""}</td><td>${i.Importe ? seis(i.Importe) : ""}</td></tr>`
        )
        .join("")}
    </table>
  </div>`;
}

function resumenImpuestos(conceptos) {
  const suma = (etiqueta) => {
    const total = new Map();
    for (const concepto of conceptos) {
      for (const i of nodos(concepto, etiqueta)) {
        const clave = `${i.Impuesto}|${i.TasaOCuota ?? ""}`;
        total.set(clave, (total.get(clave) ?? 0) + Number(i.Importe ?? 0));
      }
    }
    return [...total.entries()].map(([clave, importe]) => {
      const [impuesto, cuota] = clave.split("|");
      return { impuesto: IMPUESTOS[impuesto] ?? impuesto, cuota, importe };
    });
  };
  const fila = (titulo, lista, conTasa) =>
    lista
      .map(
        (l, n) => `<tr><td class="b">${n === 0 ? titulo : ""}</td><td>${l.impuesto}</td>
        <td>${conTasa && l.cuota ? tasa(l.cuota) : ""}</td><td class="r">${dinero(l.importe)}</td></tr>`
      )
      .join("");
  return fila("Impuestos trasladados", suma("cfdi:Traslado"), true) + fila("Impuestos retenidos", suma("cfdi:Retencion"), false);
}

/**
 * @param {string} xml CFDI timbrado
 * @returns {Promise<string>} HTML listo para imprimir en tamaño carta
 */
export async function htmlFormatoClasico(xml) {
  const comp = nodo(xml, "cfdi:Comprobante");
  const emisor = nodo(xml, "cfdi:Emisor");
  const receptor = nodo(xml, "cfdi:Receptor");
  const timbre = nodo(xml, "tfd:TimbreFiscalDigital");
  const conceptos = [...xml.matchAll(/<cfdi:Concepto\b[\s\S]*?<\/cfdi:Concepto>/g)].map((m) => m[0]);

  const uuid = timbre.UUID.toUpperCase();
  const cadena = `||${timbre.Version}|${timbre.UUID}|${timbre.FechaTimbrado}|${timbre.RfcProvCertif}|${timbre.SelloCFD}|${timbre.NoCertificadoSAT}||`;
  const urlSat =
    "https://verificacfdi.facturaelectronica.sat.gob.mx/default.aspx?" +
    `id=${timbre.UUID}&re=${encodeURIComponent(emisor.Rfc)}&rr=${encodeURIComponent(receptor.Rfc)}` +
    `&tt=${comp.Total}&fe=${encodeURIComponent(timbre.SelloCFD.slice(-8))}`;
  const qr = await QRCode.toDataURL(urlSat, { errorCorrectionLevel: "M", margin: 0, width: 500 });

  const pagina = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Arimo:wght@400;700&display=block"><style>
    @page { size: letter; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Arimo, Helvetica, sans-serif; color: #111; width: 8.5in; height: 11in; position: relative; }
    .hoja { padding: 0.72in 0.36in 0 0.36in; }
    .sangria { padding: 0 0.04in; }
    .generales { display: grid; grid-template-columns: 46% 54%; font-size: 8.7pt; line-height: 1.22; }
    .dl { display: grid; row-gap: 3.2pt; align-content: start; }
    .dl.izq { grid-template-columns: 0.98in 1fr; }
    .dl.der { grid-template-columns: 1.72in 1fr; }
    .nowrap { white-space: nowrap; }
    .dl b { font-weight: 700; }
    h2 { font-size: 10.5pt; margin: 9pt 0 15pt; }
    table { border-collapse: collapse; }
    .grid { width: 100%; table-layout: fixed; font-size: 6.2pt; text-align: center; }
    .grid th, .grid td, .desc th, .desc td { border: 0.6pt solid #111; }
    .head th, .desc .alto th { background: #c8c8c8; font-weight: 700; }
    .grid .head th { padding: 3pt 1pt; height: 24pt; vertical-align: middle; }
    .grid .vals td { padding: 1pt; height: 9pt; }
    .detalle { display: grid; grid-template-columns: 44.4% 55.6%; margin-top: 0; }
    .desc { width: 100%; table-layout: fixed; font-size: 6.2pt; text-align: center; }
    .desc .alto th, .desc .alto td { height: 44pt; border-top: 0; }
    .desc .alto td { text-align: left; vertical-align: middle; padding: 0 2pt; font-size: 6.4pt; }
    .desc .head th { padding: 1.5pt; }
    .desc .vacia td { height: 9pt; }
    .imp { width: 100%; font-size: 6pt; text-align: center; align-self: start; }
    .imp th { font-weight: 700; padding: 3pt 2pt 2pt; }
    .imp td { padding: 0.6pt 2pt; }
    .totales { display: grid; grid-template-columns: 54% 46%; margin-top: 24pt; font-size: 8.5pt; }
    .pago { display: grid; grid-template-columns: 1.33in 1fr; row-gap: 5.5pt; align-content: start; padding-left: 0.04in; }
    .pago b { font-weight: 700; }
    .suma { width: 100%; font-size: 8.5pt; }
    .suma td { padding: 1.3pt 0; }
    .suma .b { font-weight: 700; width: 1.35in; }
    .suma .r { text-align: right; }
    .sello { font-size: 6.45pt; margin-top: 15pt; line-height: 1.35; word-break: break-all; padding: 0 0.04in; }
    .sello b { display: block; font-size: 6.6pt; margin-bottom: 4pt; }
    .pie { display: grid; grid-template-columns: 1.4in 1fr; column-gap: 0.02in; margin-top: 7pt; padding-left: 0.04in; font-size: 6.45pt; line-height: 1.35; }
    .pie img { width: 1.03in; height: 1.03in; margin-top: 4pt; }
    .pie b { font-weight: 700; }
    .cadena { word-break: break-all; margin: 2pt 0 5pt; }
    .cert { display: grid; grid-template-columns: 1.74in 1.38in 1.26in 1fr; row-gap: 6pt; }
    .legal { position: absolute; bottom: 0.47in; left: 0; right: 0; text-align: center; font-size: 7pt; font-weight: 700; }
    .num { position: absolute; bottom: 0.45in; right: 0.52in; font-size: 7pt; }
  </style></head><body><div class="hoja">
    <div class="sangria generales">
      <div class="dl izq">
        <b>RFC emisor:</b><span>${html(emisor.Rfc)}</span>
        <b>Nombre emisor:</b><span>${html(emisor.Nombre)}</span>
        <b>RFC receptor:</b><span>${html(receptor.Rfc)}</span>
        <b>Nombre receptor:</b><span>${html(receptor.Nombre)}</span>
        <b>Código postal del receptor:</b><span>${html(receptor.DomicilioFiscalReceptor)}</span>
        <b>Régimen fiscal receptor:</b><span>${html(REGIMENES[receptor.RegimenFiscalReceptor] ?? receptor.RegimenFiscalReceptor)}</span>
        <b>Uso CFDI:</b><span>${html(USOS[receptor.UsoCFDI] ?? receptor.UsoCFDI)}</span>
      </div>
      <div class="dl der">
        <b>Folio fiscal:</b><span class="nowrap">${uuid}</span>
        <b>No. de serie del CSD:</b><span>${html(comp.NoCertificado)}</span>
        <b>Código postal, fecha y hora de emisión:</b><span>${html(comp.LugarExpedicion)} ${fecha(comp.Fecha)}</span>
        <b>Efecto de comprobante:</b><span>${html(EFECTOS[comp.TipoDeComprobante] ?? comp.TipoDeComprobante)}</span>
        <b>Régimen fiscal:</b><span>${html(REGIMENES[emisor.RegimenFiscal] ?? emisor.RegimenFiscal)}</span>
        <b>Exportación:</b><span>${html(EXPORTACION[comp.Exportacion] ?? comp.Exportacion)}</span>
      </div>
    </div>
    <h2 class="sangria">Conceptos</h2>
    ${conceptos.map(bloqueConcepto).join("")}
    <div class="totales">
      <div class="pago">
        <b>Moneda:</b><span>${html(MONEDAS[comp.Moneda] ?? comp.Moneda)}</span>
        <b>Forma de pago:</b><span>${html(FORMAS[comp.FormaPago] ?? comp.FormaPago)}</span>
        <b>Método de pago:</b><span>${html(METODOS[comp.MetodoPago] ?? comp.MetodoPago)}</span>
      </div>
      <table class="suma">
        <tr><td class="b">Subtotal</td><td></td><td></td><td class="r">${dinero(comp.SubTotal)}</td></tr>
        ${resumenImpuestos(conceptos)}
        <tr><td class="b">Total</td><td></td><td></td><td class="r"><b>${dinero(comp.Total)}</b></td></tr>
      </table>
    </div>
    <div class="sello"><b>Sello digital del CFDI:</b>${html(timbre.SelloCFD)}</div>
    <div class="sello" style="margin-top:9pt"><b>Sello digital del SAT:</b>${html(timbre.SelloSAT)}</div>
    <div class="pie">
      <img src="${qr}" alt="Código QR de verificación">
      <div>
        <b>Cadena Original del complemento de certificación digital del SAT:</b>
        <div class="cadena">${html(cadena)}</div>
        <div class="cert">
          <b>RFC del proveedor de certificación:</b><span>${html(timbre.RfcProvCertif)}</span>
          <b>Fecha y hora de certificación:</b><span>${fecha(timbre.FechaTimbrado)}</span>
          <b>No. de serie del certificado SAT</b><span>${html(timbre.NoCertificadoSAT)}</span>
        </div>
      </div>
    </div>
  </div>
  <div class="legal">Este documento es una representación impresa de un CFDI</div>
  <div class="num">Página 1 de 1</div>
  </body></html>`;

  return pagina;
}
