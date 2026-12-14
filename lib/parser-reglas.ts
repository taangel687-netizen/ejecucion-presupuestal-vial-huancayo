import { ANIOS, buscarMunicipalidades, normalizar } from "./catalogo";
import type { Consulta, Indicador } from "./tipos";

const base = (): Consulta => ({ operacion: "Q08", anios: [], municipalidad: null,
  municipalidad2: null, tipoVia: null, indicador: null, orden: null,
  limite: null, cui: null, confianza: 0, aclaracion: null });

const FUERA: [RegExp, string][] = [
  [/\b(avance fisico|avance de obra|porcentaje de avance|culmin|terminad|inaugur)/,
   "No tengo datos de avance físico de obra. Este prototipo solo consulta ejecución presupuestal (PIA, PIM, devengado, porcentaje y saldo) de 2023 a 2025."],
  [/\b(por que|motivo|causa|razon|debido a|responsable|culpa)/,
   "No tengo información sobre motivos o causas de la ejecución. Solo puedo mostrar las cifras presupuestales registradas por el MEF para 2023–2025."],
  [/\b(clima|lluvia|temperatura|futbol|receta|alcalde|eleccion|corrupcion|denuncia)/,
   "Esa pregunta está fuera del alcance. Puedo responder sobre ejecución presupuestal vial (PIA, PIM, devengado, porcentaje, saldo) de las municipalidades distritales de Huancayo, 2023–2025."],
  [/\b(salud|educacion|agua potable|saneamiento|seguridad ciudadana|residuos)/,
   "Ese tema está fuera del alcance: solo cubro proyectos viales urbanos (0074) y vecinales (0066), 2023–2025."],
];

function indicador(t: string): Indicador | null {
  if (/\b(variacion|vario|entre el pia y el pim|pia y el pim|pim menos pia|diferencia entre.*pia)/.test(t)) return "variacion";
  if (/\b(saldo|no ejecutado|sin ejecutar|por devengar|no devengado|sobr)/.test(t)) return "saldo";
  if (/\b(porcentaje|%|por ciento|nivel de ejecucion|ejecuto|ejecucion)/.test(t)) return "porcentaje";
  if (/\b(deveng|gasto|gastado|ejecutado en soles|monto ejecutado)/.test(t)) return "devengado";
  if (/\b(pim|presupuesto modificado|modificado)/.test(t)) return "pim";
  if (/\b(pia|presupuesto inicial|inicial de apertura)/.test(t)) return "pia";
  if (/\b(presupuesto|cuanto tuvo|cuanto recibio)/.test(t)) return "pim";
  return null;
}

