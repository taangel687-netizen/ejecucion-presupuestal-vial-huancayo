import { test } from "node:test";
import assert from "node:assert/strict";
import { parsear } from "../lib/parser-reglas";
import { MUNICIPALIDADES } from "../lib/catalogo";

test("catálogo: las 27 distritales de la base, sin la Provincial ni el distrito capital", () => {
  assert.equal(MUNICIPALIDADES.length, 27);
  assert.ok(MUNICIPALIDADES.some((m) => m.distrito === "Saño" && m.codigoEntidad === "301026"));
  assert.ok(!MUNICIPALIDADES.some((m) => /huancayo|provincial/i.test(m.distrito)));
  assert.equal(new Set(MUNICIPALIDADES.map((m) => m.codigoEntidad)).size, 27);
  assert.equal(new Set(MUNICIPALIDADES.map((m) => m.ubigeo)).size, 27);
});
for (const mun of MUNICIPALIDADES) {
  test(`municipalidad: ${mun.distrito} en 2024`, () => {
    const c = parsear(`¿Qué porcentaje ejecutó ${mun.distrito} en 2024?`);
    assert.equal(c.operacion, "Q01"); assert.equal(c.municipalidad, mun.distrito);
    assert.deepEqual(c.anios, [2024]); assert.equal(c.indicador, "porcentaje");
    assert.ok(c.confianza >= 0.8);
  });
}
test("alias: tambo, cajas, tunán, acobamba, con tildes", () => {
  assert.equal(parsear("cuánto devengó el tambo en 2023").municipalidad, "El Tambo");
  assert.equal(parsear("saldo de San Agustín de Cajas en 2025").municipalidad, "San Agustín");
  assert.equal(parsear("saldo de San Agustin en 2025").municipalidad, "San Agustín");
  assert.equal(parsear("PIM de San Jerónimo de Tunán 2024").municipalidad, "San Jerónimo de Tunán");
  assert.equal(parsear("devengado de Acobamba en 2024").municipalidad, "Santo Domingo de Acobamba");
  assert.equal(parsear("porcentaje de Huancán en 2024").municipalidad, "Huancán");
});
test("años 2023, 2024 y 2025", () => {
  for (const a of [2023, 2024, 2025])
    assert.deepEqual(parsear(`devengado de Sicaya en ${a}`).anios, [a]);
});
test("tipo de vía urbana/vecinal/ambas", () => {
  assert.equal(parsear("porcentaje de Pilcomayo en vías urbanas 2024").tipoVia, "urbana");
  assert.equal(parsear("saldo vecinal de Pilcomayo en 2024").tipoVia, "vecinal");
  assert.equal(parsear("compara vías urbanas y vecinales en 2025").operacion, "Q03");
});
test("comparación entre dos municipalidades", () => {
  const c = parsear("Compara Pilcomayo y El Tambo en porcentaje en 2024");
  assert.equal(c.operacion, "Q03"); assert.equal(c.municipalidad, "Pilcomayo");
  assert.equal(c.municipalidad2, "El Tambo");
});
test("ranking mayor/menor y top N", () => {
  const c = parsear("¿Qué municipalidades tuvieron mayor saldo en 2023?");
  assert.equal(c.operacion, "Q04"); assert.equal(c.orden, "desc"); assert.equal(c.indicador, "saldo");
  const d = parsear("top 3 de menor porcentaje en 2025");
  assert.equal(d.operacion, "Q04"); assert.equal(d.orden, "asc"); assert.equal(d.limite, 3);
});
test("serie, lista, conteo y CUI", () => {
  assert.equal(parsear("¿Cómo evolucionó el devengado vial entre 2023 y 2025?").operacion, "Q02");
  assert.equal(parsear("Proyectos viales de El Tambo en 2025").operacion, "Q06");
  assert.equal(parsear("¿Cuántas municipalidades tuvieron presupuesto vial en 2024?").operacion, "Q07");
  const c = parsear("Muéstrame el proyecto 9000001");
  assert.equal(c.operacion, "Q05"); assert.equal(c.cui, "9000001");
});
test("ambiguo: Huancayo a secas y falta de año -> Q08", () => {
  const a = parsear("¿Cuánto se ejecutó en Huancayo?");
  assert.equal(a.operacion, "Q08"); assert.match(a.aclaracion!, /provincia/);
  const b = parsear("¿Qué porcentaje ejecutó Pilcomayo?");
  assert.equal(b.operacion, "Q08"); assert.match(b.aclaracion!, /2023, 2024 o 2025/);
});
test("fuera de alcance: 2022, avance físico, motivos -> Q08 sin IA", () => {
  for (const p of ["¿Cuánto ejecutó Pilcomayo en 2022?",
                   "¿Cuál es el avance físico de la obra de Pilcomayo?",
                   "¿Por qué Pilcomayo ejecutó poco en 2024?",
                   "¿Cuánto se gastó en salud en 2024?"]) {
    const c = parsear(p); assert.equal(c.operacion, "Q08", p);
    assert.ok(c.confianza >= 0.8, p); assert.ok(c.aclaracion, p);
  }
});
test("indicadores PIA/PIM/devengado/saldo", () => {
  assert.equal(parsear("PIA de Sicaya en 2024").indicador, "pia");
  assert.equal(parsear("presupuesto modificado de Sicaya en 2024").indicador, "pim");
  assert.equal(parsear("cuánto devengó Sicaya en 2024").indicador, "devengado");
  assert.equal(parsear("saldo sin ejecutar de Sicaya en 2024").indicador, "saldo");
});

