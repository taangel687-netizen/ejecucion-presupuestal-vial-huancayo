import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ejecutar } from "../lib/consultas";
import { filasDesdeCsv } from "../lib/datos";
import { parsear } from "../lib/parser-reglas";
import { validarConsultaIA } from "../lib/esquema";
import { MUNICIPALIDADES } from "../lib/catalogo";
import { agregar, filtrar } from "../lib/calculos";
// Fixture sintético solo para pruebas unitarias; la app carga la base real.
const filas = filasDesdeCsv(readFileSync(new URL("./fixtures/ejemplo.csv", import.meta.url), "utf8"));
const meta = { fuente: "MEF, base consolidada del estudio (fixture de pruebas)" };
const resp = (p: string) => ejecutar(parsear(p), filas, meta, "reglas");

test("cargador CSV (fixture)", () => { assert.equal(filas.length, 12); assert.equal(filas[0].municipalidad, "Pilcomayo"); });
test("Q01 Pilcomayo 2024: (570000+50000)/(600000+200000)=77,50 % ponderado", () => {
  const r = resp("¿Qué porcentaje ejecutó Pilcomayo en 2024?");
  assert.match(r.texto, /77,50 %/);
  assert.ok(r.filtros && r.periodo && r.fuente && r.enlaceTablero); // trazabilidad
});
test("Q01 PIM=0 -> no aplicable", () => {
  assert.match(resp("porcentaje de Pilcomayo en vías vecinales en 2025").texto, /no aplicable/);
});
test("Q03 urbanas vs vecinales 2025 y Q04 ranking saldo 2023", () => {
  assert.match(resp("Compara vías urbanas y vecinales en 2025").texto, /Vías urbanas/);
  const r = resp("¿Qué municipalidades tuvieron mayor saldo en 2023?");
  assert.match(r.texto, /El Tambo/); // saldo 600 000, el mayor de 2023 en el ejemplo
});
test("Q05 CUI existente e inexistente", () => {
  assert.match(resp("Muéstrame el proyecto 9000001").texto, /EJEMPLO/);
  assert.match(resp("Muéstrame el proyecto 1234567").texto, /No encontré/);
});
test("Q07 conteo 2024", () => {
  // Ejemplo 2024: Pilcomayo, El Tambo, Sicaya con PIM>0; Huayucachi PIM=0
  assert.match(resp("¿Cuántas municipalidades tuvieron presupuesto vial en 2024?").texto, /3 municipalidad/);
});
test("validación JSON de IA: rechaza año/municipalidad/CUI inválidos", () => {
  const ok = { operacion: "Q01", anios: [2024], municipalidad: "Pilcomayo", tipo_via: null,
    indicador: "porcentaje", orden: null, limite: null, cui: null, confianza: 0.9, aclaracion: null };
  assert.ok(validarConsultaIA(ok));
  assert.equal(validarConsultaIA({ ...ok, anios: [2022] }), null);
  assert.equal(validarConsultaIA({ ...ok, municipalidad: "Narnia" }), null);
  assert.equal(validarConsultaIA({ ...ok, cui: "123" }), null);
  assert.equal(validarConsultaIA({ ...ok, limite: 99 }), null);
});

// ---- Datos reales por defecto (data/base_consolidada.csv) ----
const reales = filasDesdeCsv(readFileSync(new URL("../data/base_consolidada.csv", import.meta.url), "utf8"));
const metaReal = { fuente: "MEF, base consolidada del estudio (base_consolidada.csv)" };
const respReal = (p: string) => ejecutar(parsear(p), reales, metaReal, "reglas");

test("base real: 411 filas, 265 CUI, las 27 distritales canónicas del catálogo", () => {
  assert.equal(reales.length, 411);
  assert.equal(new Set(reales.map((f) => f.cui)).size, 265);
  assert.deepEqual([...new Set(reales.map((f) => f.municipalidad))].sort(),
    MUNICIPALIDADES.map((m) => m.distrito).sort());
});
test("base real: totales por año verificados (PIM/devengado/%)", () => {
  const esperado: Record<number, [number, number, string]> = {
    2023: [46898919, 25026540.72, "53,36 %"],
    2024: [87688697, 44959409.79, "51,27 %"],
    2025: [107190390, 84591927.06, "78,92 %"],
  };
  for (const [anio, [pim, dev, pct]] of Object.entries(esperado)) {
    const a = agregar(filtrar(reales, { anios: [Number(anio)] }));
    assert.equal(a.pim, pim, anio); assert.ok(Math.abs(a.devengado - dev) < 0.01, anio);
    assert.match(respReal(`¿Qué porcentaje de ejecución agregado hubo en ${anio}?`).texto,
      new RegExp(pct.replace("%", "\\%")), anio);
  }
  const total = agregar(reales);
  assert.equal(total.pim, 241778006);
  assert.ok(Math.abs(total.devengado - 154577877.57) < 0.01);
  assert.ok(Math.abs(total.saldo - 87200128.43) < 0.01);
});
test("base real: tipo de vía manda por tipología, no por grupo funcional", () => {
  assert.equal(reales.filter((f) => f.tipoVia === "urbana").length, 334);
  assert.equal(reales.filter((f) => f.tipoVia === "vecinal").length, 77);
  // Hay urbanas con grupo 0066: no deben contarse como vecinales.
  assert.ok(reales.some((f) => f.tipoVia === "urbana" && f.grupoFuncional === "0066"));
});
test("base real: Pilcomayo CUI 2468388, serie 1,13/97,16/89,59 %", () => {
  const r = respReal("¿En qué años aparece el CUI 2468388 y con qué devengado en cada año?");
  assert.match(r.texto, /S\/ 20 532,00/); assert.match(r.texto, /S\/ 809 367,95/);
  assert.match(r.texto, /S\/ 888 358,89/);
  const pcts = reales.filter((f) => f.cui === "2468388").sort((a, b) => a.anio - b.anio)
    .map((f) => agregar([f]).porcentaje!.toFixed(2));
  assert.deepEqual(pcts, ["1.13", "97.16", "89.59"]);
  // Con año explícito solo muestra ese año (matriz C15).
  const r23 = respReal("Muestra el PIA, el PIM y el devengado del proyecto con CUI 2468388 en 2023.");
  assert.match(r23.texto, /S\/ 1 821 532,00/); assert.doesNotMatch(r23.texto, /809 367/);
});
test("base real: sin registro se declara sin cifra (Sapallanga vecinal 2024)", () => {
  const r = respReal("¿Cuánto devengó la Municipalidad Distrital de Sapallanga en vías vecinales en 2024?");
  assert.match(r.texto, /No hay registros/); assert.doesNotMatch(r.texto, /S\//);
  assert.ok(r.filtros && r.periodo && r.unidad && r.fuente); // trazabilidad igual
});
