/** Formato peruano: S/ 1 234 567,89 ; porcentaje con dos decimales
 *  (la matriz de pruebas exige tolerancia de 0,01 puntos porcentuales). */
export function soles(n: number): string {
  const [ent, dec] = Math.abs(n).toFixed(2).split(".");
  const agrupado = ent.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${n < 0 ? "−" : ""}S/ ${agrupado},${dec}`;
}
export function porcentaje(p: number | null): string {
  return p === null ? "no aplicable (PIM = 0)" : `${p.toFixed(2).replace(".", ",")} %`;
}
