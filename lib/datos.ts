import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { municipalidadPorNombre, normalizar } from "./catalogo";
import type { Fila } from "./tipos";
import type { MetaDatos } from "./consultas";

/** Cargador de datos reales. Prioridad: Supabase (si hay variables) -> CSV
 *  real consolidado. Sin datos de relleno: si no hay base real, se lanza un
 *  error explícito en vez de mostrar cifras ficticias.
 *  El CSV por defecto es data/base_consolidada.csv, copia de
 *  ../../base-mef/base_consolidada.csv (salida del ETL; se actualiza con
 *  scripts/importar_base.py). Unidad: año×municipalidad×CUI. Columnas del
 *  ETL: anio,codigo_entidad,ubigeo,municipalidad,distrito,cui,proyecto,
 *  tipo_via,grupo_funcional,pia,pim,devengado,... (se aceptan alias). */
function parseCsv(texto: string): Record<string, string>[] {
  const filas: string[][] = []; let campo = "", fila: string[] = [], comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (comillas) { if (ch === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false; } else campo += ch; }
    else if (ch === '"') comillas = true;
    else if (ch === ",") { fila.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && texto[i + 1] === "\n") i++;
      fila.push(campo); campo = ""; if (fila.some((x) => x.trim())) filas.push(fila); fila = []; }
    else campo += ch;
  }
  if (campo || fila.length) { fila.push(campo); if (fila.some((x) => x.trim())) filas.push(fila); }
  const [cab, ...resto] = filas;
  const claves = cab.map((h) => normalizar(h).replace(/ /g, "_"));
  return resto.map((r) => Object.fromEntries(claves.map((k, i) => [k, (r[i] ?? "").trim()])));
}
const num = (v: string | undefined) => Number(String(v ?? "0").replace(/[S/\s]/g, "").replace(",", ".")) || 0;
function aFila(r: Record<string, string>): Fila | null {
  const anio = Number(r.anio ?? r.ano_eje ?? r.ano ?? r.year);
  const cui = String(r.cui ?? r.codigo_unico ?? r.producto_proyecto ?? "").trim();
  // Nombre canónico del catálogo de 27 (con tildes): la base viene en
  // mayúsculas sin tildes («HUANCAN», «SAN AGUSTIN», «STO. DOMINGO...»).
  const crudo = String(r.municipalidad ?? r.pliego_nombre ?? r.distrito ?? "").trim();
  const mun = municipalidadPorNombre(crudo)?.distrito;
  const grupo = String(r.grupo_funcional ?? "").trim();
  // El tipo de vía de la base manda (tipología de ficha / objeto vial). El
  // grupo funcional NO clasifica: hay urbanas con 0066/0010 y vecinales con
  // 0074. Solo si falta tipo_via se infiere del grupo.
  const tipoRaw = normalizar(r.tipo_via ?? "");
  const tipoVia = tipoRaw.startsWith("vecinal") ? "vecinal" as const
    : tipoRaw.startsWith("urbana") ? "urbana" as const
    : grupo === "0066" ? "vecinal" as const : "urbana" as const;
  if (![2023, 2024, 2025].includes(anio) || !cui || !mun) return null;
  return { anio, municipalidad: mun, cui,
    nombreProyecto: String(r.nombre_proyecto ?? r.proyecto ?? r.producto_proyecto_nombre ?? r.nombre ?? `CUI ${cui}`),
    tipoVia, grupoFuncional: grupo || (tipoVia === "urbana" ? "0074" : "0066"),
    pia: num(r.pia ?? r.monto_pia), pim: num(r.pim ?? r.monto_pim),
    devengado: num(r.devengado ?? r.monto_devengado_anual ?? r.monto_devengado) };
}
export function filasDesdeCsv(texto: string): Fila[] {
  return parseCsv(texto).map(aFila).filter((f): f is Fila => f !== null);
}

async function desdeSupabase(): Promise<Fila[] | null> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/vista_ejecucion?select=*&limit=10000`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(8000), next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const datos = (await res.json()) as Record<string, string>[];
    const filas = datos.map((r) => aFila(Object.fromEntries(
      Object.entries(r).map(([k, v]) => [k, String(v ?? "")])))).filter((f): f is Fila => f !== null);
    return filas.length ? filas : null;
  } catch { return null; }
}

const FUENTE_BASE = "MEF, dataset «Presupuesto y ejecución de gasto – Devengado mensual» y Banco de Inversiones, base consolidada del estudio";
let cache: { filas: Fila[]; meta: MetaDatos } | null = null;
export async function cargarDatos(): Promise<{ filas: Fila[]; meta: MetaDatos }> {
  if (cache) return cache;
  const supa = await desdeSupabase();
  if (supa) { cache = { filas: supa, meta: {
    fuente: `${FUENTE_BASE} en Supabase (${supa.length} registros año×municipalidad×CUI; ver Metodología)` } };
    return cache; }
  const candidatos = [process.env.DATA_CSV_PATH,
    join(process.cwd(), "data", "base_consolidada.csv"),
    join(process.cwd(), "..", "..", "base-mef", "base_consolidada.csv"),
    join(process.cwd(), "..", "base-mef", "base_consolidada.csv")].filter(Boolean) as string[];
  for (const ruta of candidatos) {
    if (existsSync(ruta)) { const texto = readFileSync(ruta, "utf8");
      const filas = filasDesdeCsv(texto);
      if (filas.length) { const sha = createHash("sha256").update(texto).digest("hex");
        cache = { filas, meta: {
          fuente: `${FUENTE_BASE} (base_consolidada.csv, ${filas.length} registros año×municipalidad×CUI, SHA-256 ${sha.slice(0, 12)}…; ver Metodología)` } };
        return cache; } }
  }
  throw new Error("No se encontró la base real (data/base_consolidada.csv). " +
    "Genérela con scripts/importar_base.py desde base-mef/; el prototipo no muestra cifras ficticias.");
}
