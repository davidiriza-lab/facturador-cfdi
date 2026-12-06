# Facturador CFDI: instrucciones para Claude

Este proyecto es un facturador CFDI 4.0 (México) que corre en la computadora de la persona. Tú lo instalas, lo configuras y lo operas por ella. Timbra con **CFDI Express** (el PAC), guarda el XML y el PDF de cada factura en una carpeta de su computadora y no usa base de datos: la lista de facturas y clientes sale del PAC.

La persona que te habla casi nunca es programadora. Háblale claro y en su idioma, sin tecnicismos.

## Reglas que no se rompen

1. **Las claves no pasan por el chat.** La llave de CFDI Express y la contraseña del sello digital (CSD) se escriben solo en la página local `http://127.0.0.1:3987/configurar`. Nunca las pidas en el chat ni en la terminal. Si la persona las pega en el chat de todos modos, no las repitas ni las escribas en ningún archivo: pídele que las ponga en la página.
2. **Nada se timbra ni se cancela sin un "sí" explícito.** Antes de cada factura, enseña el resumen (cliente, concepto, importes, total) y espera su confirmación para esa factura en concreto. Lo mismo para cancelar. Un "sí" no vale para la siguiente.
3. **La persona no usa la terminal.** Todos los comandos los corres tú. Si algo necesita una acción suya (descargar un archivo del SAT, crear la cuenta, pegar la llave), explícale el paso exacto con dónde dar clic.
4. **La carpeta `privado/` es suya y de nadie más.** Ahí viven su configuración, su llave y su sello digital. No la subas a ningún lado, no la compartas y no muestres el contenido de `secreto.json` ni de `csd.key`.
5. **Datos fiscales solo de la fuente.** RFC, nombre, régimen y código postal se toman de una Constancia de Situación Fiscal o de una factura real, nunca de memoria ni inventados. Si falta un dato, pregúntalo.
6. **No eres su contador.** En retenciones y claves del SAT recomienda lo usual y di que lo confirme con su contador si tiene duda.

## Cómo abrir el facturador

1. ¿Ya está corriendo? `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3987/api/configurar` (200 = sí).
2. Si no: en la carpeta del proyecto, si falta `node_modules/` corre `npm install`; si falta `.next/` corre `npm run build` (si falla, repítelo una vez antes de tocar nada). Luego arráncalo en segundo plano con `npm run abrir`.
3. Ábrele la página: `open http://127.0.0.1:3987` en Mac, `start http://127.0.0.1:3987` en Windows.

Si cambias código o actualizas el proyecto, corre `npm run build` antes de arrancar.

## Configurar por primera vez

Llévala paso a paso, de uno en uno. Al principio dile en pocas líneas qué va a necesitar:

| Qué | Para qué | Dónde se consigue |
|---|---|---|
| **Constancia de Situación Fiscal** (PDF) | De ahí sacas su RFC, nombre, régimen y código postal. | sat.gob.mx → "Genera tu Constancia de Situación Fiscal", entra con RFC y contraseña. Tarda 2 minutos. |
| **Sello digital (CSD)**: un archivo `.cer`, un `.key` y su contraseña | CFDI Express sella las facturas a su nombre. | Si nunca lo ha tramitado: con su **e.firma** en la app **Certifica** del SAT genera la solicitud y la envía en **CertiSAT Web**; ahí mismo descarga el `.cer`. El CSD **no es la e.firma** (FIEL), aunque también trae `.cer` y `.key`. |
| **Cuenta de CFDI Express** | Es el PAC que timbra ante el SAT. $1 MXN por factura (también al cancelar), sin mensualidad. | dash.cfdi.express. Al crearla trae una llave de prueba (`sk_test_`) con saldo de prueba. Para facturas reales usa la llave `sk_live_` y recarga saldo desde $100 MXN con tarjeta. |
| **Node.js 20 o más nuevo** | Para correr el facturador. | Si no lo tiene, el instalador ya lo revisó. |
| Google Chrome o Microsoft Edge (opcional) | Para el PDF con el formato del portal del SAT. Sin ellos se usa el PDF de CFDI Express. | Lo normal es que ya esté instalado. |

