"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

type Respuesta =
  | { ok: true; modo: "prueba" | "real"; timbres_restantes: number; csd_vigente_hasta: string | null }
  | { ok: false; error: string };

export default function Conectar({ listo }: { listo: boolean }) {
  const [llave, setLlave] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<Respuesta | null>(null);

  async function conectar(e: FormEvent) {
    e.preventDefault();
    setCargando(true);
    setResultado(null);
    try {
      const res = await fetch("/api/configurar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ llave, password }),
      });
      const data = (await res.json()) as Respuesta;
      setResultado(data);
      if (data.ok) {
        setLlave("");
        setPassword("");
      }
    } catch {
      setResultado({ ok: false, error: "No se pudo conectar con el facturador. ¿Sigue abierto?" });
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={conectar} className="fx-wrap">
      <label className="fx-campo">
        Llave de CFDI Express
        <input
          type="password"
          autoComplete="off"
          placeholder="sk_test_… o sk_live_…"
          value={llave}
          onChange={(e) => setLlave(e.target.value)}
        />
      </label>
      <label className="fx-campo">
        Contraseña de tu sello digital (CSD)
        <input type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <button type="submit" className="fx-principal" disabled={cargando || !listo || !llave.trim()}>
        {cargando ? "Conectando…" : "Conectar"}
      </button>
      {resultado && (
        <div className={resultado.ok ? "fx-aviso ok" : "fx-aviso error"} role="alert">
          {resultado.ok ? (
            <>
              <b>Listo, conectado en modo {resultado.modo}.</b>
              <small>
                Te quedan {resultado.timbres_restantes} timbres
                {resultado.csd_vigente_hasta ? ` · tu sello vence el ${resultado.csd_vigente_hasta}` : ""}.
              </small>
              <div className="fx-enlaces">
                <Link href="/">Ir a facturar</Link>
              </div>
            </>
          ) : (
            resultado.error
          )}
        </div>
      )}
    </form>
  );
}
