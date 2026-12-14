"use client";
import { useMemo, useState } from "react";
import { devengadoPorEscenario, escenariosDesdeSerie, simularMeta }
  from "@/lib/escenarios";
import { parsearMontoEsPE, porcentaje, porcentajeUnDecimal, soles } from "@/lib/formato";

export interface AmbitoEscenario {
  nombre: string;
  serie: { anio: number; porcentaje: number | null }[];
  pimUltimoAnio: number;
}

/** Gráfico de banda: puntos reales 2023–2025 sólidos; 2026 como abanico de
 *  escenarios (conservador–optimista), base y tendencia referencial punteada.
 *  Nunca una línea sólida que continúe como si fuera dato. */
function GraficoBanda({ ambito }: { ambito: AmbitoEscenario }) {
  const esc = escenariosDesdeSerie(ambito.serie);
  const W = 720, H = 340, izq = 46, der = 170, arr = 20, aba = 36;
  const x = (anio: number) => izq + ((anio - 2023) / 3) * (W - izq - der);
  const y = (pct: number) => arr + (1 - Math.min(100, Math.max(0, pct)) / 100) * (H - arr - aba);
  if (!esc) return (
    <div className="vacio"><strong>Sin escenarios para {ambito.nombre}</strong>
      Tiene menos de dos años con PIM mayor que cero en 2023–2025; con tan poca
      historia no se construye banda alguna.</div>
  );
  const ultimoPunto = esc.serie[esc.serie.length - 1];
  return (
    <svg className="grafico" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Serie real de ${ambito.nombre}: ${esc.serie.map((p) =>
        `${p.anio}, ${porcentaje(p.porcentaje)}`).join("; ")}. Escenarios 2026 ` +
        `desde la volatilidad observada (variación interanual media absoluta ` +
        `${esc.variacionMedia.toFixed(1).replace(".", ",")} puntos porcentuales): ` +
        `conservador ${porcentajeUnDecimal(esc.conservador)}, base ` +
        `${porcentajeUnDecimal(esc.base)} (se repite el último año), optimista ` +
        `${porcentajeUnDecimal(esc.optimista)} y tendencia referencial ` +
        `${porcentajeUnDecimal(esc.tendenciaReferencial)}. Son escenarios de ` +
        `referencia, no una predicción ni un intervalo de confianza.`}>
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v}>
          <line x1={izq} x2={W - der + 8} y1={y(v)} y2={y(v)} stroke="#D8CFBB" />
          <text x={izq - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#5C5344">{v} %</text>
        </g>
      ))}
      {[2023, 2024, 2025, 2026].map((a) => (
        <text key={a} x={x(a)} y={H - 12} textAnchor="middle" fontSize="13"
          fontWeight="700" fill={a === 2026 ? "#8A5A10" : "#2A251F"}>
          {a === 2026 ? "2026 · escenarios" : a}
        </text>
      ))}
      {/* abanico 2026 */}
      <polygon fill="#D9A441" opacity="0.28"
        points={`${x(ultimoPunto.anio)},${y(ultimoPunto.porcentaje)} ${x(2026)},${y(esc.optimista)} ${x(2026)},${y(esc.conservador)}`} />
      <line x1={x(ultimoPunto.anio)} y1={y(ultimoPunto.porcentaje)}
        x2={x(2026)} y2={y(esc.base)} stroke="#B5761B" strokeWidth="2.4"
        strokeDasharray="6 4" />
      <line x1={x(ultimoPunto.anio)} y1={y(ultimoPunto.porcentaje)}
        x2={x(2026)} y2={y(esc.tendenciaReferencial)} stroke="#3E5C50"
        strokeWidth="1.8" strokeDasharray="2 4" />
      {/* serie real */}
      <polyline fill="none" stroke="#2A251F" strokeWidth="3" strokeLinejoin="miter"
        points={esc.serie.map((p) => `${x(p.anio)},${y(p.porcentaje)}`).join(" ")} />
      {esc.serie.map((p) => (
        <g key={p.anio}>
          <circle cx={x(p.anio)} cy={y(p.porcentaje)} r="4.5" fill="#2A251F" />
          <text x={x(p.anio)} y={y(p.porcentaje) - 10} textAnchor="middle"
            fontSize="12.5" fontWeight="700" fill="#2A251F">{porcentaje(p.porcentaje)}</text>
        </g>
      ))}
      {[
        { nombre: "Optimista", valor: esc.optimista },
        { nombre: "Base: se repite 2025", valor: esc.base },
        { nombre: "Conservador", valor: esc.conservador },
        { nombre: "Tendencia referencial", valor: esc.tendenciaReferencial },
      ].map((m) => (
        <g key={m.nombre}>
          <circle cx={x(2026)} cy={y(m.valor)} r="4" fill="#B5761B" />
          <text x={x(2026) + 10} y={y(m.valor) + 4} fontSize="12.5" fill="#2A251F">
            {m.nombre} · {porcentajeUnDecimal(m.valor)}
          </text>
        </g>
      ))}
    </svg>
  );
}

export default function Simulador({ ambitos }: { ambitos: AmbitoEscenario[] }) {
  const [nombre, setNombre] = useState(ambitos[0].nombre);
  const ambito = ambitos.find((a) => a.nombre === nombre) ?? ambitos[0];
  const [pimTexto, setPimTexto] = useState("");
  const [meta, setMeta] = useState(85);
  const pimParseado = pimTexto.trim() === "" ? null : parsearMontoEsPE(pimTexto);
  const pimInvalido = pimTexto.trim() !== "" && pimParseado === null;
  const pimSupuesto = pimParseado === null ? ambito.pimUltimoAnio
    : Math.max(0, pimParseado);
  const esc = useMemo(() => escenariosDesdeSerie(ambito.serie), [ambito]);
  const sim = simularMeta(pimSupuesto, meta);
  return (
    <div className="herramienta">
      <div className="simulador-controles">
        <label>Ámbito
          <select value={nombre} onChange={(e) => { setNombre(e.target.value); setPimTexto(""); }}>
            {ambitos.map((a) => <option key={a.nombre} value={a.nombre}>{a.nombre}</option>)}
          </select>
        </label>
        <label>PIM 2026 supuesto (S/)
          <input inputMode="decimal" value={pimTexto}
            placeholder={String(Math.round(ambito.pimUltimoAnio))}
            onChange={(e) => setPimTexto(e.target.value)}
            aria-describedby="ayuda-pim" aria-invalid={pimInvalido || undefined} />
        </label>
        <label>Meta de ejecución: {meta} %
          <input type="range" min="0" max="100" step="1" value={meta}
            onChange={(e) => setMeta(Number(e.target.value))} />
        </label>
      </div>
      <p className="ambito" id="ayuda-pim">
        Si no escribe un PIM, se usa el PIM real de 2025 del ámbito
        ({soles(ambito.pimUltimoAnio)}) solo como supuesto de cálculo.
        Puede escribirlo en formato peruano, por ejemplo 1.000.000,50.
        {pimInvalido && (
          <strong role="alert"> No entendí ese monto; mientras tanto se usa
            el PIM real de 2025 como supuesto.</strong>)}
      </p>
      <GraficoBanda ambito={ambito} />
      {esc && (
        <>
          <p>
            Banda construida desde la volatilidad observada: la variación
            interanual media absoluta 2023–2025 fue de{" "}
            <strong>{esc.variacionMedia.toFixed(1).replace(".", ",")} puntos
            porcentuales</strong>. Conservador = 2025 − esa variación; base =
            se repite 2025; optimista = 2025 + esa variación (tope 100 %).
            La banda se muestra con un decimal: con tres observaciones, más
            decimales fingirían precisión. La tendencia referencial
            ({porcentajeUnDecimal(esc.tendenciaReferencial)})
            extrapola la recta de mínimos cuadrados y se muestra solo como
            referencia de dirección.
          </p>
          <div className="envoltura-tabla" tabIndex={0} role="region"
            aria-label="Devengado y saldo por escenario 2026 (tabla con desplazamiento horizontal)"><table>
            <caption className="solo-lectores">
              Devengado y saldo que implicaría cada escenario 2026 con el PIM supuesto
            </caption>
            <thead><tr><th scope="col">Escenario 2026</th>
              <th scope="col" className="num">% ejecución</th>
              <th scope="col" className="num">Devengado implicado</th>
              <th scope="col" className="num">Saldo resultante</th></tr></thead>
            <tbody>
              {devengadoPorEscenario(esc, pimSupuesto).map((f) => (
                <tr key={f.nombre}><td>{f.nombre}</td>
                  <td className="num">{porcentajeUnDecimal(f.porcentaje)}</td>
                  <td className="num">{soles(f.devengado)}</td>
                  <td className="num">{soles(f.saldo)}</td></tr>
              ))}
            </tbody>
          </table></div>
        </>
      )}
      <h3>Simulador de meta</h3>
      <p aria-live="polite">
        Para ejecutar el <strong>{meta} %</strong> de un PIM supuesto de{" "}
        <strong>{soles(pimSupuesto)}</strong> en {ambito.nombre} habría que
        devengar <strong>{soles(sim.devengadoNecesario)}</strong> y el saldo
        resultante sería <strong>{soles(sim.saldoResultante)}</strong>. Es
        aritmética condicional de planificación: no afirma que eso vaya a ocurrir.
      </p>
    </div>
  );
}