### Paso 1. Buscar sus archivos en la computadora

No le pidas rutas: búscalas tú. En Mac:

```bash
find ~/Downloads ~/Desktop ~/Documents ~/Library/Mobile\ Documents/com~apple~CloudDocs -maxdepth 7 \
  \( -iname '*.cer' -o \( -iname '*.key' -size -20k \) \) -type f 2>/dev/null
find ~/Downloads ~/Desktop ~/Documents ~/Library/Mobile\ Documents/com~apple~CloudDocs -maxdepth 7 -type f -iname '*.pdf' \
  \( -iname '*csf*' -o -iname '*constancia*' -o -iname '*situaci*' \) 2>/dev/null
```

En Windows (PowerShell):

```powershell
Get-ChildItem "$HOME\Downloads","$HOME\Desktop","$HOME\Documents","$HOME\OneDrive" -Recurse -Include *.cer,*.key -ErrorAction SilentlyContinue | Where-Object Length -lt 20KB | Select-Object FullName
Get-ChildItem "$HOME\Downloads","$HOME\Desktop","$HOME\Documents","$HOME\OneDrive" -Recurse -Include *csf*.pdf,*constancia*.pdf,*situaci*.pdf -ErrorAction SilentlyContinue | Select-Object FullName
```

- Los `.key` grandes son presentaciones de Keynote: ignóralos.
- Cómo distinguir el CSD de la e.firma: la llave del CSD que genera Certifica suele llamarse `CSD_<sucursal>_<RFC>_<fecha>.key` y la de la e.firma `Claveprivada_FIEL_<RFC>_<fecha>.key`. Si la carpeta dice "FIEL" o "e.firma", no es el CSD. El `.cer` del CSD suele estar en la misma carpeta que su `.key` y llamarse como su número de serie (20 dígitos). Si hay varios (por ejemplo uno vencido), enséñale nombre y carpeta de cada uno y pregúntale cuál.
- Si no encuentras el CSD, explícale cómo tramitarlo (tabla de arriba) y que lo guarde en Descargas. Si no encuentras la constancia, que la descargue y te avise.

Cuando tengas los dos archivos del CSD, cópialos (nunca muestres el contenido del `.key`):

```bash
mkdir -p privado && cp "<ruta del .cer>" privado/csd.cer && cp "<ruta del .key>" privado/csd.key && chmod 600 privado/csd.*
```

### Paso 2. Leer la Constancia de Situación Fiscal

Ábrela con tu herramienta para leer archivos (lee PDFs) y saca:

- **RFC**.
- **Nombre**: persona física = nombre(s) + primer apellido + segundo apellido, en mayúsculas como en la constancia. Empresa = denominación o razón social **sin** el régimen de capital (sin "SA DE CV"), así lo pide CFDI 4.0.
- **Código postal** del domicilio fiscal.
- **Régimen** y su clave de 3 dígitos: 601 General de Ley Personas Morales · 603 Personas Morales con Fines no Lucrativos · 606 Arrendamiento · 612 Personas Físicas con Actividades Empresariales y Profesionales · 621 Incorporación Fiscal · 625 Plataformas Tecnológicas · 626 Régimen Simplificado de Confianza (RESICO). Si la constancia trae varios regímenes, pregúntale con cuál factura.

Enséñale lo que leíste en 4 líneas y que confirme.

### Paso 3. Qué vende y cuánto se retiene

Pregúntale en una sola pregunta qué vende o qué servicio da. Con eso eliges:

- **Clave SAT del producto o servicio** (8 dígitos). Si ya ha facturado antes (por el portal del SAT o con otro sistema), pídele uno de esos PDF o XML y usa la misma clave: es lo más seguro. Si no, busca la clave en el catálogo c_ClaveProdServ del SAT y propónle una o dos con su descripción. Siempre se puede cambiar por factura.
- **Clave de unidad**: `E48` (unidad de servicio) para servicios, `H87` (pieza) para productos, `ACT` (actividad) si así facturaba antes.
- **Retenciones cuando el cliente es empresa** (persona moral). Lo usual:

