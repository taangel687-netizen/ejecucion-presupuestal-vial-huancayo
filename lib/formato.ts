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

/** Porcentaje con un decimal, para bandas/escenarios exploratorios donde
 *  dos decimales fingirían una precisión que tres observaciones no dan. */
export function porcentajeUnDecimal(p: number | null): string {
  return p === null ? "no aplicable (PIM = 0)"
    : `${p.toFixed(1).replace(".", ",")} %`;
}

/** Parsea un monto escrito en formato es-PE: «1.000.000,50» = 1000000.50,
 *  «1 000 000,50», «1000000.50» y «1000000» también valen. null si no es
 *  un monto reconocible (nunca NaN silencioso). */
export function parsearMontoEsPE(texto: string): number | null {
  const t = texto.trim().replace(/^S\/\s*/i, "").replace(/[\s  ]/g, "");
  if (!t) return null;
  let normalizado: string;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t))
    normalizado = t.replace(/\./g, "").replace(",", "."); // miles con punto
  else if (/^\d+(,\d+)?$/.test(t))
    normalizado = t.replace(",", "."); // decimal con coma
  else if (/^\d+\.\d+$/.test(t))
    normalizado = t; // decimal con punto
  else return null;
  const n = Number(normalizado);
  return Number.isFinite(n) ? n : null;
}

const SIGLAS_PROYECTO = new Set([
  "JR.", "AV.", "PSJE.", "PJE.", "PROL.", "PROLG.", "AA.HH.", "CC.PP.",
  "CDRA.", "CDRAS.", "GRAL.", "CRNL.", "MCAL.", "INIA", "S/N", "I.E.",
  "AA.", "HH.", "CC.", "PP.", "II", "III", "IV", "XX", "XXI",
  "CUI", "MEF", "PIA", "PIM",
]);
const PARTICULAS = new Set(["de", "del", "la", "las", "los", "el", "y", "e", "en", "a", "al"]);

/** Nombre de proyecto legible sin destruir siglas ni nombres: «MEJORAMIENTO
 *  DEL JR. SUCRE EN EL AA.HH. LA VICTORIA» -> «Mejoramiento del JR. Sucre en
 *  el AA.HH. La Victoria». Las siglas conocidas y las iniciales (A.O.) se
 *  conservan en mayúsculas; el resto va en caja de oración por palabra. */
export function nombreLegibleProyecto(nombre: string): string {
  const palabras = nombre.trim().replace(/\s+/g, " ").split(" ");
  return palabras.map((palabra, i) => {
    // Sigla pegada al nombre: «AV.TÚPAC» -> «AV. Túpac»
    const pegada = palabra.match(/^(JR|AV|PSJE|PJE|PROL|PROLG)\.(.+)$/i);
    if (pegada && !/^\d/.test(pegada[2]))
      return `${pegada[1].toUpperCase()}. ${nombreLegibleProyecto(pegada[2])}`;
    const mayus = palabra.toUpperCase();
    if (SIGLAS_PROYECTO.has(mayus)) return mayus;
    if (/^([A-ZÁÉÍÓÚÑ]\.)+$/.test(mayus)) return mayus; // iniciales: A.O.
    if (/\d/.test(palabra)) return palabra; // JU-1087, 28, 340.00…
    const baja = palabra.toLowerCase();
    // Tras una sigla empieza el nombre propio: «AA. HH. La Victoria».
    const trasSigla = i > 0 && SIGLAS_PROYECTO.has(palabras[i - 1].toUpperCase());
    if (i > 0 && !trasSigla && PARTICULAS.has(baja)) return baja;
    return baja.charAt(0).toUpperCase() + baja.slice(1);
  }).join(" ");
}
