import { buscarMunicipalidades, normalizar } from "./catalogo";
import { validarConsultaIA } from "./esquema";
import type { Consulta, Respuesta } from "./tipos";

/** Pregunta que pide planificar varias subconsultas, no una sola cifra. */
export function esAnalitica(pregunta: string): boolean {
  const t = normalizar(pregunta);
  const munis = buscarMunicipalidades(t).length;
  const anios = new Set(t.match(/\b(2023|2024|2025)\b/g) ?? []).size;
  return /\b(explica|explicame|analiza|analisis|que distritos explican|que explica|por que|a que se debe|que significa que|interpret)\b/.test(t) ||
    (munis >= 2 && anios >= 2) ||
    /\b(compara|comparacion)\b/.test(t) && anios >= 2 && munis >= 1;
}

const consultaBase = (p: Partial<Consulta>): Consulta => ({
  operacion: "Q01", anios: [], municipalidad: null, municipalidad2: null,
  municipalidades: null, tipoVia: null, indicador: "porcentaje",
  orden: null, limite: null, cui: null, confianza: 0.9, aclaracion: null, ...p,
});

/**
 * Plan local (sin IA) para los patrones analíticos conocidos. Con clave,
 * Groq puede proponer su propio plan; sin clave, esto degrada con dignidad.
 */
export function planLocal(pregunta: string): { subconsultas: Consulta[]; pasos: string[] } | null {
  const t = normalizar(pregunta);
  const munis = buscarMunicipalidades(t).map((m) => m.distrito);
  const anios = [...new Set((t.match(/\b(2023|2024|2025)\b/g) ?? []).map(Number))];
  const indicador = /\bsaldo\b/.test(t) ? "saldo" as const
    : /\bdeveng/.test(t) ? "devengado" as const : "porcentaje" as const;

  // Comparar dos municipalidades en dos años: 4 subconsultas Q01
  if (munis.length >= 2 && anios.length >= 2) {
    const subconsultas = munis.slice(0, 2).flatMap((mun) =>
      anios.slice(0, 2).map((anio) =>
        consultaBase({ anios: [anio], municipalidad: mun, indicador })));
    return { subconsultas, pasos: [
      `Descompuse la pregunta en ${subconsultas.length} subconsultas: ${munis.slice(0, 2).join(" y ")} en ${anios.slice(0, 2).join(" y ")}.`,
      "Calculé cada cifra desde la base, sin que la IA toque los números."] };
  }
  // Qué distritos explican el saldo
  if (/\b(explican|explica|concentra|concentran)\b/.test(t) && /\bsaldo\b/.test(t)) {
    const anio = anios[0] ?? 2025;
    return { subconsultas: [
      consultaBase({ operacion: "Q04", anios: [anio], indicador: "saldo", orden: "desc", limite: 5 }),
      consultaBase({ anios: [anio], indicador: "saldo" })],
      pasos: [`Ordené las municipalidades por saldo de ${anio} (las 5 mayores).`,
        "Calculé el saldo total distrital para dimensionar la concentración."] };
  }
  // Una municipalidad en dos años
  if (munis.length === 1 && anios.length >= 2 && /\b(compara|explica|analiza)\b/.test(t)) {
    return { subconsultas: anios.slice(0, 2).map((anio) =>
      consultaBase({ anios: [anio], municipalidad: munis[0], indicador })),
      pasos: [`Consulté ${munis[0]} en ${anios.slice(0, 2).join(" y ")} por separado.`,
        "Comparé ambas cifras calculadas."] };
  }
  return null;
}

/** Valida el plan JSON de Groq: 2-4 subconsultas válidas y pasos breves. */
export function validarPlan(x: unknown):
    { subconsultas: Consulta[]; pasos: string[] } | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (!Array.isArray(o.subconsultas) || o.subconsultas.length < 2 ||
      o.subconsultas.length > 4) return null;
  const subconsultas: Consulta[] = [];
  for (const s of o.subconsultas) {
    const c = validarConsultaIA(s);
    if (!c || c.operacion === "Q08") return null;
    subconsultas.push(c);
  }
  const pasos = Array.isArray(o.pasos)
    ? o.pasos.map(String).filter((p) => p.length > 3 && p.length < 220).slice(0, 5)
    : [];
  return { subconsultas, pasos: pasos.length ? pasos
    : [`Descompuse la pregunta en ${subconsultas.length} subconsultas y calculé cada cifra desde la base.`] };
}