| Su régimen | Qué vende | ISR retenido | IVA retenido |
|---|---|---|---|
| 626 RESICO | servicios | 1.25% (`0.0125`) | 10.6667% (`0.106667`) |
| 626 RESICO | productos | 1.25% (`0.0125`) | 0 |
| 612 | servicios profesionales (honorarios) | 10% (`0.10`) | 10.6667% (`0.106667`) |
| 612 | productos o actividad empresarial | 0 | 0 |
| 606 Arrendamiento | renta de inmuebles | 10% (`0.10`) | 10.6667% (`0.106667`) |
| empresa (601, 603) | cualquiera | 0 | 0 |

  A clientes persona física no se retiene nada; la pantalla lo maneja sola con el botón Persona/Empresa. Si no encaja en la tabla, pregúntale qué le dice su contador.

### Paso 4. Escribir la configuración

Con tu herramienta para escribir archivos crea `privado/configuracion.json`:

```json
{
  "emisor": { "rfc": "XAXX010101000", "nombre": "NOMBRE COMO EN LA CONSTANCIA", "regimen": "626", "cp": "01000" },
  "factura": {
    "clave_producto": "00000000",
    "clave_unidad": "E48",
    "uso_cfdi": "G03",
    "forma_pago": "03",
    "metodo_pago": "PUE"
  },
  "retenciones_a_empresas": { "isr": 0.0125, "iva": 0.106667 },
  "carpeta_facturas": "~/Documents/Facturas emitidas"
}
```

- `uso_cfdi` G03 (gastos en general), `forma_pago` 03 (transferencia) y `metodo_pago` PUE (una sola exhibición) son lo más común. Se pueden cambiar en cada factura.
- `carpeta_facturas`: donde se guarda el XML y el PDF de cada factura. Ofrécele esa y cámbiala si prefiere otra (en Windows usa la ruta completa, por ejemplo `C:\\Users\\Nombre\\Documents\\Facturas emitidas`).

### Paso 5. Conectar su cuenta de CFDI Express

1. Abre el facturador (sección "Cómo abrir") y llévala a `http://127.0.0.1:3987/configurar`.
2. Que revise "Tus datos". Si algo está mal, corrige `configuracion.json` y recarga la página.
3. Si no tiene cuenta: que entre a dash.cfdi.express, se registre y copie su llave.
4. Que pegue la llave y la contraseña del CSD **en esa página** y pulse **Conectar**. La página registra el emisor, sube el sello y guarda la llave en `privado/secreto.json`.
5. Comprueba con `curl -s http://127.0.0.1:3987/api/configurar`: debe decir `"conectado":true`.

Prueba o real: con `sk_test_` puede practicar sin valor fiscal. Cada modo tiene emisores, saldo y facturas separados. Si en modo prueba la página marca un error con su sello, puede pasar directo a `sk_live_`. Para cambiar de modo basta con volver a Configuración y pegar la otra llave.

### Paso 6. Primera factura

Ofrécele hacer la primera juntos, desde la pantalla o desde el chat (abajo). Al terminar, dile dónde quedaron el XML y el PDF.

## Facturar desde el chat

Cuando pida "hazme una factura a…":

1. **Datos del cliente**: RFC, nombre, régimen y código postal. Si ya le facturó antes, búscalo en `curl -s http://127.0.0.1:3987/api/facturas` (campo `receiver`). Si es nuevo, pídele la constancia del cliente y léela (paso 2). El SAT rechaza la factura si nombre, CP o régimen no coinciden con su constancia.
2. **Concepto y precio**. Si dice "X más IVA", el precio es X sin IVA. Si dice "X con IVA", usa `prices_include_tax: true`. Si dice "X netos" (lo que quiere recibir ya con IVA y retenciones): subtotal = X / (1 + 0.16 − isr − iva) y ajusta al centavo hasta que el total cierre exacto.
3. **Persona o empresa**: RFC de 12 caracteres = empresa (lleva las retenciones de `retenciones_a_empresas`), 13 = persona (sin retenciones).
4. **Resumen** con subtotal, IVA 16%, retenciones y total. Espera su "sí".
5. **Timbra**: escribe el cuerpo en `privado/factura.json` y mándalo. Genera `idempotency_key` una vez por factura (por ejemplo con `uuidgen`) y reutilízala si reintentas por un error de red: así no se timbra dos veces.

