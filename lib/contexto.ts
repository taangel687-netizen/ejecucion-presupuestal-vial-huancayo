import { fueraDeTema } from "./alcance";
import { ANIOS, buscarMunicipalidades, municipalidadPorNombre, normalizar } from "./catalogo";
import { EJEMPLOS } from "./conversacion";
import { parsear } from "./parser-reglas";
import type { Consulta, Indicador, Respuesta } from "./tipos";

export interface TurnoHistorial {
  pregunta: string;
  consulta?: Consulta | null;
  /** Plan completo de subconsultas de una respuesta compuesta. */
  plan?: Consulta[] | null;
}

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

/** Plan anterior saneado: 2 a 6 subconsultas válidas o null. */
export function sanitizarPlan(x: unknown): Consulta[] | null {
  if (!Array.isArray(x) || x.length < 2 || x.length > 6) return null;
  const plan = x.map(sanitizarConsulta);
  return plan.every(Boolean) ? plan as Consulta[] : null;
}

/**
 * Guardarraíl de alcance que corre ANTES del seguimiento conversacional:
 * año fuera de 2023–2025, avance físico, motivos/causas, Municipalidad
 * Provincial y temas ajenos se rechazan aunque exista contexto anterior.
 * «¿y solo vecinales en 2022?» rechaza 2022, no hereda la consulta previa.
 * null = la pregunta puede seguir (seguimiento, analítica, reglas, IA).
 */
export function guardarrailAlcance(pregunta: string): Respuesta | null {
  const ajeno = fueraDeTema(pregunta, { estricto: true });
  if (ajeno) return ajeno;
  const t = normalizar(pregunta);
  const rechazo = (texto: string): Respuesta => ({
    texto, operacion: "Q08", via: "aclaracion",
    filtros: "", periodo: "", unidad: "", fuente: "",
    tabla: null, enlaceTablero: null, ejemplos: EJEMPLOS, consulta: null,
  });
  if (/\bprovincial\b/.test(t)) return rechazo(
    "La Municipalidad Provincial de Huancayo no está en esta base: solo " +
    "tengo las 27 municipalidades distritales de la provincia (2023–2025). " +
    "¿Quiere el total de los distritos o una municipalidad en particular?");
  // El parser por reglas ya declara fuera de alcance (confianza >= 0,9):
  // año fuera de 2023–2025, avance físico, motivos, otros temas.
  const reglas = parsear(pregunta);
  if (reglas.operacion === "Q08" && reglas.confianza >= 0.9 && reglas.aclaracion)
    return rechazo(reglas.aclaracion);
  return null;
}

const INDICADOR_SEGUIMIENTO: [RegExp, Indicador, string][] = [
  [/\bsaldo\b/, "saldo", "el saldo por devengar"],
  [/\bdeveng/, "devengado", "el devengado"],
  [/\bpim\b/, "pim", "el PIM"],
  [/\bpia\b/, "pia", "el PIA"],
  [/\b(porcentaje|ejecucion)\b/, "porcentaje", "el porcentaje de ejecución"],
];

export interface ResultadoSeguimiento {
  consulta: Consulta;
  /** Todas las subconsultas a ejecutar (1 si no era respuesta compuesta). */
  consultas: Consulta[];
  paso: string;
  /** Si el seguimiento perdería parte de la comparación anterior, se
   *  declara la limitación en vez de responder otra cosa en silencio. */
  limitacion?: string;
}

const claveConsulta = (c: Consulta) => JSON.stringify([
  c.operacion, c.anios, c.municipalidad, c.municipalidad2,
  c.municipalidades, c.tipoVia, c.indicador, c.cui]);
const sinDuplicadas = (cs: Consulta[]) =>
  [...new Map(cs.map((c) => [claveConsulta(c), c])).values()];
const municipalidadesDePlan = (plan: Consulta[]) => [...new Set(plan.flatMap((c) =>
  [c.municipalidad, c.municipalidad2, ...(c.municipalidades ?? [])]
    .filter(Boolean) as string[]))];
