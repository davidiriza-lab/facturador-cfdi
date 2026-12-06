import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { cfdiExpress, CfdiExpressError, type Emisor, type Saldo } from "@/lib/cfdiexpress";
import { guardarSecreto, leerConfiguracion, leerSecreto, RUTAS } from "@/lib/privado";

type Lista<T> = { data: T[] };

/** Estado de la configuración, sin mostrar la llave. */
export async function GET() {
  try {
    const [config, secreto] = await Promise.all([leerConfiguracion(), leerSecreto()]);
    const estado = {
      configuracion: Boolean(config),
      csd_en_carpeta: existsSync(RUTAS.cer) && existsSync(RUTAS.key),
      conectado: Boolean(secreto),
      modo: secreto?.modo ?? null,
    };
    if (!secreto) return NextResponse.json({ ok: true, ...estado });
    const saldo = await cfdiExpress<Saldo>("/v1/balance");
    return NextResponse.json({ ok: true, ...estado, timbres_restantes: saldo.timbresRemaining });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}

/**
 * POST /api/configurar   { llave, password }
 * Conecta la cuenta de CFDI Express: registra al emisor (si no existe en ese modo),
 * sube el CSD (si no tiene uno vigente) y guarda la llave en privado/secreto.json.
 * La contraseña del CSD viaja solo a CFDI Express; aquí no se guarda.
 */
export async function POST(request: Request) {
  try {
    const { llave: llaveCruda, password } = (await request.json()) as { llave?: string; password?: string };
    const llave = (llaveCruda ?? "").trim();
    if (!/^sk_(test|live)_\S+$/.test(llave)) {
      return NextResponse.json({ ok: false, error: "La llave debe empezar con sk_test_ o sk_live_." }, { status: 400 });
    }
    const config = await leerConfiguracion();
    if (!config) {
      return NextResponse.json(
        { ok: false, error: "Falta privado/configuracion.json. Pídele a Claude que configure tu facturador." },
        { status: 400 }
      );
    }
    const modo = llave.startsWith("sk_live_") ? "real" : "prueba";

    // 1) La llave funciona
    const saldo = await cfdiExpress<Saldo>("/v1/balance", { llave });

    // 2) El emisor existe en este modo (cada modo tiene sus propios emisores)
    const emisores = await cfdiExpress<Lista<Emisor>>("/v1/merchants?limit=100", { llave });
    let emisor = emisores.data.find((e) => e.rfc === config.emisor.rfc);
    if (!emisor) {
      emisor = await cfdiExpress<Emisor>("/v1/merchants", {
        method: "POST",
        llave,
        idempotencyKey: `emisor-${config.emisor.rfc}-${modo}`,
        body: {
          rfc: config.emisor.rfc,
          legalName: config.emisor.nombre,
          regimenFiscal: config.emisor.regimen,
          zip: config.emisor.cp,
          defaultClaveProdServ: config.factura.clave_producto,
          defaultClaveUnidad: config.factura.clave_unidad,
        },
      });
    }

    // 3) El CSD está cargado y vigente
    const csdVigente = emisor.csd && new Date(emisor.csd.validTo) > new Date();
    let csd = emisor.csd;
    if (!csdVigente) {
      if (!password) {
        return NextResponse.json({ ok: false, error: "Escribe la contraseña de tu CSD." }, { status: 400 });
      }
      if (!existsSync(RUTAS.cer) || !existsSync(RUTAS.key)) {
        return NextResponse.json(
          { ok: false, error: "No encuentro tu CSD (.cer y .key) en la carpeta privado. Pídele a Claude que lo busque." },
          { status: 400 }
        );
      }
      csd = await cfdiExpress<NonNullable<Emisor["csd"]>>(`/v1/merchants/${encodeURIComponent(emisor.id)}/csd`, {
        method: "POST",
        llave,
        idempotencyKey: randomUUID(),
        body: {
          cer: (await readFile(RUTAS.cer)).toString("base64"),
          key: (await readFile(RUTAS.key)).toString("base64"),
          password,
        },
      });
    }

    // 4) Listo: la llave queda en la carpeta privada
    await guardarSecreto({ llave, emisor_id: emisor.id, modo });

    return NextResponse.json({
      ok: true,
      modo,
      timbres_restantes: saldo.timbresRemaining,
      csd_vigente_hasta: csd?.validTo?.slice(0, 10) ?? null,
    });
  } catch (err) {
    const status = err instanceof CfdiExpressError ? err.status : 500;
    const message =
      status === 401
        ? "CFDI Express no reconoce esa llave. Cópiala otra vez de dash.cfdi.express, completa."
        : err instanceof Error
          ? err.message
          : "Error desconocido";
    return NextResponse.json({ ok: false, error: message }, { status });
  }
}
