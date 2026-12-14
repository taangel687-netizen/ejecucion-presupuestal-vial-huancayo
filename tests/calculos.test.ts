import { test } from "node:test";
import assert from "node:assert/strict";
import { agregar, porcentajeEjecucion, saldo, variacion } from "../lib/calculos";
import { soles, porcentaje } from "../lib/formato";
import type { Fila } from "../lib/tipos";
const fila = (p: Partial<Fila>): Fila => ({ anio: 2024, municipalidad: "Pilcomayo",
  cui: "9000001", nombreProyecto: "EJEMPLO", tipoVia: "urbana", grupoFuncional: "0074",
  pia: 0, pim: 0, devengado: 0, ...p });

test("ponderación: % agregado pondera montos, no promedia porcentajes", () => {
  // A: 90/100=90% ; B: 100/1000=10% ; promedio simple=50% ; ponderado=190/1100=17,27%
  const a = agregar([fila({ cui: "1", pim: 100, devengado: 90 }),
                     fila({ cui: "2", pim: 1000, devengado: 100 })]);
  assert.ok(Math.abs(a.porcentaje! - 17.2727) < 0.001);
  assert.notEqual(Math.round(a.porcentaje!), 50);
});
test("PIM=0 -> porcentaje no aplicable (null)", () => {
  assert.equal(porcentajeEjecucion(0, 0), null);
  assert.equal(agregar([fila({ pim: 0, devengado: 0 })]).porcentaje, null);
  assert.match(porcentaje(null), /no aplicable/);
});
test("saldo y variación", () => {
  assert.equal(saldo(800000, 640000), 160000);
  assert.equal(saldo(100, 130), -30);
  assert.equal(variacion(800000, 500000), 300000);
  assert.equal(variacion(100, 250), -150);
});
test("formato peruano de montos y porcentaje", () => {
  assert.equal(soles(1234567.89), "S/ 1 234 567,89");
  assert.equal(soles(0), "S/ 0,00");
  assert.equal(porcentaje(77.54), "77,54 %"); // dos decimales (tolerancia 0,01 pp)
});
