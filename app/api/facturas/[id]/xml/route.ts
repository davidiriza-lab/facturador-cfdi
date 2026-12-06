import { NextResponse } from "next/server";
import { CfdiExpressError, descargarArchivo } from "@/lib/cfdiexpress";

/**
 * GET /api/facturas/:id/xml   (:id = id de la factura en el PAC)
 * Descarga el XML — el DOCUMENTO FISCAL REAL (el PDF es solo su representación).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const xml = await descargarArchivo(id, "xmlUrl");

    return new Response(new Uint8Array(xml), {
      headers: {
        "Content-Type": "application/xml",
        "Content-Disposition": `attachment; filename="factura-${id}.xml"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    const status = err instanceof CfdiExpressError ? err.status : 500;
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
