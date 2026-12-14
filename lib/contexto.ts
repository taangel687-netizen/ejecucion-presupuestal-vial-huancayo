import { ANIOS, buscarMunicipalidades, municipalidadPorNombre, normalizar } from "./catalogo";
import type { Consulta, Indicador } from "./tipos";

export interface TurnoHistorial { pregunta: string; consulta?: Consulta | null }

const OPS = ["Q01", "Q02", "Q03", "Q04", "Q05", "Q06", "Q07", "Q08"];
const INDS = ["pia", "pim", "devengado", "porcentaje", "saldo", "variacion"];

/** La consulta anterior viene del cliente: se sanea contra el catálogo. */
export function sanitizarConsulta(x: unknown): Consulta | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (!OPS.includes(String(o.operacion)) || o.operacion === "Q08") return null;
  const anios = Array.isArray(o.anios)
    ? o.anios.map(Number).filter((a) => (ANIOS as readonly number[]).includes(a)) : [];
  const mun = (v: unknown) => v == null ? null
    : municipalidadPorNombre(String(v))?.distrito ?? null;
  const municipalidad = mun(o.municipalidad);
  if (o.municipalidad != null && !municipalidad) return null;
  const cui = o.cui == null ? null : String(o.cui);
  if (cui !== null && !/^\d{7}$/.test(cui)) return null;
  return { operacion: o.operacion as Consulta["operacion"], anios,
    municipalidad, municipalidad2: mun(o.municipalidad2),
    municipalidades: Array.isArray(o.municipalidades)
      ? o.municipalidades.map(mun).filter(Boolean) as string[] : null,
    tipoVia: ["urbana", "vecinal", "ambas"].includes(String(o.tipoVia))
      ? o.tipoVia as Consulta["tipoVia"] : null,
    indicador: INDS.includes(String(o.indicador))
      ? o.indicador as Indicador : null,
    orden: o.orden === "asc" || o.orden === "desc" ? o.orden : null,
    limite: o.limite == null ? null
      : Math.min(27, Math.max(1, Number(o.limite) || 5)),
    cui, confianza: 0.95, aclaracion: null };
}

const INDICADOR_SEGUIMIENTO: [RegExp, Indicador, string][] = [
  [/\bsaldo\b/, "saldo", "el saldo por devengar"],
  [/\bdeveng/, "devengado", "el devengado"],
  [/\bpim\b/, "pim", "el PIM"],
  [/\bpia\b/, "pia", "el PIA"],
  [/\b(porcentaje|ejecucion)\b/, "porcentaje", "el porcentaje de ejecución"],
];

/**
 * Resuelve seguimientos cortos contra la consulta anterior:
 * «¿y en 2025?», «¿y solo vecinales?», «compáralo con Sicaya»,
 * «¿y el saldo?», «¿y en El Tambo?». null = no es seguimiento.
 */
export function resolverSeguimiento(pregunta: string,
    anterior: Consulta | null): { consulta: Consulta; paso: string } | null {
  if (!anterior) return null;
  const t = normalizar(pregunta).replace(/[¿?¡!.,]/g, " ").replace(/\s+/g, " ").trim();
  const palabras = t.split(" ").filter(Boolean);
  const esCorta = palabras.length <= 7;
  const empiezaConY = /^(y|e)\b/.test(t);
  if (!esCorta && !/\b(compara|comparalo|comparala|frente a|versus|vs)\b/.test(t))
    return null;

  const c: Consulta = { ...anterior, confianza: 0.95, aclaracion: null };
  const munis = buscarMunicipalidades(t);
  const anio = t.match(/\b(2023|2024|2025)\b/);

  // Comparar con otra municipalidad
  if (munis.length && /\b(compara|comparalo|comparala|frente a|versus|vs|contra)\b/.test(t)) {
    const otra = munis.find((m) => m.distrito !== anterior.municipalidad) ?? munis[0];
    if (!anterior.municipalidad || otra.distrito === anterior.municipalidad) return null;
    c.operacion = "Q03"; c.municipalidad2 = otra.distrito; c.municipalidades = null;
    if (anio) c.anios = [Number(anio[1])];
    return { consulta: c, paso:
      `Tomé su consulta anterior (${anterior.municipalidad}, ${c.anios.join(", ") || "2023–2025"}) y la comparé con ${otra.distrito}.` };
  }
  if (!empiezaConY && !esCorta) return null;

  // Cambio de año: «¿y en 2025?»
  if (anio && palabras.length <= 5) {
    c.anios = [Number(anio[1])];
    if (c.operacion === "Q02") c.operacion = "Q01";
    return { consulta: c, paso:
      `Repetí su consulta anterior cambiando el año a ${anio[1]}.` };
  }
  // Cambio de tipo de vía: «¿y solo vecinales?»
  if (/\b(vecinal|vecinales|caminos)\b/.test(t) || /\b(urbana|urbanas)\b/.test(t)) {
    c.tipoVia = /\b(vecinal|vecinales|caminos)\b/.test(t) ? "vecinal" : "urbana";
    return { consulta: c, paso:
      `Mantuve su consulta anterior y la limité a vías ${c.tipoVia === "vecinal" ? "vecinales" : "urbanas"}.` };
  }
  // Cambio de indicador: «¿y el saldo?»
  for (const [re, ind, nombre] of INDICADOR_SEGUIMIENTO)
    if (re.test(t) && palabras.length <= 6) {
      c.indicador = ind;
      if (c.operacion === "Q06" || c.operacion === "Q07") c.operacion = "Q01";
      return { consulta: c, paso:
        `Mantuve el ámbito de su consulta anterior y cambié la cifra a ${nombre}.` };
    }
  // Cambio de municipalidad: «¿y en El Tambo?» / «¿y Sicaya?»
  if (munis.length === 1 && palabras.length <= 6) {
    c.municipalidad = munis[0].distrito; c.municipalidad2 = null;
    c.municipalidades = null;
    if (c.operacion === "Q03" || c.operacion === "Q04") c.operacion = "Q01";
    return { consulta: c, paso:
      `Repetí su consulta anterior para ${munis[0].distrito}.` };
  }
  // Total distrital: «¿y todas?»
  if (/\b(todas|todos|total|conjunto|27)\b/.test(t) && palabras.length <= 6) {
    c.municipalidad = null; c.municipalidad2 = null; c.municipalidades = null;
    if (c.operacion === "Q03" || c.operacion === "Q04") c.operacion = "Q01";
    return { consulta: c, paso:
      "Repetí su consulta anterior para el total de las 27 municipalidades distritales." };
  }
  return null;
}
