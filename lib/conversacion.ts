import { buscarMunicipalidades, normalizar } from "./catalogo";
import type { Respuesta } from "./tipos";

/** Ejemplos que el asistente ofrece al saludar o al pedir una aclaración. */
export const EJEMPLOS = [
  "¿Qué porcentaje ejecutó Pilcomayo en 2024?",
  "¿Qué municipalidad dejó más saldo sin ejecutar en 2025?",
  "¿Cómo le fue al conjunto de distritos con sus caminos en 2024?",
];

const PRESENTACION =
  "Soy el asistente del Observatorio Vial: respondo sobre el presupuesto " +
  "de los proyectos viales de las 27 municipalidades distritales de " +
  "Huancayo entre 2023 y 2025, siempre con cifras de la base del MEF. " +
  "Puede preguntarme, por ejemplo:";

/** ¿La pregunta trae algo de datos? Entonces no es conversación. */
function traeDatos(t: string): boolean {
  return /\b(19|20)\d{2}\b/.test(t) || /\b\d{7}\b/.test(t) ||
    buscarMunicipalidades(t).length > 0 ||
    /\b(pia|pim|deveng\w*|saldo|porcentaje|ejecut\w*|presupuesto|municipalidad\w*|distrito\w*|proyecto\w*|vias?|vecinal\w*|urbana\w*|ranking|mayor|menor|compara\w*|cuantas?|cuantos?|cui|huancayo|provincial)\b/.test(t);
}

/** "holaaaaa" -> "hola"; quita signos y espacios repetidos. */
function limpiar(pregunta: string): string {
  return normalizar(pregunta)
    .replace(/(.)\1{2,}/g, "$1")
    .replace(/[^a-zñ0-9 ]/g, " ")
    .replace(/\s+/g, " ").trim();
}

const respuesta = (texto: string): Respuesta => ({
  texto, operacion: "Q08", via: "conversacion",
  filtros: "", periodo: "", unidad: "", fuente: "",
  tabla: null, enlaceTablero: null, ejemplos: EJEMPLOS,
});

/**
 * Capa conversacional: saludos, gracias, identidad, ayuda, despedida y
 * texto sin sentido se responden aquí, sin gastar cuota de IA ni mostrar
 * filtros o trazabilidad. Devuelve null si la pregunta es de datos.
 */
export function conversar(pregunta: string): Respuesta | null {
  const t = limpiar(pregunta);
  if (!t) return respuesta(pregunta.trim()
    ? `Mmm, eso no lo alcancé a entender, pero no se preocupe: ${PRESENTACION.charAt(0).toLowerCase()}${PRESENTACION.slice(1)}`
    : `¡Hola! ${PRESENTACION}`);
  if (traeDatos(t)) return null;

  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|saludos|alo|ola)\b/.test(t))
    return respuesta(`¡Hola! Qué bueno verle por aquí. ${PRESENTACION}`);
  if (/\b(gracias|te pasaste|excelente|perfecto|genial|muy bien)\b/.test(t))
    return respuesta(
      "¡Con gusto! Para eso estoy. Si quiere seguir explorando, pruebe con alguna de estas:");
  if (/\b(quien eres|que eres|que puedes hacer|que sabes|para que sirves|como funciona|que haces|ayuda|ayudame|opciones|menu)\b/.test(t))
    return respuesta(`Claro que sí. ${PRESENTACION}`);
  if (/^(chau|chao|adios|hasta luego|nos vemos|bye|hasta pronto)\b/.test(t))
    return respuesta(
      "¡Hasta luego! Cuando quiera volver a consultar las cifras viales de Huancayo, aquí estaré. Y si se anima ahora, empiece por una de estas:");

  // Texto sin sentido o demasiado corto para ser una pregunta de datos:
  // una sola palabra desconocida, sin vocales o tecleo al azar.
  const palabras = t.split(" ");
  const sinVocales = !/[aeiou]/.test(t.replace(/ /g, ""));
  const tecleoAzar = /^(asdf|qwerty|zxcv|hjkl|dfgh|jkl|asd|qwe|zxc)/.test(t.replace(/ /g, ""));
  if (t.length <= 2 || sinVocales || tecleoAzar ||
      (palabras.length === 1 && t.length <= 12))
    return respuesta(
      `Mmm, eso no lo alcancé a entender, pero no se preocupe: ${PRESENTACION.charAt(0).toLowerCase()}${PRESENTACION.slice(1)}`);

  return null;
}
