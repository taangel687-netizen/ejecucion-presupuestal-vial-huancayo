/**
 * Escenarios 2026 (módulo exploratorio, FUERA del alcance evaluado de la
 * tesis 2023–2025). Con solo tres observaciones anuales una predicción
 * puntual no es defendible (regresión con n = 3 deja 1 grado de libertad;
 * extrapolar fuera del rango y sobre una variable acotada 0–100 % puede dar
 * valores imposibles). Aquí no hay pronóstico ni modelo de IA predictivo:
 * hay escenarios de referencia y un simulador de metas, con fórmulas
 * cerradas sobre la base real:
 *
 * 1. Escenarios desde la volatilidad observada. Sea v = variación
 *    interanual media absoluta de los % de ejecución anuales ponderados
 *    (|2024−2023| + |2025−2024|) / 2, en puntos porcentuales:
 *      conservador = último año − v
 *      base        = último año («se repite 2025», escenario ingenuo)
 *      optimista   = último año + v
 *    recortados a [0, 100]. La banda es rango de referencia construido
 *    desde la historia, NO un intervalo de confianza.
 * 2. Tendencia referencial: recta de mínimos cuadrados sobre los tres años
 *    extrapolada a 2026 y recortada a [0, 100], solo como referencia
 *    aritmética de dirección, rotulada como tal; nunca como predicción.
 * 3. Simulador de meta: dado un PIM 2026 supuesto y una meta de ejecución
 *    (%), devengado necesario = PIM × meta / 100 y saldo resultante =
 *    PIM − devengado necesario. Aritmética condicional de planificación.
 *
 * Si un ámbito tiene menos de dos años con PIM > 0 no se calcula escenario:
 * se declara la insuficiencia en vez de inventar una cifra.
 */
export interface PuntoSerie { anio: number; porcentaje: number | null }
export interface Escenarios {
  /** % de ejecución anual ponderado usado como insumo (solo años con PIM>0). */
  serie: { anio: number; porcentaje: number }[];
  /** Variación interanual media absoluta (pp): ancho de la banda. */
  variacionMedia: number;
  conservador: number;
  /** Escenario base: se repite el último año observado. */
  base: number;
  optimista: number;
  /** Extrapolación OLS a 2026 recortada; referencia, no predicción. */
  tendenciaReferencial: number;
  /** Pendiente OLS en puntos porcentuales por año. */
  pendiente: number;
  anioEscenario: number;
}

const recortar = (v: number) => Math.min(100, Math.max(0, v));

/** Escenarios + tendencia referencial; null si hay <2 años con dato. */
export function escenariosDesdeSerie(puntos: PuntoSerie[],
  anioEscenario = 2026): Escenarios | null {
  const serie = puntos
    .filter((p): p is { anio: number; porcentaje: number } => p.porcentaje !== null)
    .sort((a, b) => a.anio - b.anio);
  if (serie.length < 2) return null;
  const ultimo = serie[serie.length - 1].porcentaje;
  let sumaVar = 0;
  for (let i = 1; i < serie.length; i++)
    sumaVar += Math.abs(serie[i].porcentaje - serie[i - 1].porcentaje);
  const variacionMedia = sumaVar / (serie.length - 1);
  const n = serie.length;
  const mx = serie.reduce((s, p) => s + p.anio, 0) / n;
  const my = serie.reduce((s, p) => s + p.porcentaje, 0) / n;
  const sxx = serie.reduce((s, p) => s + (p.anio - mx) ** 2, 0);
  const sxy = serie.reduce((s, p) => s + (p.anio - mx) * (p.porcentaje - my), 0);
  const pendiente = sxx === 0 ? 0 : sxy / sxx;
  return { serie, variacionMedia,
    conservador: recortar(ultimo - variacionMedia),
    base: recortar(ultimo),
    optimista: recortar(ultimo + variacionMedia),
    tendenciaReferencial: recortar(my + pendiente * (anioEscenario - mx)),
    pendiente, anioEscenario };
}

export interface SimulacionMeta {
  pimSupuesto: number; metaPorcentaje: number;
  devengadoNecesario: number; saldoResultante: number;
}

/** Simulador: qué devengado exige una meta % sobre un PIM supuesto. */
export function simularMeta(pimSupuesto: number, metaPorcentaje: number): SimulacionMeta {
  const pim = Math.max(0, pimSupuesto);
  const meta = recortar(metaPorcentaje);
  const devengadoNecesario = (pim * meta) / 100;
  return { pimSupuesto: pim, metaPorcentaje: meta, devengadoNecesario,
    saldoResultante: pim - devengadoNecesario };
}

/** Devengado que implicaría cada escenario sobre un PIM supuesto. */
export function devengadoPorEscenario(esc: Escenarios, pimSupuesto: number) {
  const pim = Math.max(0, pimSupuesto);
  const fila = (nombre: string, pct: number) => ({ nombre, porcentaje: pct,
    devengado: (pim * pct) / 100, saldo: pim - (pim * pct) / 100 });
  return [fila("Conservador", esc.conservador),
    fila("Base (se repite el último año)", esc.base),
    fila("Optimista", esc.optimista)];
}
