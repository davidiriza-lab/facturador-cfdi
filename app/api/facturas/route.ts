import { NextResponse } from "next/server";
import { guardarArchivos } from "@/lib/archivos";
import { cfdiExpress, CfdiExpressError, listarFacturasPac, type Factura } from "@/lib/cfdiexpress";
import { leerConfiguracion, leerSecreto } from "@/lib/privado";

/** Forma del cuerpo que envía el formulario (o Claude desde el chat). */
type NuevaFacturaBody = {
  idempotency_key: string;
  customer: {
    legal_name: string;
    tax_id: string;
    tax_system: string;
    zip: string;
  };
  items: {
    quantity: number;
    description: string;
    product_key: string;
    price: number;
  }[];
  prices_include_tax: boolean;
  retenciones: boolean;
  use: string;
  payment_form: string;
  payment_method: string;
};

const ESPERA_MS = 2000;
const INTENTOS = 5;

/** En carga extrema el PAC responde 202 sin UUID: hay que consultar hasta que termine. */
async function esperarTimbrado(inicial: Factura): Promise<Factura> {
  let factura = inicial;
  for (let i = 0; i < INTENTOS && factura.status === "stamping"; i++) {
    await new Promise((resolve) => setTimeout(resolve, ESPERA_MS));
    factura = await cfdiExpress<Factura>(`/v1/invoices/${encodeURIComponent(factura.id)}`);
  }
  if (factura.status === "stamp_failed") {
    throw new CfdiExpressError(factura.failure?.detail ?? "El SAT rechazó la factura.", 422);
  }
  if (!factura.uuid) {
    throw new CfdiExpressError("El SAT sigue procesando. Vuelve a pulsar Timbrar en un momento.", 504);
  }
  return factura;
}

/**
 * POST /api/facturas
 * Timbra con el PAC y guarda XML + PDF en la carpeta de facturas.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as NuevaFacturaBody;
    const [config, secreto] = await Promise.all([leerConfiguracion(), leerSecreto()]);
    if (!config || !secreto) {
      return NextResponse.json({ ok: false, error: "Falta configurar el facturador." }, { status: 400 });
    }
    if (!body.customer?.tax_id || !body.items?.length || !body.idempotency_key) {
      return NextResponse.json(
        { ok: false, error: "Faltan datos: cliente (RFC) y al menos un concepto." },
        { status: 400 }
      );
    }

    const { isr, iva } = config.retenciones_a_empresas;
    const respuesta = await cfdiExpress<Factura>("/v1/invoices", {
      method: "POST",
      idempotencyKey: body.idempotency_key,
      body: {
        merchantId: secreto.emisor_id,
        metodoPago: body.payment_method,
        formaPago: body.payment_form,
        usoCfdi: body.use,
        pricesIncludeTax: body.prices_include_tax,
        receiver: {
          rfc: body.customer.tax_id,
          name: body.customer.legal_name,
          zip: body.customer.zip,
          regimenFiscal: body.customer.tax_system,
        },
        items: body.items.map((it) => ({
          productCode: it.product_key,
          unitCode: config.factura.clave_unidad,
          description: it.description,
          quantity: it.quantity,
          unitPrice: it.price,
          ivaRate: 0.16,
          ...(body.retenciones && isr > 0 ? { isrRetRate: isr } : {}),
          ...(body.retenciones && iva > 0 ? { ivaRetRate: iva } : {}),
        })),
      },
    });
    const invoice = await esperarTimbrado(respuesta);

    // La factura ya es válida: si guardar los archivos falla, se avisa sin marcar error.
    let carpeta: string | null = null;
    let aviso: string | null = null;
    try {
      carpeta = await guardarArchivos(invoice, body.customer.legal_name, config.carpeta_facturas);
    } catch (err) {
      aviso = `Timbrada, pero no pude guardar los archivos: ${(err as Error).message}`;
    }

    return NextResponse.json({
      ok: true,
      id: invoice.id,
      uuid: invoice.uuid,
      serie: invoice.serie ?? null,
      folio: invoice.folio,
      total: invoice.total,
      modo: secreto.modo,
      carpeta,
      aviso,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    const status = err instanceof CfdiExpressError ? err.status : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}

/**
 * GET /api/facturas
 * Lista las facturas de este emisor, tal como las tiene el PAC.
 */
export async function GET() {
  try {
    const secreto = await leerSecreto();
    if (!secreto) return NextResponse.json({ ok: false, error: "Falta configurar el facturador." }, { status: 400 });
    return NextResponse.json({ ok: true, modo: secreto.modo, facturas: await listarFacturasPac(secreto.emisor_id) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
