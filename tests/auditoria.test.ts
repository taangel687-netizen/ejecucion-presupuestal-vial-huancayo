import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { medianaMunicipalConN, rankingSaldo } from "../lib/agregaciones";
import { responderConcepto } from "../lib/conceptos";
import { guardarrailAlcance, resolverSeguimiento } from "../lib/contexto";
import { filasDesdeCsv } from "../lib/datos";
import { validarFiltrosPortada } from "../lib/filtros-portada";
import { nombreLegibleProyecto, parsearMontoEsPE } from "../lib/formato";
import { parsear } from "../lib/parser-reglas";
import { planLocal, componerRespuesta } from "../lib/razonamiento";
import { ejecutar } from "../lib/consultas";
import { TRAMOS_CALOR, estiloCeldaCalor } from "../app/componentes";
import type { Fila } from "../lib/tipos";

const reales = filasDesdeCsv(
  readFileSync(new URL("../data/base_consolidada.csv", import.meta.url), "utf8"));
const meta = { fuente: "MEF, base consolidada del estudio" };
const anterior = parsear("¿Qué porcentaje ejecutó Pilcomayo en 2024?");

// ---- A2: guardarraíles antes del seguimiento ----
test("A2: «¿y solo vecinales en 2022?» rechaza 2022 aunque haya contexto", () => {
  const g = guardarrailAlcance("¿y solo vecinales en 2022?");
  assert.ok(g); assert.equal(g.operacion, "Q08");
  assert.match(g.texto, /2022/);
  assert.equal(resolverSeguimiento("¿y solo vecinales en 2022?", anterior), null);
});
test("A2: avance físico, motivos, Provincial y temas ajenos no se cuelan", () => {
  for (const p of ["¿y el avance físico de la obra?",
                   "¿y por qué ejecutó tan poco?",
                   "¿y la Municipalidad Provincial?",
                   "¿y Pilcomayo y la Provincial en 2024?",
                   "¿y solo vecinales? ¿y una receta de arroz con huevo?"]) {
    assert.ok(guardarrailAlcance(p), p);
    assert.equal(resolverSeguimiento(p, anterior), null, p);
  }
});
test("A2: seguimientos legítimos no los bloquea el guardarraíl", () => {
  for (const p of ["¿y en 2025?", "¿y solo vecinales?", "¿y el saldo?",
                   "compáralo con Sicaya", "¿y todas?"])
    assert.equal(guardarrailAlcance(p), null, p);
});

// ---- A3: contexto compuesto ----
test("A3: seguimiento tras comparación conserva municipalidades y años", () => {
  const plan = planLocal("Compara Pilcomayo y Sicaya en 2024 y 2025")!;
  const seg = resolverSeguimiento("¿y solo vecinales?", null, plan.subconsultas)!;
  assert.equal(seg.consultas.length, 4);
  assert.ok(seg.consultas.every((c) => c.tipoVia === "vecinal"));
  assert.deepEqual([...new Set(seg.consultas.map((c) => c.municipalidad))].sort(),
    ["Pilcomayo", "Sicaya"]);
  assert.deepEqual([...new Set(seg.consultas.flatMap((c) => c.anios))].sort(),
    [2024, 2025]);
  const segAnio = resolverSeguimiento("¿y en 2025?", null, plan.subconsultas)!;
  assert.equal(segAnio.consultas.length, 2); // Pilcomayo y Sicaya, solo 2025
  assert.ok(segAnio.consultas.every((c) => c.anios[0] === 2025));
});
test("A3: cambiar de municipalidad tras comparar declara la limitación", () => {
  const plan = planLocal("Compara Pilcomayo y Sicaya en 2024 y 2025")!;
  const seg = resolverSeguimiento("¿y en El Tambo?", null, plan.subconsultas)!;
  assert.ok(seg.limitacion);
  assert.match(seg.limitacion!, /perdería esa comparación/);
  const agrega = resolverSeguimiento("compáralo con El Tambo", null,
    plan.subconsultas)!;
  assert.equal(agrega.consultas.length, 6); // 4 anteriores + El Tambo 2024/2025
});
test("A3: tabla compuesta con Año y Municipalidad por fila + plan completo", () => {
  const plan = planLocal("Compara Pilcomayo y Sicaya en 2024 y 2025")!;
  const sub = plan.subconsultas.map((c) => ejecutar(c, reales, meta, "reglas"));
  const r = componerRespuesta(sub, plan.pasos, "reglas", null);
  assert.deepEqual(r.tabla!.encabezados.slice(0, 2), ["Año", "Municipalidad"]);
  assert.equal(r.tabla!.filas.length, 4);
  assert.deepEqual(r.tabla!.filas.map((f) => `${f[1]} ${f[0]}`).sort(),
    ["Pilcomayo 2024", "Pilcomayo 2025", "Sicaya 2024", "Sicaya 2025"]);
  assert.equal(r.plan?.length, 4);
});

