import { NextResponse } from "next/server";
import { cfdiExpress, CfdiExpressError, type Factura } from "@/lib/cfdiexpress";

const MOTIVOS = ["02", "03", "04"];

/**
 * POST /api/facturas/:id/cancelar   (:id = id de la factura en el PAC)
 * Cancela la factura ante el SAT con un motivo (obligatorio desde 2022). Consume un timbre.
 *
 * Body: { motive: "02" | "03" | "04" }  (el 01 pide folio de sustitución y aquí no se captura)
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { motive } = (await request.json()) as { motive?: string };
    const motivo = motive ?? "02";
    if (!MOTIVOS.includes(motivo)) {
      return NextResponse.json({ ok: false, error: "Motivo no soportado: usa 02, 03 o 04." }, { status: 400 });
    }

    // Llave fija por factura y motivo: reintentar no cobra una segunda cancelación.
    const factura = await cfdiExpress<Factura>(`/v1/invoices/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      idempotencyKey: `cancelar-${id}-${motivo}`,
      body: { motivo },
    });
    return NextResponse.json({ ok: true, status: factura.status });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    const status = err instanceof CfdiExpressError ? err.status : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
