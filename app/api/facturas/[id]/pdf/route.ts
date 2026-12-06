import { NextResponse } from "next/server";
import { pdfDeFactura } from "@/lib/archivos";
import { CfdiExpressError } from "@/lib/cfdiexpress";

/**
 * GET /api/facturas/:id/pdf   (:id = id de la factura en el PAC)
 * PDF con el formato del portal del SAT, armado desde el XML timbrado.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const pdf = await pdfDeFactura(id);
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="factura-${id}.pdf"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    const status = err instanceof CfdiExpressError ? err.status : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