test("las 26 sin tildes; Saño con ñ (M1: «sano» a secas es ambiguo)", () => {
  const sinTildes = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  for (const mun of MUNICIPALIDADES.filter((m) => m.distrito !== "Saño")) {
    const c = parsear(`¿Qué porcentaje ejecutó ${sinTildes(mun.distrito)} en 2024?`);
    assert.equal(c.municipalidad, mun.distrito, mun.distrito);
  }
  assert.equal(parsear("porcentaje de Saño en 2024").municipalidad, "Saño");
  // «sano» sin contexto municipal/distrital no resuelve a Saño (M1)
  assert.equal(parsear("porcentaje de Sano en 2024").municipalidad, null);
  assert.equal(
    parsear("porcentaje de la municipalidad de Sano en 2024").municipalidad, "Saño");
});
test("Provincial de Huancayo: fuera de alcance explícito, sin cifra", () => {
  const c = parsear("¿Cuánto devengó la Municipalidad Provincial de Huancayo en proyectos viales en 2024?");
  assert.equal(c.operacion, "Q08"); assert.match(c.aclaracion!, /27 municipalidades distritales/);
});
test("matriz: variación, conteo de registros, comparación entre años, orden de tres", () => {
  const v = parsear("¿Cuánto varió el presupuesto vial distrital entre el PIA y el PIM en 2023?");
  assert.equal(v.operacion, "Q01"); assert.equal(v.indicador, "variacion");
  assert.equal(parsear("¿Cuántos registros año–municipalidad–CUI de vías urbanas hubo en 2024?").operacion, "Q07");
  const a = parsear("Compara el saldo por devengar de 2024 y 2025 en todo el ámbito distrital.");
  assert.equal(a.operacion, "Q02"); assert.deepEqual(a.anios, [2024, 2025]);
  const o = parsear("Ordena de mayor a menor porcentaje de ejecución en 2025 a Pilcomayo, Chilca y Sapallanga.");
  assert.equal(o.operacion, "Q03");
  assert.deepEqual(o.municipalidades, ["Pilcomayo", "Chilca", "Sapallanga"]);
  const m = parsear("¿Qué tipo de vía tuvo mayor porcentaje de ejecución en 2023, la urbana o la vecinal?");
  assert.equal(m.operacion, "Q03"); assert.equal(m.tipoVia, "ambas"); assert.equal(m.orden, "desc");
});
test("«proyectos viales» con indicador explícito es Q01, no lista Q06", () => {
  const c = parsear("¿Cuál fue el PIA total de los proyectos viales de las municipalidades distritales de Huancayo en 2023?");
  assert.equal(c.operacion, "Q01"); assert.equal(c.indicador, "pia");
});
