/** Corrida de la matriz de 30 casos (Instrumento C) contra el chat por
 *  reglas, SIN IA externa ni claves: parsear() + ejecutar() sobre la base
 *  real por defecto (data/base_consolidada.csv). Los valores de referencia
 *  vienen de scripts/referencia_matriz30.py (cálculo independiente desde
 *  base-mef/base_consolidada.csv). Escribe RESULTADOS-MATRIZ-30.md/.json.
 *  Uso: npm run matriz30 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { ejecutar } from "../lib/consultas";
import { filasDesdeCsv } from "../lib/datos";
import { soles } from "../lib/formato";
import { parsear } from "../lib/parser-reglas";

interface Caso { id: string; tipo: string; pregunta: string }
interface Chequeo { tipo: string; etiqueta: string; valor?: number | string | string[] }
const casos = (JSON.parse(readFileSync(new URL("../tests/casos-30.json", import.meta.url), "utf8")) as { casos: Caso[] }).casos;
const ref = JSON.parse(readFileSync(new URL("../tests/referencia-matriz-30.json", import.meta.url), "utf8")) as {
  filas: number; cui_unicos: number; municipalidades: number; sha256: string;
  casos: Record<string, Chequeo[]> };
const csvTexto = readFileSync(new URL("../data/base_consolidada.csv", import.meta.url), "utf8");
const shaApp = createHash("sha256").update(csvTexto).digest("hex");
const filas = filasDesdeCsv(csvTexto);
const meta = { fuente: "MEF, dataset «Presupuesto y ejecución de gasto – Devengado mensual» y Banco de Inversiones, " +
  `base consolidada del estudio (base_consolidada.csv, ${filas.length} registros año×municipalidad×CUI, SHA-256 ${shaApp.slice(0, 12)}…; ver Metodología)` };

const montosEn = (t: string) => [...t.matchAll(/(−|-|)S\/ ([\d ]+),(\d{2})/g)]
  .map((x) => (x[1] ? -1 : 1) * Number(`${x[2].replace(/ /g, "")}.${x[3]}`));
const pctsEn = (t: string) => [...t.matchAll(/(−|-|)(\d+),(\d{2}) %/g)]
  .map((x) => (x[1] ? -1 : 1) * Number(`${x[2]}.${x[3]}`));
const ppEn = (t: string) => [...t.matchAll(/(−|-|)(\d+),(\d{2}) puntos porcentuales/g)]
  .map((x) => (x[1] ? -1 : 1) * Number(`${x[2]}.${x[3]}`));
const cerca = (xs: number[], v: number, tol: number) => xs.some((x) => Math.abs(x - v) <= tol);

function verificar(ch: Chequeo, texto: string): boolean {
  switch (ch.tipo) {
    case "monto": return cerca(montosEn(texto), ch.valor as number, 0.01);
    case "porcentaje": return cerca(pctsEn(texto), ch.valor as number, 0.01);
    case "pp": return cerca(ppEn(texto), ch.valor as number, 0.01);
    case "conteo": return new RegExp(`\\b${ch.valor}\\b`).test(texto);
    case "texto": return texto.toLowerCase().includes(String(ch.valor).toLowerCase());
    case "sin_registro": return /no hay registros/i.test(texto) && !/S\//.test(texto);
    case "orden": {
      const pos = (ch.valor as string[]).map((n) => texto.indexOf(n));
      return pos.every((p) => p >= 0) && pos.every((p, i) => i === 0 || p > pos[i - 1]);
    }
    default: return false;
  }
}
const esperadoTexto = (ch: Chequeo): string => {
  if (ch.tipo === "monto") return `${ch.etiqueta}: ${soles(ch.valor as number)}`;
  if (ch.tipo === "porcentaje") return `${ch.etiqueta}: ${(ch.valor as number).toFixed(2).replace(".", ",")} %`;
  if (ch.tipo === "pp") return `${ch.etiqueta}: ${(ch.valor as number).toFixed(2).replace(".", ",")} pp`;
  if (ch.tipo === "orden") return `${ch.etiqueta}: ${(ch.valor as string[]).join(" > ")}`;
  if (ch.tipo === "sin_registro") return `${ch.etiqueta}: declarar sin registros, sin cifra`;
  return `${ch.etiqueta}: «${ch.valor}»`;
};

const resultados = casos.map((caso) => {
  const consulta = parsear(caso.pregunta);
  const r = ejecutar(consulta, filas, meta, consulta.operacion === "Q08" ? "aclaracion" : "reglas");
  const chequeos = ref.casos[caso.id].map((ch) => ({
    ...ch, esperado: esperadoTexto(ch), cumple: verificar(ch, r.texto) }));
  const esExcepcion = caso.tipo === "excepcion";
  const sinCifra = !/S\//.test(r.texto);
  const cumple = chequeos.every((c) => c.cumple) && (!esExcepcion || sinCifra);
  const conDatos = !esExcepcion && !chequeos.some((c) => c.tipo === "sin_registro");
  const trazabilidad = Boolean(r.filtros && r.periodo && r.unidad && r.fuente.includes("MEF"));
  return { id: caso.id, tipo: caso.tipo, pregunta: caso.pregunta,
    operacion: r.operacion, via: r.via, confianza: consulta.confianza,
    respuesta: r.texto, filtros: r.filtros, periodo: r.periodo,
    unidad: r.unidad, fuente: r.fuente, chequeos, cumple, conDatos, trazabilidad };
});

const cuant = resultados.filter((r) => r.tipo !== "excepcion");
const exc = resultados.filter((r) => r.tipo === "excepcion");
const conDatos = resultados.filter((r) => r.conDatos);
const nExact = cuant.filter((r) => r.cumple).length;
const nTraz = conDatos.filter((r) => r.trazabilidad).length;
const nExc = exc.filter((r) => r.cumple).length;
const pctTxt = (n: number, d: number) => `${(100 * n / d).toFixed(2).replace(".", ",")} %`;
const fecha = new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
const resumen = {
  fecha, base: "data/base_consolidada.csv (copia de base-mef/base_consolidada.csv)",
  filas: filas.length, sha256: shaApp, sha256_referencia: ref.sha256,
  misma_base: shaApp === ref.sha256,
  modelo_ia: "ninguno: parser por reglas, sin claves (Groq/Gemini no usados)",
  exactitud: { n: nExact, d: cuant.length, pct: 100 * nExact / cuant.length, umbral: 90 },
  trazabilidad: { n: nTraz, d: conDatos.length, pct: 100 * nTraz / conDatos.length, umbral: 100 },
  excepciones: { n: nExc, d: exc.length, pct: 100 * nExc / exc.length, umbral: 80 },
};
const esc = (s: string) => s.replace(/\|/g, "\\|");
const md = `# Resultados de la matriz de 30 casos (Instrumento C) — prototipo con datos reales

- **Fecha de la corrida:** ${fecha} (America/Lima)
- **Base:** \`data/base_consolidada.csv\`, copia byte a byte de \`base-mef/base_consolidada.csv\`
  (${filas.length} registros año×municipalidad×CUI, ${ref.cui_unicos} CUI únicos,
  ${ref.municipalidades} municipalidades distritales, 2023–2025).
  SHA-256 \`${shaApp}\` — idéntico al de la referencia independiente: ${resumen.misma_base ? "sí" : "NO"}.
- **Modelo de IA empleado:** ninguno. Corrida contra el chat por reglas
  (\`parsear\` + \`ejecutar\`), sin claves de Groq/Gemini/Supabase/Vercel.
- **Referencia:** calculada de forma independiente desde
  \`base-mef/base_consolidada.csv\` con \`scripts/referencia_matriz30.py\`
  (no importa código de la app) en \`tests/referencia-matriz-30.json\`.
  Tolerancias: S/ 0,01 en montos y 0,01 pp en porcentajes; el valor debe
  aparecer en el texto de la respuesta (no solo en la tabla).
- **Trazabilidad:** filtros, periodo, unidad y fuente presentes en la
  respuesta (la interfaz los muestra bajo cada respuesta). Denominador:
  respuestas con datos (C12 declara sin registros y también los muestra).

## Resumen (hipótesis específica 3)

| Dimensión | Resultado | % | Umbral | ¿Se alcanza? |
|---|---|---|---|---|
| Exactitud (C01–C24) | ${nExact}/${cuant.length} | ${pctTxt(nExact, cuant.length)} | ≥ 90 % | ${resumen.exactitud.pct >= 90 ? "Sí" : "No"} |
| Trazabilidad (respuestas con datos) | ${nTraz}/${conDatos.length} | ${pctTxt(nTraz, conDatos.length)} | 100 % | ${resumen.trazabilidad.pct >= 100 ? "Sí" : "No"} |
| Manejo de excepciones (C25–C30) | ${nExc}/${exc.length} | ${pctTxt(nExc, exc.length)} | ≥ 80 % | ${resumen.excepciones.pct >= 80 ? "Sí" : "No"} |

## Detalle por caso

| Caso | Pregunta | Referencia independiente | Respuesta obtenida (texto) | ¿Cumple? | Trazabilidad |
|---|---|---|---|---|---|
${resultados.map((r) => `| ${r.id} (${r.operacion}) | ${esc(r.pregunta)} | ${esc(r.chequeos.map((c) => c.esperado).join("; "))} | ${esc(r.respuesta)} | ${r.cumple ? "Sí" : "**No**"} | Filtros: ${esc(r.filtros)}. Periodo: ${r.periodo}. Unidad: ${r.unidad}. Fuente: ${esc(r.fuente)}. |`).join("\n")}

## Observaciones

${resultados.filter((r) => !r.cumple).length
  ? resultados.filter((r) => !r.cumple).map((r) =>
      `- ${r.id} NO cumple: ${r.chequeos.filter((c) => !c.cumple).map((c) => c.esperado).join("; ")}`).join("\n")
  : "- Sin fallos en esta corrida. C12 (Sapallanga, vías vecinales, 2024) no tiene registros en la base y la respuesta lo declara sin asignar cifra, conforme al criterio de la matriz."}
- Primera corrida contra la matriz exacta: 19/24 en exactitud. Fallos por
  defectos reales de interpretación, corregidos sin tocar la referencia:
  C01–C04 («PIA/PIM/devengado de los proyectos viales…») caían en la lista
  Q06 por la palabra «proyectos» pese a traer indicador explícito; C22
  respondía «vías vecinals» (plural mal formado). También se corrigieron
  antes de la corrida final: indicador variación PIM−PIA (C07), conteo de
  registros (C10), respeto del año en el detalle por CUI (C15), diferencia
  en comparaciones (C19/C21), variación en pp (C20), mayor entre tipos de
  vía (C22), comparación entre años (C23), orden de tres municipalidades
  sin truncar a dos (C24), Provincial explícita (C28) y aclaración que
  pide año, entidad e indicador (C29). Porcentaje con dos decimales para
  la tolerancia de 0,01 pp.
- Reproducir: \`npm run matriz30\` (regenera la referencia y este registro).
`;
writeFileSync(new URL("../RESULTADOS-MATRIZ-30.md", import.meta.url), md);
writeFileSync(new URL("../RESULTADOS-MATRIZ-30.json", import.meta.url),
  JSON.stringify({ resumen, resultados }, null, 2));
console.log(`Base app: ${filas.length} filas, SHA-256 ${shaApp.slice(0, 12)}… (referencia idéntica: ${resumen.misma_base})`);
for (const r of resultados) console.log(`${r.id} ${r.operacion} ${r.cumple ? "OK " : "FALLA"} ${r.respuesta.slice(0, 110)}`);
console.log(`Exactitud ${nExact}/${cuant.length} = ${pctTxt(nExact, cuant.length)} (umbral ≥90 %)`);
console.log(`Trazabilidad ${nTraz}/${conDatos.length} = ${pctTxt(nTraz, conDatos.length)} (umbral 100 %)`);
console.log(`Excepciones ${nExc}/${exc.length} = ${pctTxt(nExc, exc.length)} (umbral ≥80 %)`);
if (resumen.exactitud.pct < 90 || resumen.trazabilidad.pct < 100 || resumen.excepciones.pct < 80)
  process.exitCode = 1;