/** Números en formato peruano: 80,97 · 1 234 567,89 · 2024 · 27 */
export function extraerNumeros(texto: string): number[] {
  const encontrados = texto.match(/-?\d{1,3}(?:[  ]\d{3})+(?:,\d+)?|-?\d+(?:,\d+)?/g) ?? [];
  return encontrados.map((n) => Number(n.replace(/[  ]/g, "").replace(",", ".")))
    .filter((n) => Number.isFinite(n));
}

/**
 * Barrera de exactitud de la redacción IA: todo número del texto debe
 * existir en los resultados calculados (tolerancia de redondeo 0,01 o
 * redondeo a entero/millones declarado en los resultados).
 */
export function validarRedaccion(texto: string, resultados: string): boolean {
  if (!texto || texto.length < 80 || texto.length > 1600) return false;
  const t = normalizar(texto);
  // Una negativa o disculpa nunca reemplaza la plantilla con datos, aunque
  // no traiga números y por eso pasaría la barrera numérica.
  if (/\b(lo siento|perdon|disculp\w*|no puedo|no podre|solo puedo proporcionar|solo puedo ofrecer|no tengo (la )?capacidad|como (una )?ia|no me es posible|fuera de mi alcance)\b/.test(t))
    return false;
  const permitidos = extraerNumeros(resultados);
  const numeros = extraerNumeros(texto);
  const coincide = (n: number) => permitidos.some((p) =>
    Math.abs(p - n) <= 0.0051 ||
    (Math.abs(p) > 10000 && Math.abs(p - n) <= Math.abs(p) * 0.001));
  // Respuesta de datos: debe citar al menos una cifra real (no solo el año)
  // y ningún número puede ser inventado.
  return numeros.some((n) => !(n >= 2023 && n <= 2025) && coincide(n)) &&
    numeros.every(coincide);
}

/** Une subresultados en una respuesta compuesta (plantilla si no hay IA).
 *  La tabla compuesta lleva columna Año y Municipalidad EN CADA FILA,
 *  derivadas de la subconsulta que produjo la fila, para que una
 *  comparación 2 municipalidades × 2 años se lea sin adivinar qué fila
 *  es de quién. El plan completo viaja en la respuesta para que el
 *  seguimiento conserve todas las municipalidades y años. */
export function componerRespuesta(sub: Respuesta[], pasos: string[],
    via: Respuesta["via"], redaccion: string | null): Respuesta {
  const resultados = sub.map((r) =>
    `${r.texto} ${(r.tabla?.filas ?? []).flat().join(" ")}`).join("\n");
  const texto = redaccion && validarRedaccion(redaccion, resultados)
    ? redaccion
    : sub.map((r) => r.texto).join(" ");
  const primera = sub[0];
  const conTabla = sub.filter((r) => r.tabla);
  let tabla: Respuesta["tabla"] = null;
  if (conTabla.length) {
    const resto = [...new Set(conTabla.flatMap((r) => r.tabla!.encabezados))]
      .filter((h) => h !== "Ámbito");
    const filasTabla: string[][] = [];
    for (const r of conTabla) {
      const c = r.consulta;
      for (const fila of r.tabla!.filas) {
        const ambito = fila[r.tabla!.encabezados.indexOf("Ámbito")] ?? "";
        const anio = c?.anios.length ? c.anios.join(", ")
          : /^\d{4}$/.test(ambito) ? ambito : r.periodo;
        const municipalidad = c?.municipalidades?.length
          ? c.municipalidades.join(", ")
          : c?.municipalidad2
            ? `${c.municipalidad} y ${c.municipalidad2}`
            : c?.municipalidad
              ?? (r.operacion === "Q04" && ambito ? ambito
                : "27 municipalidades distritales");
        filasTabla.push([anio, municipalidad, ambito,
          ...resto.map((h) => {
            const i = r.tabla!.encabezados.indexOf(h);
            return i >= 0 ? fila[i] ?? "—" : "—";
          })]);
      }
    }
    tabla = { encabezados: ["Año", "Municipalidad", "Ámbito", ...resto],
      filas: [...new Map(filasTabla.map((f) => [f.join("|"), f])).values()] };
  }
  return { texto, operacion: primera.operacion, via,
    filtros: [...new Set(sub.map((r) => r.filtros))].join(" · "),
    periodo: [...new Set(sub.map((r) => r.periodo))].join(", "),
    unidad: primera.unidad, fuente: primera.fuente,
    tabla, enlaceTablero: primera.enlaceTablero,
    razonamiento: pasos, consulta: primera.consulta ?? null,
    plan: sub.map((r) => r.consulta).filter(Boolean) as Consulta[] };
}
