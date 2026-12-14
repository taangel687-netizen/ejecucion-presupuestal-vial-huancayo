import { agregar, filtrar } from "./calculos";
import { EJEMPLOS } from "./conversacion";
import { porcentaje, soles } from "./formato";
import type { Consulta, Fila, Indicador, Respuesta } from "./tipos";

export interface MetaDatos { fuente: string }
const valor = (a: ReturnType<typeof agregar>, ind: Indicador) =>
  ind === "porcentaje" ? porcentaje(a.porcentaje) : soles(a[ind]);
const nombreInd: Record<Indicador, string> = { pia: "PIA", pim: "PIM", devengado: "devengado",
  porcentaje: "porcentaje de ejecución", saldo: "saldo por devengar",
  variacion: "variación PIM−PIA" };
const numInd = (a: ReturnType<typeof agregar>, ind: Indicador): number | null =>
  ind === "porcentaje" ? a.porcentaje : a[ind];
/** Diferencia segundo − primero, en pp si el indicador es porcentaje. */
function diferencia(primero: ReturnType<typeof agregar>,
  segundo: ReturnType<typeof agregar>, ind: Indicador): string {
  const x = numInd(primero, ind), y = numInd(segundo, ind);
  if (x === null || y === null) return "diferencia no aplicable (PIM = 0 en algún grupo)";
  const d = y - x;
  return ind === "porcentaje"
    ? `diferencia de ${d.toFixed(2).replace(".", ",")} puntos porcentuales`
    : `diferencia de ${soles(d)}`;
}

function filtrosTexto(c: Consulta): string {
  const p: string[] = [];
  if (c.municipalidades?.length)
    p.push(c.municipalidades.map((x) => `Municipalidad Distrital de ${x}`).join(", "));
  else {
    p.push(c.municipalidad ? `Municipalidad Distrital de ${c.municipalidad}` : "todas las municipalidades distritales del ámbito");
    if (c.municipalidad2) p.push(`y Municipalidad Distrital de ${c.municipalidad2}`);
  }
  p.push(c.tipoVia && c.tipoVia !== "ambas" ? `vías ${c.tipoVia === "vecinal" ? "vecinales" : "urbanas"}` : "vías urbanas y vecinales");
  if (c.cui) p.push(`CUI ${c.cui}`);
  return p.join(", ");
}
function enlace(c: Consulta): string {
  const q = new URLSearchParams();
  if (c.anios.length === 1) q.set("anio", String(c.anios[0]));
  if (c.municipalidad) q.set("municipalidad", c.municipalidad);
  if (c.tipoVia && c.tipoVia !== "ambas") q.set("tipo", c.tipoVia);
  if (c.cui) q.set("cui", c.cui);
  const s = q.toString(); return s ? `/?${s}` : "/";
}
const tablaAgg = (filas: [string, ReturnType<typeof agregar>][]) => ({
  encabezados: ["Ámbito", "PIA", "PIM", "Devengado", "% ejecución", "Saldo"],
  filas: filas.map(([n, a]) => [n, soles(a.pia), soles(a.pim), soles(a.devengado),
    porcentaje(a.porcentaje), soles(a.saldo)]),
});