const aniosDePlan = (plan: Consulta[]) =>
  [...new Set(plan.flatMap((c) => c.anios))].sort((a, b) => a - b);

/**
 * Resuelve seguimientos cortos contra la consulta o el PLAN anterior:
 * «¿y en 2025?», «¿y solo vecinales?», «compáralo con Sicaya»,
 * «¿y el saldo?», «¿y en El Tambo?». Tras una comparación compuesta
 * (2 municipalidades × 2 años) el cambio se aplica a TODAS las
 * subconsultas, conservando municipalidades y años; si el cambio
 * perdería la comparación, devuelve una limitación honesta.
 * null = no es seguimiento (o está fuera de alcance: ver guardarraíl).
 */
export function resolverSeguimiento(pregunta: string,
    anterior: Consulta | null,
    planAnterior?: Consulta[] | null): ResultadoSeguimiento | null {
  const base = planAnterior?.length ? planAnterior
    : anterior ? [anterior] : null;
  if (!base) return null;
  if (guardarrailAlcance(pregunta)) return null;
  const t = normalizar(pregunta).replace(/[¿?¡!.,]/g, " ").replace(/\s+/g, " ").trim();
  const palabras = t.split(" ").filter(Boolean);
  const esCorta = palabras.length <= 7;
  const empiezaConY = /^(y|e)\b/.test(t);
  if (!esCorta && !/\b(compara|comparalo|comparala|frente a|versus|vs)\b/.test(t))
    return null;

  const munis = buscarMunicipalidades(t);
  const anio = t.match(/\b(2023|2024|2025)\b/);
  const munisBase = municipalidadesDePlan(base);
  const aniosBase = aniosDePlan(base);
  const aplicar = (fn: (c: Consulta) => Consulta, paso: string):
      ResultadoSeguimiento => {
    const consultas = sinDuplicadas(base.map((c) =>
      fn({ ...c, confianza: 0.95, aclaracion: null })));
    return { consulta: consultas[0], consultas, paso };
  };
  const contextoPlan = base.length > 1
    ? ` Conservé la comparación anterior (${munisBase.join(" y ") || "ámbito anterior"}` +
      `${aniosBase.length ? `, ${aniosBase.join(" y ")}` : ""}).`
    : "";

  // Comparar con otra municipalidad
  if (munis.length && /\b(compara|comparalo|comparala|frente a|versus|vs|contra)\b/.test(t)) {
    const otra = munis.find((m) => !munisBase.includes(m.distrito));
    if (!otra) return { consulta: base[0], consultas: base, paso: "",
      limitacion: `${munis[0].distrito} ya está en su comparación anterior` +
        `${munisBase.length ? ` (${munisBase.join(" y ")})` : ""}. ` +
        "Si quiere compararla con otra municipalidad, nómbrela: " +
        "«compáralo con Sicaya», por ejemplo." };
    if (base.length === 1 && base[0].municipalidad &&
        !base[0].municipalidad2 && !base[0].municipalidades?.length) {
      const c: Consulta = { ...base[0], operacion: "Q03",
        municipalidad2: otra.distrito, municipalidades: null,
        confianza: 0.95, aclaracion: null,
        anios: anio ? [Number(anio[1])] : base[0].anios };
      return { consulta: c, consultas: [c], paso:
        `Tomé su consulta anterior (${base[0].municipalidad}, ${c.anios.join(", ") || "2023–2025"}) y la comparé con ${otra.distrito}.` };
    }
    // Plan compuesto: se agregan subconsultas de la nueva municipalidad
    // para los mismos años, sin perder las anteriores.
    const plantilla = base[0];
    const nuevas = (aniosBase.length ? aniosBase : [2025]).map((a) => ({
      ...plantilla, operacion: "Q01" as const, anios: [a],
      municipalidad: otra.distrito, municipalidad2: null,
      municipalidades: null, confianza: 0.95, aclaracion: null }));
    const consultas = sinDuplicadas([...base, ...nuevas]);
    return { consulta: consultas[0], consultas, paso:
      `Agregué ${otra.distrito} a su comparación anterior, con los mismos ` +
      `años (${aniosBase.join(" y ") || "2025"}), sin perder las demás.` };
  }
  if (!empiezaConY && !esCorta) return null;

  // Cambio de año: «¿y en 2025?» (conserva municipalidades del plan)
  if (anio && palabras.length <= 5) {
    return aplicar((c) => ({ ...c, anios: [Number(anio[1])],
      operacion: c.operacion === "Q02" ? "Q01" : c.operacion }),
      `Repetí su consulta anterior cambiando el año a ${anio[1]}.` +
      (base.length > 1
        ? ` Conservé las municipalidades comparadas (${munisBase.join(" y ")}).`
        : ""));
  }
  // Cambio de tipo de vía: «¿y solo vecinales?» / «¿y ambas?»
  if (/\b(vecinal|vecinales|caminos)\b/.test(t) || /\b(urbana|urbanas)\b/.test(t)) {
    const tipoVia = /\b(vecinal|vecinales|caminos)\b/.test(t) &&
        /\b(urbana|urbanas)\b/.test(t) ? "ambas" as const
      : /\b(vecinal|vecinales|caminos)\b/.test(t) ? "vecinal" as const
      : "urbana" as const;
    return aplicar((c) => ({ ...c, tipoVia,
      // Una comparación urbana-vs-vecinal limitada a un tipo ya no compara
      // tipos: pasa a indicador agregado de ese tipo.
      operacion: c.operacion === "Q03" && !c.municipalidad &&
        !c.municipalidad2 && !c.municipalidades?.length && tipoVia !== "ambas"
        ? "Q01" : c.operacion }),
      `Mantuve su consulta anterior y la limité a vías ` +
      `${tipoVia === "vecinal" ? "vecinales" : tipoVia === "urbana" ? "urbanas" : "urbanas y vecinales"}.` +
      contextoPlan);
  }
  // Cambio de indicador: «¿y el saldo?»
  for (const [re, ind, nombre] of INDICADOR_SEGUIMIENTO)
    if (re.test(t) && palabras.length <= 6) {
      return aplicar((c) => ({ ...c, indicador: ind,
        operacion: c.operacion === "Q06" || c.operacion === "Q07"
          ? "Q01" : c.operacion }),
        `Mantuve el ámbito de su consulta anterior y cambié la cifra a ${nombre}.` +
        contextoPlan);
    }
  // Cambio de municipalidad: «¿y en El Tambo?» / «¿y Sicaya?»
  if (munis.length === 1 && palabras.length <= 6) {
    if (munisBase.length > 1) return { consulta: base[0], consultas: base,
      paso: "", limitacion:
        `Su consulta anterior compara ${munisBase.join(" y ")}` +
        `${aniosBase.length ? ` en ${aniosBase.join(" y ")}` : ""}; cambiarla ` +
        `de una sola vez a ${munis[0].distrito} perdería esa comparación y ` +
        "prefiero no hacerlo en silencio. Puede decir «compáralo con " +
        `${munis[0].distrito}» para agregarla, o preguntar de nuevo ` +
        `nombrando municipalidad, año y cifra.` };
    return aplicar((c) => ({ ...c, municipalidad: munis[0].distrito,
      municipalidad2: null, municipalidades: null,
      operacion: c.operacion === "Q03" || c.operacion === "Q04"
        ? "Q01" : c.operacion }),
      `Repetí su consulta anterior para ${munis[0].distrito}.` +
      (base.length > 1 && aniosBase.length
        ? ` Conservé los años comparados (${aniosBase.join(" y ")}).` : ""));
  }
  // Total distrital: «¿y todas?»
  if (/\b(todas|todos|total|conjunto|27)\b/.test(t) && palabras.length <= 6) {
    return aplicar((c) => ({ ...c, municipalidad: null, municipalidad2: null,
      municipalidades: null,
      operacion: c.operacion === "Q03" || c.operacion === "Q04"
        ? "Q01" : c.operacion }),
      "Repetí su consulta anterior para el total de las 27 municipalidades distritales.");
  }
  return null;
}