// ---- A4: filtros de portada contra el catálogo ----
test("A4: filtros inválidos producen aviso, nunca NaN ni ranking en cero", () => {
  assert.match(validarFiltrosPortada({ anio: "2022" }).errores.join(" "),
    /2022.*2023, 2024 y 2025/);
  assert.match(validarFiltrosPortada({ anio: "abc" }).errores.join(" "), /no es válido/);
  assert.match(validarFiltrosPortada({ municipalidad: "Provincial" }).errores.join(" "),
    /27/);
  assert.match(validarFiltrosPortada({ tipo: "rural" }).errores.join(" "), /urbana/);
  assert.match(validarFiltrosPortada({ cui: "123" }).errores.join(" "), /7 dígitos/);
  const ok = validarFiltrosPortada(
    { anio: "2024", municipalidad: "Pilcomayo", tipo: "vecinal", cui: "2468388" });
  assert.deepEqual(ok.errores, []);
  assert.equal(ok.anio, 2024); assert.equal(ok.municipalidad, "Pilcomayo");
});

// ---- A5: n dinámico de la mediana ----
test("A5: n de la mediana en la base real es 23 / 27 / 26", () => {
  assert.equal(medianaMunicipalConN(reales, 2023).n, 23);
  assert.equal(medianaMunicipalConN(reales, 2024).n, 27);
  assert.equal(medianaMunicipalConN(reales, 2025).n, 26);
  const r = responderConcepto(
    "¿por qué el agregado es menor que la mediana en 2023?", reales, meta)!;
  assert.match(r.texto, /n = 23 de las 27/);
  assert.doesNotMatch(r.texto, /ordenan las 27 por su porcentaje/);
});

// ---- M1: alias ambiguos sano/cajas ----
test("M1: «sano» y «cajas» exigen contexto municipal o distrital", () => {
  assert.equal(parsear("¿cuánto ejecutó Sano en 2024?").municipalidad, null);
  assert.equal(parsear("saldo de Cajas en 2025").municipalidad, null);
  assert.equal(parsear("¿cuánto ejecutó Saño en 2024?").municipalidad, "Saño");
  assert.equal(parsear("porcentaje de la municipalidad de Sano en 2024")
    .municipalidad, "Saño");
  assert.equal(parsear("saldo del distrito de Cajas en 2025").municipalidad,
    "San Agustín");
  assert.equal(parsear("saldo de San Agustín de Cajas en 2025").municipalidad,
    "San Agustín");
});

// ---- A6: contraste del mapa de calor ----
test("A6: todos los tramos del mapa de calor contrastan >= 4,5:1", () => {
  const luminancia = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [la, lb] = [luminancia(a), luminancia(b)];
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  for (const tramo of TRAMOS_CALOR)
    assert.ok(ratio(tramo.fondo, tramo.texto) >= 4.5,
      `${tramo.fondo}/${tramo.texto} = ${ratio(tramo.fondo, tramo.texto)}`);
  for (let pct = 0; pct <= 100; pct++) {
    const e = estiloCeldaCalor(pct);
    assert.ok(ratio(e.background, e.color) >= 4.5, `pct ${pct}`);
  }
});

// ---- M6: ranking sin registro explícito ----
test("M6: ranking marca «sin registro», no saldo S/ 0, y filtra por tipo", () => {
  const r2023 = rankingSaldo(reales, 2023);
  const sin = r2023.filter((r) => r.estado === "sin-registro");
  assert.deepEqual(sin.map((r) => r.municipalidad).sort(),
    ["Carhuacallanga", "Chacapampa", "Colca", "Cullhuas"]);
  assert.equal(r2023[r2023.length - 1].estado, "sin-registro"); // al final
  const vecinal = rankingSaldo(reales, 2025, { tipoVia: "vecinal" });
  assert.ok(vecinal.some((r) => r.estado === "sin-registro"));
});

// ---- M7: parseo es-PE ----
test("M7: parseo de monto en formato es-PE", () => {
  assert.equal(parsearMontoEsPE("1.000.000,50"), 1000000.5);
  assert.equal(parsearMontoEsPE("1 000 000,50"), 1000000.5);
  assert.equal(parsearMontoEsPE("S/ 2.500.000"), 2500000);
  assert.equal(parsearMontoEsPE("1000000.50"), 1000000.5);
  assert.equal(parsearMontoEsPE("abc"), null);
  assert.equal(parsearMontoEsPE("1.00.00,5"), null);
});

// ---- M8: siglas preservadas en nombres de proyecto ----
test("M8: nombre legible preserva siglas y nombres", () => {
  assert.equal(
    nombreLegibleProyecto("MEJORAMIENTO DEL JR. SUCRE EN EL AA. HH. LA VICTORIA"),
    "Mejoramiento del JR. Sucre en el AA. HH. La Victoria");
  assert.equal(
    nombreLegibleProyecto("MEJORAMIENTO DE LA AV.TÚPAC AMARU Y EL PSJE. S/N"),
    "Mejoramiento de la AV. Túpac Amaru y el PSJE. S/N");
  const fila: Fila = { anio: 2025, municipalidad: "Pilcomayo", cui: "2468388",
    nombreProyecto: "X", tipoVia: "urbana", grupoFuncional: "0010",
    pia: 0, pim: 1, devengado: 1 };
  assert.ok(fila.cui === "2468388");
});
