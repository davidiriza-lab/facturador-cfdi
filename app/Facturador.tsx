"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FORMAS_PAGO, METODOS_PAGO, REGIMENES, USOS_CFDI } from "@/lib/catalogos";
import type { Factura } from "@/lib/cfdiexpress";
import type { Configuracion } from "@/lib/privado";

export type ClienteGuardado = {
  legal_name: string;
  tax_id: string;
  tax_system: string;
  zip: string;
};

type Item = {
  quantity: string;
  description: string;
  product_key: string;
  price: string;
};

type TipoCliente = "persona" | "empresa";

type Resultado =
  | { ok: true; id: string; serie: string | null; folio: number; uuid: string; total: number; carpeta: string | null; aviso: string | null }
  | { ok: false; error: string };

const CLIENTE_NUEVO: ClienteGuardado = { legal_name: "", tax_id: "", tax_system: "612", zip: "" };

const RFC_VALIDO = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;
const LARGO_RFC_MORAL = 12;
const IVA = 0.16;

const redondear = (n: number) => Math.round(n * 100) / 100;
const dinero = (n: number) =>
  n.toLocaleString("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: 2 });
const esMoral = (rfc: string) => rfc.trim().length === LARGO_RFC_MORAL;
const porcentaje = (t: number) => `${Number((t * 100).toFixed(4))}%`;
const regimenPara = (tipo: TipoCliente, actual: string) => (tipo === "empresa" ? "601" : actual === "601" ? "612" : actual);

function Candado({ bloqueado, nombre, onClick }: { bloqueado: boolean; nombre: string; onClick: () => void }) {
  const accion = `${bloqueado ? "Desbloquear" : "Bloquear"} ${nombre}`;
  return (
    <button type="button" className={`fx-candado ${bloqueado ? "" : "abierto"}`} onClick={onClick} aria-label={accion} title={accion}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d={bloqueado ? "M8 11V7a4 4 0 0 1 8 0v4" : "M8 11V7a4 4 0 0 1 7.5-2"} />
      </svg>
    </button>
  );
}

type Props = {
  config: Configuracion;
  modo: "prueba" | "real";
  facturas: Factura[];
  clientes: ClienteGuardado[];
  errorLista: string | null;
};

export default function Facturador({ config, modo, facturas, clientes, errorLista }: Props) {
  const router = useRouter();
  const ITEM_NUEVO: Item = { quantity: "1", description: "", product_key: config.factura.clave_producto, price: "" };
  const RETENCION_ISR = config.retenciones_a_empresas.isr;
  const RETENCION_IVA = config.retenciones_a_empresas.iva;
  const textoRetenciones = [RETENCION_ISR > 0 && `ISR ${porcentaje(RETENCION_ISR)}`, RETENCION_IVA > 0 && `IVA ${porcentaje(RETENCION_IVA)}`]
    .filter(Boolean)
    .join(" e ");
  const hayRetenciones = RETENCION_ISR > 0 || RETENCION_IVA > 0;
  const [customer, setCustomer] = useState(CLIENTE_NUEVO);
  const [items, setItems] = useState<Item[]>([{ ...ITEM_NUEVO }]);
  const [usoCfdi, setUsoCfdi] = useState(config.factura.uso_cfdi);
  const [paymentForm, setPaymentForm] = useState(config.factura.forma_pago);
  const [paymentMethod, setPaymentMethod] = useState(config.factura.metodo_pago);
  const [preciosConIva, setPreciosConIva] = useState(false);
  const [tipo, setTipo] = useState<TipoCliente>("persona");
  const [retenciones, setRetenciones] = useState(false);
  const [clienteBloqueado, setClienteBloqueado] = useState(false);
  const [clienteGuardado, setClienteGuardado] = useState(false);
  const [fijosBloqueados, setFijosBloqueados] = useState(true);
  const [revisando, setRevisando] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  // Se conserva si no hubo respuesta definitiva: reintentar no timbra dos veces.
  const llaveTimbrado = useRef("");

  const subtotal = redondear(
    items.reduce((suma, it) => {
      const importe = Number(it.quantity) * Number(it.price);
      return suma + (preciosConIva ? importe / (1 + IVA) : importe);
    }, 0)
  );
  const iva = redondear(subtotal * IVA);
  const retIsr = retenciones ? redondear(subtotal * RETENCION_ISR) : 0;
  const retIva = retenciones ? redondear(subtotal * RETENCION_IVA) : 0;
  const total = redondear(subtotal + iva - retIsr - retIva);

  const rfc = customer.tax_id.trim().toUpperCase();
  const faltantes = [
    !RFC_VALIDO.test(rfc) && "un RFC válido",
    !customer.legal_name.trim() && "la razón social",
    !/^\d{5}$/.test(customer.zip.trim()) && "el código postal de 5 dígitos",
    !items.every((it) => it.description.trim()) && "el concepto",
    !items.every((it) => Number(it.quantity) > 0 && Number(it.price) > 0) && "el precio",
  ].filter(Boolean);

  function editar<T>(setter: (valor: T) => void, valor: T) {
    setter(valor);
    setRevisando(false);
    setResultado(null);
  }

  /** Empresa lleva retenciones; persona, no. */
  function elegirTipo(nuevo: TipoCliente) {
    editar(setCustomer, { ...customer, tax_system: regimenPara(nuevo, customer.tax_system) });
    setTipo(nuevo);
    setRetenciones(hayRetenciones && nuevo === "empresa");
  }

  /** Un RFC completo sugiere el tipo: 12 caracteres empresa, 13 persona. El botón puede cambiarlo después. */
  function cambiarRfc(valor: string) {
    const nuevo = valor.toUpperCase();
    const largo = nuevo.trim().length;
    const sugerido = largo === LARGO_RFC_MORAL ? "empresa" : largo === LARGO_RFC_MORAL + 1 ? "persona" : tipo;
    editar(setCustomer, { ...customer, tax_id: nuevo, tax_system: sugerido === tipo ? customer.tax_system : regimenPara(sugerido, customer.tax_system) });
    if (sugerido !== tipo) {
      setTipo(sugerido);
      setRetenciones(hayRetenciones && sugerido === "empresa");
    }
  }

  function elegirCliente(taxId: string) {
    const c = clientes.find((cliente) => cliente.tax_id === taxId);
    const moral = Boolean(c && esMoral(c.tax_id));
    editar(setCustomer, c ? { ...c, tax_system: c.tax_system || (moral ? "601" : "612") } : CLIENTE_NUEVO);
    setClienteGuardado(Boolean(c?.tax_system && c.zip));
    setClienteBloqueado(Boolean(c?.tax_system && c.zip));
    setTipo(moral ? "empresa" : "persona");
    setRetenciones(hayRetenciones && moral);
  }

  /** El SAT exige forma 99 en PPD y no la admite en PUE. */
  function cambiarMetodo(metodo: string) {
    editar(setPaymentMethod, metodo);
    setPaymentForm(metodo === "PPD" ? "99" : paymentForm === "99" ? (config.factura.forma_pago === "99" ? "03" : config.factura.forma_pago) : paymentForm);
  }

  function setItem(i: number, patch: Partial<Item>) {
    editar(setItems, items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  async function timbrar() {
    setCargando(true);
    setResultado(null);
    if (!llaveTimbrado.current) llaveTimbrado.current = crypto.randomUUID();
    try {
      const res = await fetch("/api/facturas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: llaveTimbrado.current,
          customer: { ...customer, tax_id: rfc, legal_name: customer.legal_name.trim(), zip: customer.zip.trim() },
          items: items.map((it) => ({ ...it, quantity: Number(it.quantity), price: Number(it.price) })),
          prices_include_tax: preciosConIva,
          retenciones,
          use: usoCfdi,
          payment_form: paymentForm,
          payment_method: paymentMethod,
        }),
      });
      const data = (await res.json()) as Resultado;
      if (res.ok || (res.status < 500 && res.status !== 409)) llaveTimbrado.current = "";
      setResultado(data);
      setRevisando(false);
      if (data.ok) {
        setCustomer(CLIENTE_NUEVO);
        setItems([{ ...ITEM_NUEVO }]);
        setTipo("persona");
        setRetenciones(false);
        setClienteGuardado(false);
        setClienteBloqueado(false);
        setFijosBloqueados(true);
        router.refresh();
      }
    } catch {
      setResultado({ ok: false, error: "No se pudo conectar con el servidor. Puedes reintentar: no timbrará dos veces." });
    } finally {
      setCargando(false);
    }
  }

  async function cancelar(f: Factura) {
    if (!confirm(`¿Cancelar ante el SAT la factura ${f.serie ?? ""}${f.folio ?? ""} de ${f.receiver?.nombre ?? ""} por ${dinero(Number(f.total))}? Motivo 02, consume un timbre.`)) return;
    const res = await fetch(`/api/facturas/${f.id}/cancelar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motive: "02" }),
    });
    const data = await res.json();
    if (data.ok) router.refresh();
    else alert(`No se pudo cancelar: ${data.error}`);
  }

  return (
    <div className="fx-shell">
      <main className="fx-wrap">
        <header className="fx-header">
          <div>
            <h1>
              Facturas
              {modo === "prueba" && <span className="fx-modo">MODO PRUEBA</span>}
            </h1>
            <p className="fx-kicker">
              {config.emisor.nombre} · {config.emisor.rfc} · Régimen {config.emisor.regimen}
            </p>
          </div>
          <Link className="fx-accion" href="/configurar">
            Configuración
          </Link>
        </header>

        <section className="fx-card">
          <div className="fx-titulo">
            <h2>Cliente</h2>
            {clienteGuardado && <Candado bloqueado={clienteBloqueado} nombre="datos del cliente" onClick={() => setClienteBloqueado(!clienteBloqueado)} />}
          </div>
          <label className="fx-campo">
            Cliente guardado
            <select value={clientes.some((c) => c.tax_id === rfc) ? rfc : ""} onChange={(e) => elegirCliente(e.target.value)}>
              <option value="">Cliente nuevo</option>
              {clientes.map((c) => (
                <option key={c.tax_id} value={c.tax_id}>
                  {c.legal_name}
                </option>
              ))}
            </select>
          </label>
          <div className="fx-campo">
            Tipo de cliente
            <div className="fx-tipo" role="group" aria-label="Tipo de cliente">
              {(["persona", "empresa"] as const).map((t) => (
                <button key={t} type="button" className={tipo === t ? "activo" : ""} aria-pressed={tipo === t} disabled={clienteBloqueado} onClick={() => elegirTipo(t)}>
                  {t === "persona" ? "Persona" : "Empresa"}
                </button>
              ))}
            </div>
            <span className="fx-ayuda">{retenciones ? `Con retenciones: ${textoRetenciones}.` : "Sin retenciones."}</span>
            {rfc.length === LARGO_RFC_MORAL + (tipo === "empresa" ? 1 : 0) && (
              <span className="fx-ayuda fx-alerta">Este RFC parece de {tipo === "empresa" ? "persona" : "empresa"}. Revisa el tipo de cliente.</span>
            )}
          </div>
          <div className="fx-dos">
            <label className="fx-campo">
              RFC
              <input value={customer.tax_id} disabled={clienteBloqueado} onChange={(e) => cambiarRfc(e.target.value)} />
            </label>
            <label className="fx-campo">
              Razón social
              <input value={customer.legal_name} disabled={clienteBloqueado} onChange={(e) => editar(setCustomer, { ...customer, legal_name: e.target.value })} />
            </label>
            <label className="fx-campo">
              Régimen fiscal
              <select value={customer.tax_system} disabled={clienteBloqueado} onChange={(e) => editar(setCustomer, { ...customer, tax_system: e.target.value })}>
                {REGIMENES.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="fx-campo">
              Código postal fiscal
              <input inputMode="numeric" value={customer.zip} disabled={clienteBloqueado} onChange={(e) => editar(setCustomer, { ...customer, zip: e.target.value })} />
            </label>
          </div>
        </section>

        <section className="fx-card">
          <div className="fx-titulo">
            <h2>Concepto</h2>
          </div>
          {items.map((it, i) => (
            <div key={i} className="fx-concepto">
              <label className="fx-campo fx-ancho">
                Descripción
                <input value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} />
              </label>
              <label className="fx-campo">
                {preciosConIva ? "Precio con IVA" : "Precio sin IVA"}
                <input inputMode="decimal" value={it.price} onChange={(e) => setItem(i, { price: e.target.value })} />
              </label>
              <label className="fx-campo">
                Cantidad
                <input inputMode="decimal" value={it.quantity} disabled={fijosBloqueados} onChange={(e) => setItem(i, { quantity: e.target.value })} />
              </label>
              <label className="fx-campo">
                Clave SAT
                <input inputMode="numeric" value={it.product_key} disabled={fijosBloqueados} onChange={(e) => setItem(i, { product_key: e.target.value })} />
              </label>
            </div>
          ))}
          <div className="fx-enlaces">
            <button type="button" onClick={() => editar(setItems, [...items, { ...ITEM_NUEVO }])}>
              + Agregar concepto
            </button>
            {items.length > 1 && (
              <button type="button" onClick={() => editar(setItems, items.slice(0, -1))}>
                Quitar el último
              </button>
            )}
          </div>
        </section>

        <section className="fx-card">
          <div className="fx-titulo">
            <h2>Datos fijos</h2>
            <Candado bloqueado={fijosBloqueados} nombre="datos fijos" onClick={() => setFijosBloqueados(!fijosBloqueados)} />
          </div>
          <div className="fx-tres">
            <label className="fx-campo">
              Uso del CFDI
              <select value={usoCfdi} disabled={fijosBloqueados} onChange={(e) => editar(setUsoCfdi, e.target.value)}>
                {USOS_CFDI.map((u) => (
                  <option key={u.code} value={u.code}>
                    {u.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="fx-campo">
              Método de pago
              <select value={paymentMethod} disabled={fijosBloqueados} onChange={(e) => cambiarMetodo(e.target.value)}>
                {METODOS_PAGO.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="fx-campo">
              Forma de pago
              <select value={paymentForm} disabled={fijosBloqueados || paymentMethod === "PPD"} onChange={(e) => editar(setPaymentForm, e.target.value)}>
                {FORMAS_PAGO.filter((f) => (paymentMethod === "PPD" ? f.code === "99" : f.code !== "99")).map((f) => (
                  <option key={f.code} value={f.code}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {hayRetenciones && (
            <label className="fx-casilla">
              <input type="checkbox" checked={retenciones} onChange={(e) => editar(setRetenciones, e.target.checked)} />
              <span>
                Retenciones de persona moral
                <small>{textoRetenciones}. Las define el tipo de cliente; aquí puedes cambiarlas.</small>
              </span>
            </label>
          )}
          <label className="fx-casilla">
            <input type="checkbox" checked={preciosConIva} disabled={fijosBloqueados} onChange={(e) => editar(setPreciosConIva, e.target.checked)} />
            <span>Los precios ya incluyen IVA</span>
          </label>
        </section>

        <section className="fx-card">
          <dl className="fx-suma">
            <dt>Subtotal</dt>
            <dd>{dinero(subtotal)}</dd>
            <dt>IVA 16%</dt>
            <dd>{dinero(iva)}</dd>
            {retenciones && (
              <>
                <dt>Retención ISR</dt>
                <dd>−{dinero(retIsr)}</dd>
                <dt>Retención IVA</dt>
                <dd>−{dinero(retIva)}</dd>
              </>
            )}
            <dt className="fx-total">Total a recibir</dt>
            <dd className="fx-total">{dinero(total)}</dd>
          </dl>

          {revisando ? (
            <div className="fx-confirmar">
              <p>
                {modo === "prueba" ? "Vas a timbrar una factura de PRUEBA (sin valor fiscal) a" : "Vas a timbrar ante el SAT una factura real a"} <b>{customer.legal_name.trim()}</b> ({rfc}) por <b>{dinero(total)}</b>, como {tipo}, {retenciones ? "con" : "sin"} retenciones.{modo === "real" && " Usa un timbre de tu saldo."}
              </p>
              <button type="button" className="fx-principal" onClick={timbrar} disabled={cargando}>
                {cargando ? "Timbrando…" : "Sí, timbrar"}
              </button>
              <button type="button" className="fx-secundario" onClick={() => setRevisando(false)} disabled={cargando}>
                Volver
              </button>
            </div>
          ) : (
            <>
              {faltantes.length > 0 && <p className="fx-ayuda">Falta: {faltantes.join(", ")}.</p>}
              <button type="button" className="fx-principal" onClick={() => setRevisando(true)} disabled={faltantes.length > 0}>
                Revisar y timbrar
              </button>
            </>
          )}

          {resultado && (
            <div className={resultado.ok ? "fx-aviso ok" : "fx-aviso error"} role="alert">
              {resultado.ok ? (
                <>
                  <b>
                    Timbrada: folio {resultado.serie ?? ""}
                    {resultado.folio} por {dinero(Number(resultado.total))}
                  </b>
                  <small>UUID {resultado.uuid}</small>
                  {resultado.carpeta && <small>XML y PDF guardados en {resultado.carpeta}</small>}
                  {resultado.aviso && <small>{resultado.aviso}</small>}
                  <div className="fx-enlaces">
                    <a href={`/api/facturas/${resultado.id}/pdf`} target="_blank">PDF</a>
                    <a href={`/api/facturas/${resultado.id}/xml`}>XML</a>
                  </div>
                </>
              ) : (
                resultado.error
              )}
            </div>
          )}
        </section>

        <section className="fx-card">
          <div className="fx-titulo">
            <h2>Facturas hechas aquí</h2>
            <span className="fx-kicker">{facturas.length}</span>
          </div>
          {errorLista && <p className="fx-ayuda fx-alerta">No pude traer la lista de facturas: {errorLista}</p>}
          {!errorLista && facturas.length === 0 && <p className="fx-ayuda">Aún no hay facturas.</p>}
          <ul className="fx-lista">
            {facturas.map((f) => (
              <li key={f.id}>
                <div className="fx-fila">
                  <strong>{f.receiver?.nombre ?? "Sin cliente"}</strong>
                  <b>{dinero(Number(f.total))}</b>
                  <small>
                    Folio {f.serie ?? ""}
                    {f.folio} · {f.receiver?.rfc} · {(f.fecha ?? "").slice(0, 10)}
                  </small>
                  <small className={f.status === "stamped" ? "fx-vigente" : "fx-cancelada"}>
                    {f.status === "stamped" ? "Vigente" : f.status === "cancel_pending" ? "Cancelando" : f.status === "stamp_failed" ? "Rechazada" : f.status === "stamping" ? "Timbrando" : "Cancelada"}
                  </small>
                </div>
                <div className="fx-enlaces">
                  <a href={`/api/facturas/${f.id}/pdf`} target="_blank">PDF</a>
                  <a href={`/api/facturas/${f.id}/xml`}>XML</a>
                  {f.status === "stamped" && (
                    <button type="button" className="fx-peligro" onClick={() => cancelar(f)}>
                      Cancelar
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
