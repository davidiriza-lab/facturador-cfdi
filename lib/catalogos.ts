/**
 * Catálogos del SAT (versión reducida con los valores más usados).
 * En producción se cargan completos; aquí van los que cubren el 90% de los casos.
 */

export const REGIMENES = [
  { code: "601", label: "601 · General de Ley Personas Morales" },
  { code: "603", label: "603 · Personas Morales con Fines no Lucrativos" },
  { code: "605", label: "605 · Sueldos y Salarios" },
  { code: "606", label: "606 · Arrendamiento" },
  { code: "612", label: "612 · Personas Físicas con Actividades Empresariales" },
  { code: "616", label: "616 · Sin obligaciones fiscales" },
  { code: "621", label: "621 · Incorporación Fiscal" },
  { code: "626", label: "626 · Régimen Simplificado de Confianza (RESICO)" },
] as const;

export const USOS_CFDI = [
  { code: "G01", label: "G01 · Adquisición de mercancías" },
  { code: "G03", label: "G03 · Gastos en general" },
  { code: "I01", label: "I01 · Construcciones" },
  { code: "D01", label: "D01 · Honorarios médicos y dentales" },
  { code: "CP01", label: "CP01 · Pagos" },
  { code: "S01", label: "S01 · Sin efectos fiscales" },
  { code: "P01", label: "P01 · Por definir" },
] as const;

export const FORMAS_PAGO = [
  { code: "01", label: "01 · Efectivo" },
  { code: "02", label: "02 · Cheque nominativo" },
  { code: "03", label: "03 · Transferencia electrónica" },
  { code: "04", label: "04 · Tarjeta de crédito" },
  { code: "28", label: "28 · Tarjeta de débito" },
  { code: "99", label: "99 · Por definir" },
] as const;

export const METODOS_PAGO = [
  { code: "PUE", label: "PUE · Pago en una sola exhibición" },
  { code: "PPD", label: "PPD · Pago en parcialidades o diferido" },
] as const;

/** Motivos de cancelación (obligatorios ante el SAT desde 2022). */
export const MOTIVOS_CANCELACION = [
  { code: "01", label: "01 · Comprobante con errores con relación" },
  { code: "02", label: "02 · Comprobante con errores sin relación" },
  { code: "03", label: "03 · No se llevó a cabo la operación" },
  { code: "04", label: "04 · Operación nominativa en factura global" },
] as const;
