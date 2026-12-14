import { test } from "node:test";
import assert from "node:assert/strict";
import { devengadoPorEscenario, escenariosDesdeSerie, simularMeta }
  from "../lib/escenarios";

// Serie agregada real 2023–2025 (ponderada): 53,36 / 51,27 / 78,92.
const REAL = [{ anio: 2023, porcentaje: 53.36 }, { anio: 2024, porcentaje: 51.27 },
  { anio: 2025, porcentaje: 78.92 }];

test("escenarios: banda desde volatilidad observada, serie real agregada", () => {
  const e = escenariosDesdeSerie(REAL)!;
  // v = (|51,27−53,36| + |78,92−51,27|) / 2 = (2,09 + 27,65) / 2 = 14,87 pp.
  assert.ok(Math.abs(e.variacionMedia - 14.87) < 0.01, `v ${e.variacionMedia}`);
  assert.ok(Math.abs(e.conservador - 64.05) < 0.01, `cons ${e.conservador}`);
  assert.equal(e.base, 78.92); // se repite 2025
  assert.ok(Math.abs(e.optimista - 93.79) < 0.01, `opt ${e.optimista}`);
  assert.ok(e.conservador < e.base && e.base < e.optimista);
});

test("escenarios: tendencia referencial OLS recortada, no predicción", () => {
  const e = escenariosDesdeSerie(REAL)!;
  // Pendiente OLS = (78,92−53,36)/2 = 12,78 pp/año; media 61,1833;
  // extrapolación 2026 = 61,1833 + 12,78×2 = 86,7433.
  assert.ok(Math.abs(e.pendiente - 12.78) < 0.01);
  assert.ok(Math.abs(e.tendenciaReferencial - 86.7433) < 0.01);
  const techo = escenariosDesdeSerie([{ anio: 2023, porcentaje: 90 },
    { anio: 2024, porcentaje: 95 }, { anio: 2025, porcentaje: 99 }])!;
  assert.equal(techo.tendenciaReferencial, 100); // recorte, nunca >100
  assert.equal(techo.optimista, 100);
});

test("escenarios: recorte a [0,100] y orden garantizado", () => {
  const e = escenariosDesdeSerie([{ anio: 2023, porcentaje: 2 },
    { anio: 2024, porcentaje: 1 }, { anio: 2025, porcentaje: 0 }])!;
  assert.equal(e.base, 0);
  assert.equal(e.conservador, 0);
  assert.ok(e.optimista >= e.base);
});

test("escenarios: menos de dos años con dato -> null (no inventar)", () => {
  assert.equal(escenariosDesdeSerie([{ anio: 2023, porcentaje: null },
    { anio: 2024, porcentaje: null }, { anio: 2025, porcentaje: 80 }]), null);
  assert.equal(escenariosDesdeSerie([]), null);
});

test("escenarios: ignora años sin PIM (null) y usa los demás", () => {
  const e = escenariosDesdeSerie([{ anio: 2023, porcentaje: null },
    { anio: 2024, porcentaje: 50 }, { anio: 2025, porcentaje: 70 }])!;
  assert.equal(e.serie.length, 2);
  assert.equal(e.variacionMedia, 20);
  assert.equal(e.conservador, 50);
  assert.equal(e.base, 70);
  assert.equal(e.optimista, 90);
});

test("simulador de meta: devengado necesario y saldo", () => {
  const s = simularMeta(10_000_000, 85);
  assert.equal(s.devengadoNecesario, 8_500_000);
  assert.equal(s.saldoResultante, 1_500_000);
  assert.equal(simularMeta(5_000_000, 100).saldoResultante, 0);
  assert.equal(simularMeta(-1, 50).pimSupuesto, 0); // PIM negativo se acota
  assert.equal(simularMeta(1_000_000, 140).metaPorcentaje, 100); // meta se recorta
});

test("devengado por escenario sobre PIM supuesto", () => {
  const e = escenariosDesdeSerie(REAL)!;
  const filas = devengadoPorEscenario(e, 100_000_000);
  assert.equal(filas.length, 3);
  // Base 78,92 % de S/ 100 M = S/ 78 920 000; conservador 64,05 % ≈ 64 050 000.
  assert.ok(Math.abs(filas[1].devengado - 78_920_000) < 1);
  assert.ok(Math.abs(filas[0].devengado - 64_050_000) < 1000);
  for (const f of filas) assert.ok(Math.abs(f.devengado + f.saldo - 100_000_000) < 1e-6);
});
