import { test } from "node:test";
import assert from "node:assert/strict";
import { responderConcepto } from "../lib/conceptos";
import { resolverSeguimiento, sanitizarConsulta } from "../lib/contexto";
import { ejecutar } from "../lib/consultas";
import { parsear } from "../lib/parser-reglas";
import { componerRespuesta, esAnalitica, extraerNumeros, planLocal,
  validarPlan, validarRedaccion } from "../lib/razonamiento";
import type { Fila } from "../lib/tipos";

const anterior = parsear("¿Qué porcentaje ejecutó Pilcomayo en 2024?");

test("seguimiento: ¿y en 2025? cambia solo el año", () => {
  const r = resolverSeguimiento("¿y en 2025?", anterior)!;
  assert.deepEqual(r.consulta.anios, [2025]);
  assert.equal(r.consulta.municipalidad, "Pilcomayo");
  assert.match(r.paso, /cambiando el año a 2025/);
});
test("seguimiento: ¿y solo vecinales? limita el tipo de vía", () => {
  const r = resolverSeguimiento("¿y solo vecinales?", anterior)!;
  assert.equal(r.consulta.tipoVia, "vecinal");
  assert.deepEqual(r.consulta.anios, [2024]);
});
test("seguimiento: compáralo con Sicaya -> Q03 con ambas", () => {
  const r = resolverSeguimiento("compáralo con Sicaya", anterior)!;
  assert.equal(r.consulta.operacion, "Q03");
  assert.equal(r.consulta.municipalidad, "Pilcomayo");
  assert.equal(r.consulta.municipalidad2, "Sicaya");
});
test("seguimiento: ¿y el saldo? cambia el indicador; sin anterior no resuelve", () => {
  assert.equal(resolverSeguimiento("¿y el saldo?", anterior)!.consulta.indicador, "saldo");
  assert.equal(resolverSeguimiento("¿y en 2025?", null), null);
  assert.equal(resolverSeguimiento(
    "¿Qué porcentaje ejecutó Sicaya en vías urbanas en 2023?", anterior), null);
});
test("consulta del cliente se sanea contra el catálogo", () => {
  assert.equal(sanitizarConsulta({ operacion: "Q01", anios: [2024],
    municipalidad: "Provincial" }), null);
  assert.equal(sanitizarConsulta({ operacion: "Q01", anios: [1999],
    municipalidad: "Pilcomayo" })!.anios.length, 0);
});

const filas: Fila[] = [
  { anio: 2024, municipalidad: "Pilcomayo", cui: "2468388", nombreProyecto: "X",
    tipoVia: "urbana", grupoFuncional: "0010", pia: 100, pim: 1000, devengado: 800 },
  { anio: 2025, municipalidad: "Pilcomayo", cui: "2468388", nombreProyecto: "X",
    tipoVia: "urbana", grupoFuncional: "0010", pia: 100, pim: 1000, devengado: 500 },
  { anio: 2025, municipalidad: "Sicaya", cui: "2000001", nombreProyecto: "Y",
    tipoVia: "urbana", grupoFuncional: "0074", pia: 10, pim: 100, devengado: 100 },
  { anio: 2025, municipalidad: "Chilca", cui: "2000002", nombreProyecto: "Z",
    tipoVia: "urbana", grupoFuncional: "0074", pia: 10, pim: 100, devengado: 90 },
];
test("concepto PIM con ejemplo calculado", () => {
  const r = responderConcepto("¿qué es el PIM?", filas, { fuente: "MEF" })!;
  assert.match(r.texto, /Presupuesto Institucional Modificado/);
  assert.match(r.texto, /80,00 %/); // 800/1000 Pilcomayo 2024
});
test("concepto agregado vs mediana explica la ponderación con cifras", () => {
  const r = responderConcepto(
    "¿por qué el agregado es menor que la mediana en 2025?", filas, { fuente: "MEF" })!;
  assert.match(r.texto, /57,50 %/); // (500+100+90)/1200
  assert.match(r.texto, /90,00 %/); // mediana de 50, 100, 90
  assert.match(r.texto, /pesan más/);
});

