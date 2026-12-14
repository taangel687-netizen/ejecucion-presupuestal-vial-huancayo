import { ANIOS, municipalidadPorNombre } from "./catalogo";

/** Validación de los filtros del explorador de portada contra el catálogo.
 *  Un filtro inválido (año fuera de 2023–2025, municipalidad que no está
 *  entre las 27 distritales, tipo de vía desconocido, CUI que no tiene 7
 *  dígitos) produce un aviso claro y NO se muestran cifras ni ranking:
 *  nunca un NaN ni un ranking en cero disfrazado de resultado. */
export interface FiltrosPortada {
  anio?: number;
  municipalidad: string | null;
  tipo: string | null;
  cui: string | null;
  errores: string[];
}

export function validarFiltrosPortada(
    q: Record<string, string | undefined>): FiltrosPortada {
  const errores: string[] = [];
  let anio: number | undefined;
  if (q.anio) {
    if (/^\d{4}$/.test(q.anio) && (ANIOS as readonly number[]).includes(Number(q.anio)))
      anio = Number(q.anio);
    else errores.push(`El año «${q.anio}» no es válido: la base cubre 2023, 2024 y 2025.`);
  }
  let municipalidad: string | null = null;
  if (q.municipalidad) {
    municipalidad = municipalidadPorNombre(q.municipalidad)?.distrito ?? null;
    if (!municipalidad)
      errores.push(`La municipalidad «${q.municipalidad}» no está entre las 27 ` +
        "municipalidades distritales de Huancayo de esta base (la Provincial no entra).");
  }
  let tipo: string | null = null;
  if (q.tipo) {
    if (q.tipo === "urbana" || q.tipo === "vecinal") tipo = q.tipo;
    else errores.push(`El tipo de vía «${q.tipo}» no es válido: use «urbana» o «vecinal».`);
  }
  let cui: string | null = null;
  if (q.cui) {
    if (/^\d{7}$/.test(q.cui)) cui = q.cui;
    else errores.push(`El CUI «${q.cui}» no es válido: debe tener exactamente 7 dígitos.`);
  }
  return { anio, municipalidad, tipo, cui, errores };
}