/** Parser por reglas. Confianza >=0.8 = resuelve sin IA. Q08 = aclaración/fuera de alcance. */
export function parsear(pregunta: string): Consulta {
  const c = base();
  const t = normalizar(pregunta);
  if (!t) { c.aclaracion = "Escriba una pregunta sobre ejecución presupuestal vial 2023–2025."; return c; }

  // Años fuera de alcance (sin gastar cuota IA)
  const aniosMencionados = [...t.matchAll(/\b(19|20)\d{2}\b/g)].map((x) => Number(x[0]));
  const fuera = aniosMencionados.filter((a) => !(ANIOS as readonly number[]).includes(a));
  if (fuera.length) {
    c.aclaracion = `No tengo datos de ${fuera.join(", ")}. El alcance es 2023, 2024 y 2025. ¿De cuál de esos años quiere la cifra?`;
    c.confianza = 0.95; return c;
  }
  for (const [re, msg] of FUERA) if (re.test(t)) { c.aclaracion = msg; c.confianza = 0.95; return c; }

  c.anios = [...new Set(aniosMencionados)];
  c.indicador = indicador(t);
  if (/\b(urban|0074)/.test(t) && /\b(vecinal|camino|0066)/.test(t)) c.tipoVia = "ambas";
  else if (/\b(urban|0074)/.test(t)) c.tipoVia = "urbana";
  else if (/\b(vecinal|camino|0066)/.test(t)) c.tipoVia = "vecinal";

  const munis = buscarMunicipalidades(t);
  const todas = /\b(todas|todos|27|distritales|distrital|en conjunto|total|ambito|agregado)\b/.test(t);
  if (munis.length >= 1) c.municipalidad = munis[0].distrito;
  if (munis.length >= 2) c.municipalidad2 = munis[1].distrito;

  // Municipalidad Provincial: excluida del alcance (solo 27 distritales)
  if (/\bprovincial\b/.test(t) && !munis.length) {
    c.aclaracion = "La Municipalidad Provincial de Huancayo está fuera del alcance: este prototipo solo cubre las 27 municipalidades distritales de la provincia (2023–2025) y no tiene cifras de la Provincial. ¿Quiere el total distrital o una municipalidad distrital en particular?";
    c.confianza = 0.95; return c;
  }
  // "Huancayo" a secas: ambiguo provincia vs distrito capital (salvo ámbito total explícito)
  const ambitoTotal = /\b(distritales|ambito|27|todas|en conjunto)\b/.test(t);
  if (!munis.length && /\bhuancayo\b/.test(t) && !ambitoTotal) {
    c.aclaracion = "«Huancayo» puede ser la provincia o el distrito capital (que administra la Municipalidad Provincial, fuera de este estudio). Para responder necesito que precise: el año (2023, 2024 o 2025), la municipalidad distrital o el total de las 27 distritales, y el indicador (PIA, PIM, devengado, porcentaje de ejecución o saldo).";
    c.confianza = 0.9; return c;
  }

  const cui = t.match(/\b\d{7}\b/);
  if (cui && /\b(cui|proyecto|detalle|muestra|ficha)\b/.test(t) || (cui && t.split(" ").length <= 4)) {
    c.operacion = "Q05"; c.cui = cui![0]; c.confianza = 0.95; return c;
  }
  if (/\b(cuantas|cuantos|numero de|conteo|cobertura)\b/.test(t) &&
      /\b(municipalidades|municipalidad|proyectos|distritos|registros)\b/.test(t) && !/\bproyectos (de|viales de)\b/.test(t)) {
    if (!c.anios.length) return pedirAnio(c);
    c.operacion = "Q07"; c.confianza = 0.9; return c;
  }
  const ranking = /\b(ranking|mayor|menor|mas alto|mas bajo|top|primeras?|ultimas?|que municipalidad)/.test(t);
  const compara = /\b(compara|comparar|comparacion|versus|vs|frente a|diferencia entre)\b/.test(t) || munis.length >= 2;
  // Lista explícita de 3+ municipalidades a ordenar/comparar (no truncar a 2)
  if (munis.length >= 3 || (munis.length >= 2 && /\b(ordena|ordenar|orden)\b/.test(t))) {
    if (!c.anios.length) return pedirAnio(c);
    c.municipalidades = munis.map((x) => x.distrito);
    c.orden = /\b(menor a mayor|ascendente)\b/.test(t) ? "asc" : "desc";
    c.operacion = "Q03"; c.indicador = c.indicador ?? "porcentaje"; c.confianza = 0.9; return c;
  }
  // Comparación entre años (p. ej. saldo de 2024 y 2025): serie con diferencia
  if (compara && c.anios.length >= 2 && munis.length < 2 && c.tipoVia !== "ambas") {
    c.operacion = "Q02"; c.indicador = c.indicador ?? "devengado"; c.confianza = 0.9; return c;
  }
  if ((compara || ranking) && (c.tipoVia === "ambas" || munis.length >= 2 || /\b(urbanas? y vecinales?|vecinales? y urbanas?)\b/.test(t))) {
    if (/\b(urbanas? y vecinales?|vecinales? y urbanas?)\b/.test(t)) c.tipoVia = "ambas";
    if (!c.anios.length && !/\b(2023|2024|2025)\b/.test(t)) return pedirAnio(c);
    if (ranking && munis.length < 2) c.orden = /\b(menor|mas bajo)\b/.test(t) ? "asc" : "desc";
    c.operacion = "Q03"; c.indicador = c.indicador ?? "porcentaje"; c.confianza = 0.9; return c;
  }
  if (ranking) {
    if (!c.anios.length) return pedirAnio(c);
    const lim = t.match(/\b(?:top|primeras?|ultimas?)\s+(\d{1,2})\b/);
    c.limite = lim ? Math.min(27, Math.max(1, Number(lim[1]))) : 5;
    c.orden = /\b(menor|mas bajo|ultimas?)\b/.test(t) ? "asc" : "desc";
    c.operacion = "Q04"; c.indicador = c.indicador ?? "porcentaje"; c.confianza = 0.9; return c;
  }
  if (/\b(evolucion|evoluciono|serie|tendencia|como cambio|cambio|entre 2023 y 2025|2023 a 2025|por ano|anual)\b/.test(t)) {
    c.operacion = "Q02";
    // «Cómo cambió entre 2023 y 2025» pide esos dos años y la variación;
    // una evolución/serie sin años precisos muestra los tres.
    if (!(c.anios.length === 2 && /\b(cambio|vario|diferencia)\b/.test(t)))
      c.anios = [2023, 2024, 2025];
    c.indicador = c.indicador ?? "devengado"; c.confianza = 0.9; return c;
  }
  if ((/\b(lista|listado)\b/.test(t) || (/\b(proyectos|obras)\b/.test(t) && !c.indicador))
      && (c.municipalidad || c.anios.length)) {
    if (!c.anios.length) return pedirAnio(c);
    c.operacion = "Q06"; c.orden = "desc"; c.limite = 20; c.confianza = 0.85; return c;
  }
  // Q01 indicador agregado
  if (c.indicador || c.municipalidad || todas) {
    if (!c.anios.length) return pedirAnio(c);
    if (!c.municipalidad && !todas && !c.tipoVia) {
      c.aclaracion = "¿De qué municipalidad distrital quiere la cifra, o del total de las municipalidades distritales? Indique también el año si falta.";
      c.confianza = 0.85; return c;
    }
    c.operacion = "Q01"; c.indicador = c.indicador ?? "porcentaje"; c.confianza = 0.9; return c;
  }
  c.aclaracion = "No pude interpretar la pregunta con seguridad. Pruebe indicando municipalidad, año (2023–2025) e indicador, como: «¿Qué porcentaje ejecutó Pilcomayo en 2024?»";
  c.confianza = 0.4; // baja: la ruta puede intentar IA antes de responder esto
  return c;
}
function pedirAnio(c: Consulta): Consulta {
  c.operacion = "Q08";
  c.aclaracion = "¿De qué año quiere la cifra: 2023, 2024 o 2025?";
  c.confianza = 0.85; return c;
}