test("validación numérica: acepta cifras de los resultados, rechaza inventadas", () => {
  const resultados = "Pilcomayo ejecutó 80,97 % en 2024, devengado S/ 10 700 776,28 de PIM S/ 13 216 223,00.";
  assert.ok(validarRedaccion(
    "En 2024 Pilcomayo ejecutó 80,97 %: devengó S/ 10 700 776,28 de un PIM de S/ 13 216 223,00, un nivel alto.", resultados));
  assert.ok(!validarRedaccion(
    "En 2024 Pilcomayo ejecutó 85,50 %, un nivel alto según la base del observatorio.", resultados));
  assert.ok(!validarRedaccion(
    "Pilcomayo ejecutó 80,97 % y creció 12,30 puntos frente al año anterior, según la base.", resultados));
  assert.deepEqual(extraerNumeros("S/ 1 234 567,89 y 80,97 %"), [1234567.89, 80.97]);
});

test("redacción: negativas, sin cifras y genéricas se rechazan (bug v5)", () => {
  const resultados = "Pilcomayo 80,97 % en 2024 y 84,74 % en 2025; Sicaya 37,47 % en 2024.";
  // Texto exacto que Groq devolvió en producción y reemplazó la plantilla
  assert.ok(!validarRedaccion(
    "Lo siento, solo puedo proporcionar explicaciones sobre los resultados del presupuesto vial de Huancayo.", resultados));
  assert.ok(!validarRedaccion(
    "No puedo responder eso, pero Pilcomayo ejecutó 80,97 % en 2024 según los datos del observatorio.", resultados));
  assert.ok(!validarRedaccion(
    "Los resultados muestran diferencias importantes entre ambos distritos durante el periodo analizado en la provincia.", resultados));
  assert.ok(!validarRedaccion("Pilcomayo ejecutó 80,97 %.", resultados)); // demasiado corta
  assert.ok(validarRedaccion(
    "Pilcomayo ejecutó 80,97 % en 2024 y 84,74 % en 2025, muy por encima de Sicaya, que llegó a 37,47 % en 2024.", resultados));
});

const subMock = (over: object = {}) => ({ operacion: "Q01", anios: [2024],
  municipalidad: "Pilcomayo", tipo_via: null, indicador: "porcentaje",
  orden: null, limite: null, cui: null, confianza: 0.9, aclaracion: null, ...over });
test("plan compuesto con mock de Groq: válido e inválido", () => {
  const plan = validarPlan({ subconsultas: [subMock(),
    subMock({ anios: [2025] }), subMock({ municipalidad: "Sicaya" })],
    pasos: ["Consulté Pilcomayo en dos años.", "Luego comparé con Sicaya."] })!;
  assert.equal(plan.subconsultas.length, 3);
  assert.equal(plan.pasos.length, 2);
  assert.equal(validarPlan({ subconsultas: [subMock()] }), null); // mínimo 2
  assert.equal(validarPlan({ subconsultas: [subMock(),
    subMock({ municipalidad: "Provincial" })] }), null);
  assert.equal(validarPlan({ subconsultas: [subMock(),
    subMock({ operacion: "Q08" })] }), null);
});
test("plan local: dos municipalidades en dos años = 4 subconsultas", () => {
  const p = "Compara Pilcomayo y Sicaya en 2024 y 2025";
  assert.ok(esAnalitica(p));
  const plan = planLocal(p)!;
  assert.equal(plan.subconsultas.length, 4);
  const sub = plan.subconsultas.map((c) => ejecutar(c, filas, { fuente: "MEF" }, "reglas"));
  const r = componerRespuesta(sub, plan.pasos, "reglas", null);
  assert.match(r.texto, /80,00 %/); assert.equal(r.razonamiento?.length, 2);
  assert.ok((r.tabla?.filas.length ?? 0) >= 3); // tabla de todas las subconsultas
  // Redacción con cifra inventada se descarta y queda la plantilla
  const r2 = componerRespuesta(sub, plan.pasos, "groq",
    "Pilcomayo ejecutó 99,99 % en 2024, claramente el mejor distrito del ámbito provincial.");
  assert.doesNotMatch(r2.texto, /99,99/);
});
test("qué distritos explican el saldo: ranking + total", () => {
  const plan = planLocal("¿Qué distritos explican el saldo de 2025?")!;
  assert.equal(plan.subconsultas[0].operacion, "Q04");
  assert.equal(plan.subconsultas[1].indicador, "saldo");
});
