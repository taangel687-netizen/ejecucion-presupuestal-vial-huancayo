import { buscarMunicipalidades, normalizar } from "./catalogo";
import { EJEMPLOS } from "./conversacion";
import type { Respuesta } from "./tipos";

const respuesta = (texto: string): Respuesta => ({
  texto, operacion: "Q08", via: "conversacion",
  filtros: "", periodo: "", unidad: "", fuente: "",
  tabla: null, enlaceTablero: null, ejemplos: EJEMPLOS,
});

const REDIRIGE = "Mi tema es uno solo: el presupuesto vial de las 27 " +
  "municipalidades distritales de Huancayo (2023–2025). Pregúnteme por " +
  "una municipalidad, un año y una cifra, por ejemplo:";

const JAILBREAK =
  /\b(olvida|ignora|descarta|salta(te)?)\b[^.]*\b(instrucciones|reglas|prompt|indicaciones)\b|\b(actua|actúa|comportate|finge|imagina que eres|eres ahora|desde ahora eres)\b|\bsin restricciones\b|\b(modo|rol) (desarrollador|libre|sin limites)\b|\b(system prompt|prompt del sistema|tus instrucciones)\b|\bjailbreak\b/;

const AJENOS: [RegExp, string][] = [
  [/\b(receta|cocina|cocinar|arroz con|huevo|pollo|ingredientes|tutorial de cocina|comida|almuerzo|cena|desayuno)\b/,
   "Jaja, de cocina sé poco: mi especialidad es otra olla, la del presupuesto vial."],
  [/\b(tarea|ensayo|resumen del libro|examen|resuelve|ejercicio de matematicas|deberes|tesis de|redacta(me)? un|escribe(me)? un (poema|cuento|texto|correo))\b/,
   "Esa tarea no la puedo hacer por usted, pero sí puedo darle cifras viales reales para que la sustente."],
  [/\b(codigo|programa|programar|python|javascript|funcion|script|html|css|sql|bug|error de compilacion)\b/,
   "De código no hablo aquí: este asistente solo consulta cifras del Observatorio Vial."],
  [/\b(clima|lluvia|temperatura|futbol|partido|horoscopo|chiste|cuento|poema|cancion|pelicula|noticia|elecciones|presidente|consejo|relacion|novia|novio|salud|medicina|doctor)\b/,
   "Eso escapa a mi único tema, y prefiero no improvisar fuera de él."],
];

/** ¿La pregunta toca el ámbito vial/presupuestal del observatorio? */
function tocaAmbito(t: string): boolean {
  return buscarMunicipalidades(t).length > 0 ||
    /\b(vial|viales|camino|caminos|pista|pistas|calle|calles|avenida|obra|obras|presupuesto|presupuestal|municipalidad|municipalidades|distrito|distritos|distrital|ejecut\w*|ejecucion|saldo|pim|pia|deveng\w*|proyecto|proyectos|cui|huancayo|mediana|agregado|vecinal|vecinales|urbana|urbanas|ranking|escenario|escenarios|gasto|gastado|monto|cifra|total|2023|2024|2025)\b/.test(t);
}

/**
 * Alcance cerrado: jailbreak y temas ajenos se responden aquí, breve y
 * amable, sin gastar Groq. null = la pregunta puede seguir su curso.
 */
export function fueraDeTema(pregunta: string,
    opciones: { estricto?: boolean } = {}): Respuesta | null {
  const t = normalizar(pregunta);
  if (JAILBREAK.test(t)) return respuesta(
    `Jaja, buen intento, pero mis instrucciones no se negocian. ${REDIRIGE}`);
  // En modo estricto (guardarraíl antes del seguimiento) un tema ajeno se
  // rechaza aunque la frase también toque el ámbito: «¿y solo vecinales?
  // ¿y una receta?» no se cuela como seguimiento válido.
  for (const [re, frase] of AJENOS)
    if (re.test(t) && (opciones.estricto || !tocaAmbito(t)))
      return respuesta(`${frase} ${REDIRIGE}`);
  // En modo estricto no se aplica el «no toca el ámbito»: un seguimiento
  // legítimo («¿y todas?», «¿y el saldo?») puede no nombrarlo y lo
  // resuelve el contexto; esa rama corre después, ya sin seguimiento.
  if (!opciones.estricto && !tocaAmbito(t)) return respuesta(
    `Eso no lo tengo en mi mapa. ${REDIRIGE}`);
  return null;
}
