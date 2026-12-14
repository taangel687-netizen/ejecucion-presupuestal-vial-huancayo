import { agregar, filtrar } from "./calculos";
import type { Agregado, Fila } from "./tipos";

/** Agregaciones puras para las visualizaciones del observatorio.
 *  Todo sale de filtrar + agregar sobre la base real; ninguna cifra nueva
 *  se inventa: son las mismas sumas ponderadas del tablero y de Q01–Q08. */
export const ANIOS = [2023, 2024, 2025];

export function municipalidadesDe(filas: Fila[]): string[] {
  return [...new Set(filas.map((f) => f.municipalidad))].sort((a, b) =>
    a.localeCompare(b, "es"));
}

export interface CeldaMatriz {
  anio: number; agg: Agregado; registros: number;
  /** sin-registro: no hay filas; sin-pim: hay filas pero PIM total 0. */
  estado: "con-dato" | "sin-registro" | "sin-pim";
}
export interface FilaMatriz {
  municipalidad: string; celdas: CeldaMatriz[];
  total: Agregado; saldoTotal: number;
}

/** Matriz municipalidad × año con estado explícito por celda. */
export function matrizMunicipalidadAnio(filas: Fila[]): FilaMatriz[] {
  return municipalidadesDe(filas).map((mun) => {
    const deMun = filtrar(filas, { municipalidad: mun });
    const celdas = ANIOS.map((anio) => {
      const sel = filtrar(deMun, { anios: [anio] });
      const agg = agregar(sel);
      return { anio, agg, registros: sel.length,
        estado: sel.length === 0 ? "sin-registro" as const
          : agg.pim === 0 ? "sin-pim" as const : "con-dato" as const };
    });
    const total = agregar(deMun);
    return { municipalidad: mun, celdas, total, saldoTotal: total.saldo };
  });
}

/** Serie anual de % de ejecución de un ámbito (null si PIM = 0 o sin filas). */
export function seriePorcentaje(filas: Fila[],
  f: { municipalidad?: string | null; tipoVia?: string | null } = {}) {
  return ANIOS.map((anio) => ({ anio,
    porcentaje: agregar(filtrar(filas, { anios: [anio], ...f })).porcentaje }));
}

export function mediana(valores: number[]): number | null {
  if (!valores.length) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Mediana del % municipal de un año con su n: solo municipalidades con
 *  PIM > 0 ese año (en la base real n = 23 en 2023, 27 en 2024 y 26 en
 *  2025; las demás no tuvieron registro vial con PIM > 0). El n se
 *  muestra siempre junto a la mediana para no fingir «las 27». */
export function medianaMunicipalConN(filas: Fila[], anio: number):
    { porcentaje: number | null; n: number } {
  const pcts = matrizMunicipalidadAnio(filas)
    .map((r) => r.celdas.find((c) => c.anio === anio))
    .filter((c) => c?.estado === "con-dato")
    .map((c) => c!.agg.porcentaje!);
  return { porcentaje: mediana(pcts), n: pcts.length };
}
export function medianaMunicipal(filas: Fila[], anio: number): number | null {
  return medianaMunicipalConN(filas, anio).porcentaje;
}

export interface SegmentoSaldo {
  nombre: string; saldo: number; participacion: number; // 0–100
}
/** Concentración del saldo de un año: top N municipalidades + resto. */
export function concentracionSaldo(filas: Fila[], anio: number, top = 5):
  { segmentos: SegmentoSaldo[]; saldoTotal: number; topParticipacion: number } {
  const porMun = municipalidadesDe(filas).map((mun) => ({ nombre: mun,
    saldo: agregar(filtrar(filas, { anios: [anio], municipalidad: mun })).saldo }))
    .filter((x) => x.saldo > 0).sort((a, b) => b.saldo - a.saldo);
  const saldoTotal = agregar(filtrar(filas, { anios: [anio] })).saldo;
  const cabeza = porMun.slice(0, top);
  const resto = porMun.slice(top).reduce((s, x) => s + x.saldo, 0);
  const segmentos = [...cabeza,
    ...(resto > 0 ? [{ nombre: `Otras ${porMun.length - cabeza.length}`, saldo: resto }] : [])]
    .map((x) => ({ ...x, participacion: saldoTotal > 0 ? (100 * x.saldo) / saldoTotal : 0 }));
  return { segmentos, saldoTotal,
    topParticipacion: cabeza.reduce((s, x) => s + x.saldo, 0) / (saldoTotal || 1) * 100 };
}

export interface FilaRanking {
  municipalidad: string; agg: Agregado; participacionSaldo: number;
  serie: { anio: number; porcentaje: number | null }[];
  registros: number;
  /** sin-registro: ninguna fila ese año con los filtros aplicados (su saldo
   *  NO es S/ 0); sin-pim: hay filas pero PIM total 0. */
  estado: "con-dato" | "sin-registro" | "sin-pim";
}

/** Ranking de municipalidades por saldo de un año, con su serie de %.
 *  Aplica de verdad los filtros de tipo de vía y CUI si se pasan; las
 *  municipalidades sin registro con esos filtros van al final rotuladas
 *  «sin registro», nunca como saldo S/ 0. */
export function rankingSaldo(filas: Fila[], anio: number,
    f: { tipoVia?: string | null; cui?: string | null } = {}): FilaRanking[] {
  const saldoTotal = agregar(filtrar(filas, { anios: [anio], ...f })).saldo;
  return municipalidadesDe(filas).map((mun) => {
    const sel = filtrar(filas, { anios: [anio], municipalidad: mun, ...f });
    const agg = agregar(sel);
    return { municipalidad: mun, agg,
      participacionSaldo: saldoTotal > 0 ? (100 * agg.saldo) / saldoTotal : 0,
      serie: seriePorcentaje(filas, { municipalidad: mun, tipoVia: f.tipoVia }),
      registros: sel.length,
      estado: sel.length === 0 ? "sin-registro" as const
        : agg.pim === 0 ? "sin-pim" as const : "con-dato" as const };
  }).sort((a, b) =>
    (a.estado === "sin-registro" ? 1 : 0) - (b.estado === "sin-registro" ? 1 : 0) ||
    b.agg.saldo - a.agg.saldo ||
    a.municipalidad.localeCompare(b.municipalidad, "es"));
}
