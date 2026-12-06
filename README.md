# Haz tus facturas desde Claude

Dile a Claude "hazme una factura a este RFC por 12,000 más IVA" y la timbra ante el SAT, con el XML y el PDF guardados en tu computadora.

Es un facturador CFDI 4.0 para México que corre en tu computadora. Claude lo instala, busca tus archivos del SAT y te guía en cada paso. No necesitas saber programar ni usar la terminal. Timbra con [CFDI Express](https://cfdi.express): $1 MXN por factura, sin mensualidad.

## Instalar: pega esto en Claude Code

```
Lee https://raw.githubusercontent.com/davidiriza-lab/facturador-cfdi/main/INSTALAR.md
y sigue sus instrucciones al pie de la letra.
```

Funciona en Claude Code: la app de escritorio de Claude en su pestaña Code, la terminal o la extensión de VS Code. En Mac está probado; en Windows debería funcionar igual.

Claude lo descarga en una carpeta `Facturador`, busca tu constancia y tu sello digital, llena tus datos y te abre una página para conectar tu cuenta. Tarda unos 15 minutos si ya tienes todo a la mano.

## Qué necesitas

| Qué | Dónde se consigue |
|---|---|
| **Constancia de Situación Fiscal** (PDF) | [sat.gob.mx](https://www.sat.gob.mx) → "Genera tu Constancia de Situación Fiscal", con tu RFC y contraseña. |
| **Sello digital (CSD)**: archivos `.cer` y `.key` y su contraseña | Se tramita con tu e.firma en la app **Certifica** del SAT y se envía en **CertiSAT Web**. No es lo mismo que la e.firma. Si no lo tienes, Claude te explica cómo sacarlo. |
| **Cuenta de CFDI Express** | [dash.cfdi.express](https://dash.cfdi.express). Trae una llave de prueba gratis. Para facturas reales recargas saldo desde $100 MXN con tarjeta. |
| **Node.js** | Claude revisa si lo tienes y te dice cómo instalarlo si falta. |

### Qué compartes y con quién

- **Con Claude:** nada secreto. Él encuentra tus archivos en Descargas, Escritorio o Documentos y lee tu constancia para sacar RFC, nombre, régimen y código postal.
- **En la página local de configuración** (`http://127.0.0.1:3987/configurar`, solo existe en tu computadora): tu **llave de CFDI Express** y la **contraseña de tu sello digital**. La llave se guarda en tu computadora. La contraseña viaja solo a CFDI Express, que la necesita para sellar tus facturas a tu nombre.
- **Con CFDI Express:** tu sello digital (`.cer` y `.key`) y su contraseña, igual que con cualquier PAC o sistema de facturación.

## Cómo se usa

En la pantalla del facturador (http://127.0.0.1:3987) o pidiéndoselo a Claude en cualquier chat:

- "Hazme una factura a este RFC por 12,000 más IVA, concepto asesoría de marketing" (y le pasas la constancia del cliente)
- "Factura otra vez a la misma empresa del mes pasado, 8,500 netos"
- "Cancela la factura 14, no se llevó a cabo la operación"
- "¿Cuántos timbres me quedan?"
- "Abre mi facturador"

Antes de timbrar o cancelar, Claude te enseña el resumen y espera tu "sí". Cada factura queda en `Documentos/Facturas emitidas/<fecha> <cliente>/` con su XML y un PDF con el formato del portal del SAT.

## Qué hace

- Factura a personas y a empresas. Con empresas aplica las retenciones de tu régimen (por ejemplo, ISR 1.25% e IVA 10.6667% en RESICO).
- Guarda a tus clientes: después de la primera factura los eliges de una lista.
- Calcula "más IVA", "con IVA incluido" o "netos" (lo que quieres recibir ya con retenciones).
- Cancela con motivo ante el SAT.
- Tiene modo de prueba sin valor fiscal (llave `sk_test_`) y modo real (llave `sk_live_`).

No usa base de datos ni servidores: corre en tu computadora y tus facturas viven en CFDI Express y en tu carpeta.

## Si algo falla

- **"CFDI Express no reconoce esa llave"**: cópiala otra vez completa desde dash.cfdi.express.
- **Error con la contraseña o el archivo `.key`**: puede que sea la e.firma y no el sello digital. Dile a Claude "busca otra vez mi sello digital".
- **El SAT rechaza los datos del cliente**: el nombre, el código postal o el régimen no coinciden con su constancia. Pídele al cliente su constancia actualizada.
- **Reiniciaste la computadora y no abre**: dile a Claude "abre mi facturador".
- **Actualizar**: pega otra vez el texto de instalación. Tu carpeta `privado/` no se toca.

## Qué trae

| Archivo | Qué es |
|---|---|
| `INSTALAR.md` | Lo que sigue Claude para instalarlo. |
| `CLAUDE.md` | Lo que sigue Claude para configurarlo, facturar y cancelar. |
| `skill/facturador/SKILL.md` | Atajo para pedir facturas desde cualquier chat. |
| `app/`, `lib/` | El facturador (Next.js). |
| `privado/` | Se crea en tu computadora con tus datos, tu llave y tu sello. Nunca se sube. |

## Aviso

Esto es una herramienta, no asesoría fiscal. Las claves del SAT, el régimen y las retenciones que propone Claude son las usuales; si tienes duda, confírmalas con tu contador.

## Licencia

MIT. Hecho por [David Iriza](https://www.davidiriza.com/lab).