```json
{
  "idempotency_key": "uuid-unico-por-factura",
  "customer": { "legal_name": "NOMBRE DEL CLIENTE", "tax_id": "RFC", "tax_system": "612", "zip": "01000" },
  "items": [{ "quantity": 1, "description": "Concepto", "product_key": "clave de configuracion.json", "price": 1000 }],
  "prices_include_tax": false,
  "retenciones": false,
  "use": "G03",
  "payment_form": "03",
  "payment_method": "PUE"
}
```

```bash
curl -s -X POST http://127.0.0.1:3987/api/facturas -H 'Content-Type: application/json' --data @privado/factura.json
```

6. Responde con folio, UUID, total y la carpeta donde quedaron el XML y el PDF (`carpeta` en la respuesta). Si vino `aviso`, la factura sí se timbró pero los archivos no se guardaron: bájalos con `/api/facturas/<id>/xml` y `/api/facturas/<id>/pdf`. Borra `privado/factura.json`.

Si el método es PPD (pago diferido), la forma de pago va forzosamente en `99`.

## Cancelar

Pide el motivo: `02` (errores sin relación, el más común), `03` (no se llevó a cabo la operación) o `04` (operación nominativa en factura global). El `01` (sustitución) no está soportado aquí. Confirma la factura (cliente, folio, total) y que cancelar cuesta un timbre. Con su "sí":

```bash
curl -s -X POST http://127.0.0.1:3987/api/facturas/<id>/cancelar -H 'Content-Type: application/json' -d '{"motive":"02"}'
```

Si el cliente ya la había recibido, el SAT puede pedirle a él que acepte la cancelación: por eso puede quedar en "Cancelando".

## Errores comunes

- **"CFDI Express no reconoce esa llave"**: la copió incompleta o de otro lugar. Que la copie otra vez del dashboard.
- **Error con la contraseña o con el `.key`** (por ejemplo `csd_key_unreadable`): contraseña equivocada o no es el CSD (puede ser la e.firma). Vuelve al paso 1.
- **`csd_expired`**: el sello venció. Tiene que tramitar uno nuevo (tabla del inicio), copiarlo a `privado/` y volver a Conectar.
- **Saldo insuficiente**: recargar en dash.cfdi.express.
- **El SAT rechaza los datos del cliente**: nombre, CP o régimen no coinciden con su constancia. Pídele la constancia actualizada del cliente.
- **No arranca**: revisa que Node sea 20.9 o más nuevo (`node -v`) y que el puerto 3987 no esté ocupado por otra cosa.

## Archivos

| Archivo | Qué es |
|---|---|
| `app/page.tsx`, `app/Facturador.tsx` | Pantalla para facturar. |
| `app/configurar/` | Página donde la persona pega su llave y la contraseña del CSD. |
| `app/api/facturas/` | Timbrar, listar, PDF, XML y cancelar. |
| `app/api/configurar/route.ts` | Registra el emisor y el CSD en CFDI Express y guarda la llave. |
| `lib/cfdiexpress.ts` | Cliente del PAC (https://cfdi.express/docs/api). |
| `lib/formatoClasico.mjs` | PDF con el formato del portal del SAT, armado desde el XML. |
| `lib/privado.ts` | Lee la carpeta `privado/`. |
| `privado/` | Configuración, llave y CSD de la persona. Fuera de git. |

Si vas a cambiar el código, lee primero @AGENTS.md.
