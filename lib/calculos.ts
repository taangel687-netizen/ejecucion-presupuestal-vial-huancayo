import type { Agregado, Fila } from "./tipos";
/** % ejecución ponderado por montos; PIM=0 -> null (no aplicable). Nunca promedio de %. */
export function porcentajeEjecucion(devengado: number, pim: number): number | null {
  if (!pim || pim === 0) return null;
  return (100 * devengado) / pim;
}
export function saldo(pim: number, devengado: number): number { return pim - devengado; }
export function variacion(pim: number, pia: number): number { return pim - pia; }
export function agregar(filas: Fila[]): Agregado {
  const pia = filas.reduce((s, f) => s + f.pia, 0);
  const pim = filas.reduce((s, f) => s + f.pim, 0);
  const devengado = filas.reduce((s, f) => s + f.devengado, 0);
  return { pia, pim, devengado, porcentaje: porcentajeEjecucion(devengado, pim),
    saldo: saldo(pim, devengado), variacion: variacion(pim, pia),
    nProyectos: new Set(filas.map((f) => f.cui)).size };
}
export function filtrar(filas: Fila[], f: { anios?: number[]; municipalidad?: string | null;
  tipoVia?: string | null; cui?: string | null }): Fila[] {
  return filas.filter((r) =>
    (!f.anios?.length || f.anios.includes(r.anio)) &&
    (!f.municipalidad || r.municipalidad === f.municipalidad) &&
    (!f.tipoVia || f.tipoVia === "ambas" || r.tipoVia === f.tipoVia) &&
    (!f.cui || r.cui === f.cui));
}
