import { test } from "node:test";
import assert from "node:assert/strict";
import { concentracionSaldo, matrizMunicipalidadAnio, mediana,
  medianaMunicipal, rankingSaldo } from "../lib/agregaciones";
import type { Fila } from "../lib/tipos";
const fila = (p: Partial<Fila>): Fila => ({ anio: 2024, municipalidad: "Pilcomayo",
  cui: "9000001", nombreProyecto: "EJEMPLO", tipoVia: "urbana",
  grupoFuncional: "0074", pia: 0, pim: 0, devengado: 0, ...p });

test("matriz: distingue sin registro, PIM=0 y con dato", () => {
  const m = matrizMunicipalidadAnio([
    fila({ anio: 2024, pim: 100, devengado: 80 }),
    fila({ anio: 2025, pim: 0, devengado: 0 })]);
  const c = m[0].celdas;
  assert.equal(c[0].estado, "sin-registro"); // 2023
  assert.equal(c[1].estado, "con-dato");
  assert.equal(c[1].agg.porcentaje, 80);
  assert.equal(c[2].estado, "sin-pim"); // 2025, nunca 0 %
  assert.equal(c[2].agg.porcentaje, null);
});

test("mediana y mediana municipal", () => {
  assert.equal(mediana([10, 30, 20]), 20);
  assert.equal(mediana([10, 20]), 15);
  assert.equal(mediana([]), null);
  const filas = [fila({ municipalidad: "A", pim: 100, devengado: 10 }),
    fila({ municipalidad: "B", pim: 100, devengado: 50 }),
    fila({ municipalidad: "C", pim: 100, devengado: 90 }),
    fila({ municipalidad: "D", pim: 0, devengado: 0 })];
  assert.equal(medianaMunicipal(filas, 2024), 50); // D sin PIM no entra
});

test("concentración del saldo: top + resto suma 100 %", () => {
  const filas = ["A", "B", "C", "D", "E", "F", "G"].map((mun, i) =>
    fila({ municipalidad: mun, cui: String(i), pim: 1000, devengado: i * 100 }));
  const { segmentos, saldoTotal, topParticipacion } = concentracionSaldo(filas, 2024, 5);
  assert.equal(saldoTotal, 7000 - 2100);
  assert.equal(segmentos.length, 6); // top 5 + otras 2
  assert.ok(Math.abs(segmentos.reduce((s, x) => s + x.participacion, 0) - 100) < 1e-9);
  assert.ok(topParticipacion > 80);
  assert.equal(segmentos[0].nombre, "A"); // mayor saldo primero
});

test("ranking por saldo descendente con serie", () => {
  const r = rankingSaldo([fila({ municipalidad: "A", pim: 100, devengado: 90 }),
    fila({ municipalidad: "B", pim: 100, devengado: 10 })], 2024);
  assert.equal(r[0].municipalidad, "B");
  assert.equal(r[0].agg.saldo, 90);
  assert.equal(r[0].serie.length, 3);
});
