import { existsSync } from "node:fs";
import Link from "next/link";
import { REGIMENES } from "@/lib/catalogos";
import { cfdiExpress, type Saldo } from "@/lib/cfdiexpress";
import { leerConfiguracion, leerSecreto, RUTAS } from "@/lib/privado";
import Conectar from "./Conectar";

export const dynamic = "force-dynamic";

const nombreRegimen = (code: string) => REGIMENES.find((r) => r.code === code)?.label ?? code;
const porcentaje = (t: number) => `${Number((t * 100).toFixed(4))}%`;

export default async function Configurar() {
  let config = null;
  let errorConfig: string | null = null;
  try {
    config = await leerConfiguracion();
  } catch (err) {
    errorConfig = (err as Error).message;
  }
  const secreto = await leerSecreto();
  const csdEnCarpeta = existsSync(RUTAS.cer) && existsSync(RUTAS.key);

  let timbres: number | null = null;
  if (secreto) {
    try {
      timbres = (await cfdiExpress<Saldo>("/v1/balance")).timbresRemaining;
    } catch {
      timbres = null;
    }
  }

  return (
    <div className="fx-shell">
      <main className="fx-wrap">
        <header className="fx-header">
          <div>
            <h1>Configuración</h1>
            <p className="fx-kicker">Facturador CFDI 4.0</p>
          </div>
          {secreto && (
            <Link className="fx-accion" href="/">
              Ir a facturar
            </Link>
          )}
        </header>

        {!config ? (
          <section className="fx-card">
            <div className="fx-titulo">
              <h2>Falta un paso con Claude</h2>
            </div>
            {errorConfig && <p className="fx-ayuda fx-alerta">{errorConfig}</p>}
            <p className="fx-ayuda">
              Vuelve al chat y escríbele a Claude: <b>configura mi facturador</b>. Él busca tu Constancia de Situación
              Fiscal y tu sello digital en tu computadora y llena tus datos. Después regresa a esta página.
            </p>
          </section>
        ) : (
          <>
            <section className="fx-card">
              <div className="fx-titulo">
                <h2>Tus datos</h2>
              </div>
              <dl className="fx-datos">
                <dt>Nombre</dt>
                <dd>{config.emisor.nombre}</dd>
                <dt>RFC</dt>
                <dd>{config.emisor.rfc}</dd>
                <dt>Régimen</dt>
                <dd>{nombreRegimen(config.emisor.regimen)}</dd>
                <dt>Código postal</dt>
                <dd>{config.emisor.cp}</dd>
                <dt>Clave SAT</dt>
                <dd>{config.factura.clave_producto}</dd>
                <dt>Retención a empresas</dt>
                <dd>
                  {config.retenciones_a_empresas.isr > 0 || config.retenciones_a_empresas.iva > 0
                    ? `ISR ${porcentaje(config.retenciones_a_empresas.isr)} · IVA ${porcentaje(config.retenciones_a_empresas.iva)}`
                    : "Ninguna"}
                </dd>
                <dt>Facturas en</dt>
                <dd>{config.carpeta_facturas}</dd>
                <dt>Sello digital</dt>
                <dd>{csdEnCarpeta ? "Listo (.cer y .key)" : "Falta: pídele a Claude que lo busque"}</dd>
              </dl>
              <p className="fx-ayuda">Si algo está mal, díselo a Claude en el chat y él lo corrige.</p>
            </section>

            <section className="fx-card">
              <div className="fx-titulo">
                <h2>Conecta tu cuenta de CFDI Express</h2>
              </div>
              {secreto && (
                <p className="fx-aviso ok">
                  Conectado en modo {secreto.modo === "real" ? "real" : "prueba"}
                  {timbres !== null ? ` · te quedan ${timbres} timbres` : ""}.
                </p>
              )}
              <ol className="fx-pasos">
                <li>
                  Crea tu cuenta en{" "}
                  <a href="https://dash.cfdi.express" target="_blank" rel="noreferrer">
                    dash.cfdi.express
                  </a>
                  . Cada factura cuesta $1 MXN y no hay mensualidad.
                </li>
                <li>
                  Copia tu llave. La de <b>prueba</b> empieza con <code>sk_test_</code> y no vale ante el SAT. La{" "}
                  <b>real</b> empieza con <code>sk_live_</code>; antes de usarla recarga saldo (mínimo $100).
                </li>
                <li>Pégala aquí con la contraseña de tu sello digital (CSD) y pulsa Conectar.</li>
              </ol>
              <Conectar listo={csdEnCarpeta} />
              <p className="fx-ayuda">
                Tu llave se guarda solo en esta computadora. La contraseña viaja únicamente a CFDI Express, que la
                necesita para sellar tus facturas, y no se guarda aquí. No las pegues en el chat.
              </p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