/** Ejecuta Q01–Q08 sobre las filas. Ninguna cifra viene de la IA. */
export function ejecutar(c: Consulta, filas: Fila[], meta: MetaDatos,
  via: Respuesta["via"]): Respuesta {
  const ind: Indicador = c.indicador ?? "porcentaje";
  const base: Respuesta = { texto: "", operacion: c.operacion, via,
    filtros: filtrosTexto(c),
    periodo: c.anios.length ? c.anios.join(", ") : "2023–2025",
    unidad: "soles corrientes", fuente: meta.fuente, tabla: null,
    enlaceTablero: enlace(c), consulta: c };
  // Q08 conserva el origen: si vino de la IA (groq/gemini) se reporta esa vía
  // para poder verificar quién interpretó; reglas/caché quedan como aclaración.
  // El texto siempre es amable: si el intérprete devolvió lenguaje frío de
  // error, se reemplaza por una invitación a reformular, con ejemplos.
  if (c.operacion === "Q08") {
    const frio = !c.aclaracion ||
      /no contiene informaci|operaci[oó]n de datos|informaci[oó]n insuficiente|no pude interpretar|demasiado general|no se pudo procesar/i
        .test(c.aclaracion);
    const texto = frio
      ? "¡Casi! Para responderle con la cifra exacta necesito un dato más: " +
        "la municipalidad distrital (o el total de las 27), el año " +
        "(2023, 2024 o 2025) y qué quiere ver (porcentaje de ejecución, " +
        "devengado, PIM o saldo). Pruebe con alguna de estas:"
      : c.aclaracion!;
    return { ...base,
      via: via === "groq" || via === "gemini" ? via : "aclaracion",
      texto, ejemplos: EJEMPLOS, enlaceTablero: null };
  }
  const sel = filtrar(filas, { anios: c.anios, municipalidad: c.municipalidad, tipoVia: c.tipoVia });

  if (c.operacion === "Q01") {
    const a = agregar(sel);
    if (!sel.length) return { ...base,
      texto: `No hay registros para ${base.filtros} en ${base.periodo} en la base cargada.`,
      // Tabla explícita «sin registro» (nunca S/ 0): en respuestas
      // compuestas cada subconsulta conserva su fila Año × Municipalidad.
      tabla: { encabezados: ["Ámbito", "PIA", "PIM", "Devengado", "% ejecución", "Saldo"],
        filas: [[base.filtros, "sin registro", "sin registro", "sin registro",
          "sin registro", "sin registro"]] } };
    return { ...base, texto: `${ind === "variacion" ? "La" : "El"} ${nombreInd[ind]} de ${base.filtros} en ${base.periodo} fue ${valor(a, ind)} (${a.nProyectos} proyecto(s) con registro).`,
      tabla: tablaAgg([[base.filtros, a]]) };
  }
  if (c.operacion === "Q02") {
    const aniosSerie = c.anios.length ? [...c.anios].sort((a, b) => a - b) : [2023, 2024, 2025];
    const porAnio = aniosSerie.map((anio) => [String(anio),
      agregar(filtrar(filas, { anios: [anio], municipalidad: c.municipalidad, tipoVia: c.tipoVia }))] as [string, ReturnType<typeof agregar>]);
    const serie = porAnio.map(([a, g]) => `${a}: ${valor(g, ind)}`).join("; ");
    const cambio = porAnio.length >= 2
      ? ` Entre ${porAnio[0][0]} y ${porAnio[porAnio.length - 1][0]}: ${diferencia(porAnio[0][1], porAnio[porAnio.length - 1][1], ind)}.` : "";
    return { ...base, periodo: aniosSerie.join(", "),
      texto: `Serie anual del ${nombreInd[ind]} de ${base.filtros}: ${serie}.${cambio}`,
      tabla: tablaAgg(porAnio) };
  }
  if (c.operacion === "Q03") {
    let grupos: [string, ReturnType<typeof agregar>][];
    if (c.municipalidades?.length) {
      grupos = c.municipalidades.map((mun) => [`Municipalidad Distrital de ${mun}`,
        agregar(filtrar(filas, { anios: c.anios, municipalidad: mun, tipoVia: c.tipoVia }))]);
      if (c.orden) grupos.sort((x, y) => {
        const vx = numInd(x[1], ind), vy = numInd(y[1], ind);
        if (vx === null) return 1; if (vy === null) return -1;
        return c.orden === "asc" ? vx - vy : vy - vx; });
    } else if (c.municipalidad && c.municipalidad2) {
      grupos = [c.municipalidad, c.municipalidad2].map((mun) => [`Municipalidad Distrital de ${mun}`,
        agregar(filtrar(filas, { anios: c.anios, municipalidad: mun, tipoVia: c.tipoVia }))]);
    } else {
      grupos = (["urbana", "vecinal"] as const).map((tv) => [`Vías ${tv === "vecinal" ? "vecinales" : "urbanas"}`,
        agregar(filtrar(filas, { anios: c.anios, municipalidad: c.municipalidad, tipoVia: tv }))]);
    }
    let extra = "";
    if (grupos.length === 2)
      extra = ` ${diferencia(grupos[0][1], grupos[1][1], ind).replace(/^d/, "D")} (${grupos[1][0]} menos ${grupos[0][0]}).`;
    if (c.orden && grupos.length === 2) {
      const [x, y] = grupos.map((g) => numInd(g[1], ind));
      if (x !== null && y !== null && x !== y) {
        const ganador = (c.orden === "asc" ? x < y : x > y) ? grupos[0] : grupos[1];
        extra += ` El ${c.orden === "asc" ? "menor" : "mayor"} ${nombreInd[ind]} es el de ${ganador[0].toLowerCase()}: ${valor(ganador[1], ind)}.`;
      }
    }
    return { ...base, texto: `Comparación del ${nombreInd[ind]} en ${base.periodo}: ` +
      grupos.map(([n, a]) => `${n}: ${valor(a, ind)}`).join("; ") + "." + extra,
      tabla: tablaAgg(grupos) };
  }
  if (c.operacion === "Q04") {
    const munis = [...new Set(sel.map((f) => f.municipalidad))];
    const filasRank = munis.map((mun) => ({ mun, a: agregar(sel.filter((f) => f.municipalidad === mun)) }))
      .filter((x) => ind !== "porcentaje" || x.a.porcentaje !== null)
      .sort((x, y) => { const vx = ind === "porcentaje" ? x.a.porcentaje! : x.a[ind];
        const vy = ind === "porcentaje" ? y.a.porcentaje! : y.a[ind];
        return c.orden === "asc" ? vx - vy : vy - vx; })
      .slice(0, c.limite ?? 5);
    return { ...base, texto: `Municipalidades con ${c.orden === "asc" ? "menor" : "mayor"} ${nombreInd[ind]} en ${base.periodo}: ` +
        filasRank.map((x, i) => `${i + 1}. ${x.mun} (${valor(x.a, ind)})`).join("; ") + ".",
      tabla: tablaAgg(filasRank.map((x) => [x.mun, x.a])) };
  }
  if (c.operacion === "Q05") {
    const todos = filas.filter((f) => f.cui === c.cui);
    if (!todos.length) return { ...base, texto: `No encontré el CUI ${c.cui} en la base cargada (2023–2025, municipalidades distritales de Huancayo). Verifique el código.` };
    const delCui = (c.anios.length ? todos.filter((f) => c.anios.includes(f.anio)) : todos)
      .sort((a, b) => a.anio - b.anio);
    if (!delCui.length) return { ...base,
      texto: `El CUI ${c.cui} no tiene registro en ${base.periodo} en la base cargada (sí aparece en ${[...new Set(todos.map((f) => f.anio))].sort().join(", ")}).` };
    const p = delCui[0];
    const porAnio = delCui.map((f) => [String(f.anio), agregar([f])] as [string, ReturnType<typeof agregar>]);
    const serie = porAnio.map(([a, g]) =>
      `${a}: PIA ${soles(g.pia)}, PIM ${soles(g.pim)}, devengado ${soles(g.devengado)}`).join("; ");
    return { ...base, filtros: `CUI ${c.cui}, Municipalidad Distrital de ${p.municipalidad}, vías ${p.tipoVia === "vecinal" ? "vecinales" : "urbanas"}`,
      periodo: porAnio.map(([a]) => a).join(", "),
      texto: `Proyecto CUI ${c.cui}: «${p.nombreProyecto}» (${p.municipalidad}, vías ${p.tipoVia === "vecinal" ? "vecinales" : "urbanas"}, grupo funcional ${p.grupoFuncional}). ${serie}.`,
      tabla: tablaAgg(porAnio), enlaceTablero: `/proyecto/${c.cui}` };
  }
  if (c.operacion === "Q06") {
    const lista = [...sel].sort((a, b) => b.pim - a.pim).slice(0, c.limite ?? 20);
    return { ...base, texto: `${sel.length} registro(s) año×proyecto para ${base.filtros} en ${base.periodo}; se muestran ${lista.length} ordenados por PIM.`,
      tabla: { encabezados: ["CUI", "Proyecto", "Municipalidad", "Vía", "PIM", "Devengado", "% ejecución"],
        filas: lista.map((f) => { const a = agregar([f]);
          return [f.cui, f.nombreProyecto, f.municipalidad, f.tipoVia, soles(f.pim),
            soles(f.devengado), porcentaje(a.porcentaje)]; }) } };
  }
  // Q07 conteo / cobertura
  const conPresupuesto = new Set(sel.filter((f) => f.pim > 0).map((f) => f.municipalidad));
  const conRegistro = new Set(sel.map((f) => f.municipalidad));
  return { ...base, unidad: "conteo (registros año×municipalidad×CUI, CUI únicos y municipalidades)",
    texto: `En ${base.periodo} hubo ${sel.length} registro(s) año×municipalidad×CUI y ${new Set(sel.map((f) => f.cui)).size} proyecto(s) vial(es) (CUI únicos) para ${base.filtros}; ${conPresupuesto.size} municipalidad(es) distrital(es) tuvieron PIM vial mayor que cero (${conRegistro.size} con algún registro).`,
    tabla: { encabezados: ["Municipalidad", "Con PIM > 0"],
      filas: [...conRegistro].sort().map((mun) => [mun, conPresupuesto.has(mun) ? "sí" : "no"]) } };
}
