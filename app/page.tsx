import { redirect } from "next/navigation";
import { listarFacturasPac, type Factura } from "@/lib/cfdiexpress";
import { leerConfiguracion, leerSecreto } from "@/lib/privado";
import Facturador, { type ClienteGuardado } from "./Facturador";

export const dynamic = "force-dynamic";

/** Los clientes guardados salen de las facturas ya hechas: el más reciente de cada RFC. */
function clientesDe(facturas: Factura[]): ClienteGuardado[] {
  const porRfc = new Map<string, ClienteGuardado>();
  for (const f of facturas) {
    const r = f.receiver;
    if (!r || porRfc.has(r.rfc)) continue;
    porRfc.set(r.rfc, { legal_name: r.nombre, tax_id: r.rfc, tax_system: r.regimenFiscal, zip: r.domicilioFiscal });
  }
  return [...porRfc.values()].sort((a, b) => a.legal_name.localeCompare(b.legal_name, "es"));
}

export default async function Home() {
  const [config, secreto] = await Promise.all([leerConfiguracion(), leerSecreto()]);
  if (!config || !secreto) redirect("/configurar");

  let facturas: Factura[] = [];
  let errorLista: string | null = null;
  try {
    facturas = await listarFacturasPac(secreto.emisor_id);
  } catch (err) {
    errorLista = (err as Error).message;
  }

  return (
    <Facturador
      config={config}
      modo={secreto.modo}
      facturas={facturas}
      clientes={clientesDe(facturas)}
      errorLista={errorLista}
    />
  );
}
