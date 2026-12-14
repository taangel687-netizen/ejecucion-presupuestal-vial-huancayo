import Link from "next/link";
import type { FilaMatriz, SegmentoSaldo } from "@/lib/agregaciones";
import { porcentaje, soles } from "@/lib/formato";

/** Marca «Corte del valle»: sección transversal del valle del Mantaro.
 *  Laderas escalonadas (andenes/estratos), fondo plano = vía y línea base
 *  presupuestal en ocre, meseta este más alta (Huaytapallana), muesca del
 *  río. Geometría ortogonal sobre retícula de 64; legible a 16 px.
 *  No reproduce escudos oficiales. */
export function Logo({ tamano = 46, claro = true }: { tamano?: number; claro?: boolean }) {
  const perfil = claro ? "#F2EAD9" : "#2A251F";
  const ocre = claro ? "#D9A441" : "#B5761B";
  const rio = claro ? "#7FA08F" : "#3E5C50";
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 64 64" role="img"
      aria-label="Corte del valle del Mantaro: laderas escalonadas y fondo de valle">
      <path d="M6 20 H16 V30 H24 V40 H40 V30 H48 V14 H58" fill="none"
        stroke={perfil} strokeWidth="5" strokeLinejoin="miter" strokeLinecap="square" />
      <rect x="21.5" y="37.5" width="21" height="5" fill={ocre} />
      <rect x="6" y="26.5" width="6.5" height="2.5" fill="#8A7F6A" />
      <rect x="51.5" y="20.5" width="6.5" height="2.5" fill="#8A7F6A" />
      <rect x="30" y="46" width="4" height="7" fill={rio} />
    </svg>
  );
}

/** Patrón firma: el perfil escalonado repetido. Decorativo. */
export function FranjaEstratos() {
  return (
    <svg className="franja-estratos" aria-hidden="true" preserveAspectRatio="none"
      viewBox="0 0 256 24">
      {[0, 64, 128, 192].map((x) => (
        <g key={x} transform={`translate(${x} -18) scale(1 0.66)`}>
          <path d="M6 20 H16 V30 H24 V40 H40 V30 H48 V14 H58" fill="none"
            stroke="#8A7F6A" strokeWidth="4" strokeLinejoin="miter" strokeLinecap="square" />
          <rect x="21.5" y="37.5" width="21" height="5" fill="#D9A441" />
        </g>
      ))}
    </svg>
  );
}

/** «De cada S/ 100»: rejilla 10×10; verde = devengado, teja tramado = saldo. */
export function Waffle100({ anio, pct, saldoMillones }: {
  anio: number; pct: number; saldoMillones: string;
}) {
  const llenas = Math.round(pct);
  return (
    <figure className="waffle">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <pattern id={`trama-saldo-${anio}`} width="4" height="4"
            patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="4" height="4" fill="#EAD9C8" />
            <rect width="1.6" height="4" fill="#A44A2A" />
          </pattern>
        </defs>
        {Array.from({ length: 100 }, (_, i) => (
          <rect key={i} x={(i % 10) * 10 + 0.7} y={Math.floor(i / 10) * 10 + 0.7}
            width="8.6" height="8.6"
            fill={i < llenas ? "#3E5C50" : `url(#trama-saldo-${anio})`} />
        ))}
      </svg>
      <figcaption>
        <span className="waffle-anio">{anio}</span>
        <span className="waffle-pct">{porcentaje(pct)}</span>
        <span className="waffle-nota">devengado · saldo {saldoMillones}</span>
      </figcaption>
    </figure>
  );
}

const TONOS_SALDO = ["#8A3B20", "#A44A2A", "#B5761B", "#C9A44C", "#8A7F6A", "#D8CFBB"];

/** Barra 100 % de concentración del saldo de un año (top 5 + resto). */
export function BarraConcentracion({ anio, segmentos, saldoTotal }: {
  anio: number; segmentos: SegmentoSaldo[]; saldoTotal: number;
}) {
  const resumen = segmentos.slice(0, 3)
    .map((s) => `${s.nombre} ${s.participacion.toFixed(1).replace(".", ",")} %`).join(", ");
  let x = 0;
  return (
    <div className="concentracion">
      <div className="concentracion-cab">
        <strong>{anio}</strong><span>saldo {soles(saldoTotal)}</span>
      </div>
      <svg viewBox="0 0 1000 56" className="concentracion-barra" role="img"
        aria-label={`Concentración del saldo ${anio}: ${resumen} del saldo anual`}>
        {segmentos.map((s, i) => {
          const w = s.participacion * 10; const x0 = x; x += w;
          return (
            <rect key={s.nombre} x={x0} y="2" width={Math.max(w - 2, 0)} height="52"
              fill={TONOS_SALDO[Math.min(i, TONOS_SALDO.length - 1)]}>
              <title>{s.nombre}: {soles(s.saldo)} ({s.participacion.toFixed(2).replace(".", ",")} %)</title>
            </rect>
          );
        })}
      </svg>
      <ul className="concentracion-leyenda">
        {segmentos.map((s, i) => (
          <li key={s.nombre}>
            <span className="muestra" aria-hidden="true"
              style={{ background: TONOS_SALDO[Math.min(i, TONOS_SALDO.length - 1)] }} />
            {s.nombre.startsWith("Otras") ? s.nombre :
              <Link href={`/?municipalidad=${encodeURIComponent(s.nombre)}&anio=${anio}#explorador`}>{s.nombre}</Link>}
            {" "}<strong>{s.participacion.toFixed(1).replace(".", ",")} %</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

function fondoCelda(pct: number): string {
  const t = Math.min(100, Math.max(0, pct)) / 100;
  const a = [244, 238, 227], b = [62, 92, 80];
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t * 0.82));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Mapa de calor municipalidad × año (tabla accesible). Sin registro y
 *  PIM = 0 se distinguen del 0 % ejecutado. */
export function MapaCalor({ filas }: { filas: FilaMatriz[] }) {
  const maxPim = Math.max(...filas.map((f) => f.total.pim), 1);
  return (
    <div className="envoltura-tabla">
      <table className="mapa-calor">
        <caption className="solo-lectores">
          Porcentaje de ejecución por municipalidad y año, 2023 a 2025.
          «s/r» significa sin registros elegibles ese año.
        </caption>
        <thead><tr>
          <th scope="col">Municipalidad</th>
          <th scope="col" className="num">2023</th>
          <th scope="col" className="num">2024</th>
          <th scope="col" className="num">2025</th>
          <th scope="col">PIM del periodo (escala)</th>
        </tr></thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.municipalidad} data-municipalidad={f.municipalidad}>
              <th scope="row">
                <Link href={`/?municipalidad=${encodeURIComponent(f.municipalidad)}#explorador`}>
                  {f.municipalidad}</Link>
              </th>
              {f.celdas.map((c) => c.estado === "con-dato" ? (
                <td key={c.anio} className="num celda-calor"
                  style={{ background: fondoCelda(c.agg.porcentaje!),
                    color: c.agg.porcentaje! > 72 ? "#F4EEE3" : "#2A251F" }}
                  title={`${f.municipalidad} ${c.anio}: PIM ${soles(c.agg.pim)}, devengado ${soles(c.agg.devengado)}, saldo ${soles(c.agg.saldo)}`}>
                  {porcentaje(c.agg.porcentaje)}
                </td>
              ) : (
                <td key={c.anio} className="num celda-sin-dato"
                  title={c.estado === "sin-registro"
                    ? `${f.municipalidad} ${c.anio}: sin registros elegibles`
                    : `${f.municipalidad} ${c.anio}: PIM = 0, porcentaje no aplicable`}>
                  {c.estado === "sin-registro" ? "s/r" : "PIM 0"}
                </td>
              ))}
              <td className="celda-escala">
                <span className="riel" aria-hidden="true">
                  <span style={{ width: `${Math.max(1.5, 100 * Math.sqrt(f.total.pim / maxPim))}%` }} />
                </span>
                <span className="escala-cifra">{soles(f.total.pim)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Slope chart «calma» v3: las 27 trayectorias van como fondo tenue sin
 *  etiquetas; protagonistas solo agregado, mediana y 4 casos extremos
 *  (menor 2025, segundo menor, mayor recuperación 2024→2025 y un 100 % con
 *  serie completa), con etiquetas des-solapadas por separación mínima.
 *  Años sin dato interrumpen la línea; nunca se interpola. */
export function SlopeChart({ filas, agregado, medianaSerie }: {
  filas: FilaMatriz[];
  agregado: { anio: number; porcentaje: number | null }[];
  medianaSerie: { anio: number; porcentaje: number | null }[];
}) {
  const W = 760, H = 470, izq = 52, der = 205, arr = 26, aba = 64;
  const x = (anio: number) => izq + ((anio - 2023) / 2) * (W - izq - der);
  const y = (pct: number) => arr + (1 - Math.min(100, Math.max(0, pct)) / 100) * (H - arr - aba);
  const tramos = (serie: { anio: number; porcentaje: number | null }[]) => {
    const out: string[] = []; let actual: string[] = [];
    for (const p of serie) {
      if (p.porcentaje === null) {
        if (actual.length > 1) out.push(actual.join(" "));
        actual = [];
      } else actual.push(`${x(p.anio)},${y(p.porcentaje)}`);
    }
    if (actual.length > 1) out.push(actual.join(" "));
    return out;
  };
  const serieDe = (f: FilaMatriz) => f.celdas.map((c) => ({
    anio: c.anio, porcentaje: c.estado === "con-dato" ? c.agg.porcentaje : null }));
  const pct = (f: FilaMatriz, i: number) =>
    f.celdas[i].estado === "con-dato" ? f.celdas[i].agg.porcentaje : null;
  const con2025 = filas.filter((f) => pct(f, 2) !== null)
    .sort((a, b) => pct(a, 2)! - pct(b, 2)!);
  const recuperacion = [...filas]
    .filter((f) => pct(f, 1) !== null && pct(f, 2) !== null)
    .sort((a, b) => (pct(b, 2)! - pct(b, 1)!) - (pct(a, 2)! - pct(a, 1)!))[0];
  const pleno = [...con2025].reverse()
    .find((f) => f.celdas.every((c) => c.estado === "con-dato"));
  const destacadas: FilaMatriz[] = [];
  for (const f of [con2025[0], con2025[1], recuperacion, pleno]) {
    if (f && !destacadas.includes(f)) destacadas.push(f);
  }
  const nombresDestacados = new Set(destacadas.map((f) => f.municipalidad));
  // Etiquetas derechas des-solapadas: separación mínima de 26 unidades
  // (≈26 px a ancho completo; en móvil el SVG escala y la proporción se
  // mantiene), con línea guía desde el punto 2025 hasta la etiqueta.
  const SEP = 26;
  const etiquetas = destacadas
    .map((f) => ({ f, pct2025: pct(f, 2)!, yPunto: y(pct(f, 2)!), yTexto: y(pct(f, 2)!) }))
    .sort((a, b) => a.yTexto - b.yTexto);
  for (let i = 1; i < etiquetas.length; i++) {
    if (etiquetas[i].yTexto < etiquetas[i - 1].yTexto + SEP) {
      etiquetas[i].yTexto = etiquetas[i - 1].yTexto + SEP;
    }
  }
  const exceso = etiquetas.length
    ? etiquetas[etiquetas.length - 1].yTexto - (H - aba) : 0;
  if (exceso > 0) for (const e of etiquetas) e.yTexto -= exceso;
  return (
    <svg className="grafico slope" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Trayectorias de ejecución 2023 a 2025. La línea ocre es el agregado de los 27 distritos y la punteada verde, la mediana municipal. Casos destacados en 2025: ${etiquetas.map((e) => `${e.f.municipalidad} ${porcentaje(e.pct2025)}`).join(", ")}. El resto de distritos va como fondo tenue; el detalle completo está en el mapa de calor.`}>
      {[0, 50, 100].map((v) => (
        <g key={v}>
          <line x1={izq} x2={W - der + 8} y1={y(v)} y2={y(v)} stroke="#D8CFBB" />
          <text x={izq - 8} y={y(v) + 5} textAnchor="end" fontSize="14" fill="#5C5344">{v} %</text>
        </g>
      ))}
      {[2023, 2024, 2025].map((a) => (
        <text key={a} x={x(a)} y={H - 34} textAnchor="middle" fontSize="15"
          fontWeight="700" fill="#2A251F">{a}</text>
      ))}
      {filas.filter((f) => !nombresDestacados.has(f.municipalidad)).map((f) => (
        <g key={f.municipalidad} data-municipalidad={f.municipalidad} className="slope-fondo">
          {tramos(serieDe(f)).map((pts, i) => (
            <polyline key={i} points={pts} fill="none" stroke="#C4B797"
              strokeWidth="1.1" opacity="0.45" />
          ))}
        </g>
      ))}
      {destacadas.map((f) => (
        <g key={f.municipalidad} data-municipalidad={f.municipalidad} className="slope-destacada">
          {tramos(serieDe(f)).map((pts, i) => (
            <polyline key={i} points={pts} fill="none" stroke="#8A7F6A" strokeWidth="2" />
          ))}
          {serieDe(f).filter((p) => p.porcentaje !== null).map((p) => (
            <circle key={p.anio} cx={x(p.anio)} cy={y(p.porcentaje!)} r="3.4" fill="#5C5344">
              <title>{f.municipalidad} {p.anio}: {porcentaje(p.porcentaje)}</title>
            </circle>
          ))}
        </g>
      ))}
      {tramos(medianaSerie).map((pts, i) => (
        <polyline key={`m${i}`} points={pts} fill="none" stroke="#3E5C50"
          strokeWidth="2.6" strokeDasharray="7 5" />
      ))}
      {tramos(agregado).map((pts, i) => (
        <polyline key={`a${i}`} points={pts} fill="none" stroke="#B5761B"
          strokeWidth="4.5" strokeLinejoin="miter" />
      ))}
      {etiquetas.map((e) => (
        <g key={e.f.municipalidad} className="slope-etiqueta" data-y={e.yTexto.toFixed(1)}>
          <line x1={x(2025) + 6} x2={x(2025) + 16} y1={e.yPunto} y2={e.yTexto}
            stroke="#8A7F6A" strokeWidth="1.2" />
          <text x={x(2025) + 20} y={e.yTexto + 5} fontSize="15" fill="#2A251F">
            {e.f.municipalidad} <tspan fontWeight="700">{porcentaje(e.pct2025)}</tspan>
          </text>
        </g>
      ))}
      <g fontSize="14">
        <line x1={izq} x2={izq + 28} y1={H - 10} y2={H - 10} stroke="#B5761B" strokeWidth="4.5" />
        <text x={izq + 34} y={H - 5} fill="#2A251F">Agregado 27 distritos</text>
        <line x1={izq + 215} x2={izq + 243} y1={H - 10} y2={H - 10}
          stroke="#3E5C50" strokeWidth="2.6" strokeDasharray="7 5" />
        <text x={izq + 249} y={H - 5} fill="#2A251F">Mediana municipal</text>
      </g>
    </svg>
  );
}

/** Sparkline de 3 puntos, escala fija 0–100. */
export function Sparkline({ serie, nombre }: {
  serie: { anio: number; porcentaje: number | null }[]; nombre: string;
}) {
  const W = 84, H = 30;
  const x = (anio: number) => 5 + ((anio - 2023) / 2) * (W - 10);
  const y = (pct: number) => 3 + (1 - Math.min(100, Math.max(0, pct)) / 100) * (H - 6);
  const puntos = serie.filter((p) => p.porcentaje !== null);
  return (
    <svg className="sparkline" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Ejecución de ${nombre}: ${serie.map((p) =>
        `${p.anio} ${p.porcentaje === null ? "sin dato" : porcentaje(p.porcentaje)}`).join(", ")}`}>
      <line x1="5" x2={W - 5} y1={y(50)} y2={y(50)} stroke="#D8CFBB" strokeDasharray="3 3" />
      {puntos.length > 1 && (
        <polyline points={puntos.map((p) => `${x(p.anio)},${y(p.porcentaje!)}`).join(" ")}
          fill="none" stroke="#3E5C50" strokeWidth="2" strokeLinejoin="miter" />)}
      {puntos.map((p) => (
        <circle key={p.anio} cx={x(p.anio)} cy={y(p.porcentaje!)} r="2.8" fill="#2A251F" />
      ))}
    </svg>
  );
}

/** Barra de ejecución en 10 muescas tipo mojón, no píldora. */
export function BarraSegmentada({ valor }: { valor: number | null }) {
  if (valor === null) return null;
  const llenas = Math.round(Math.min(100, Math.max(0, valor)) / 10);
  return (
    <span className="barra-segmentada" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={i < llenas ? "muesca llena" : "muesca"} />
      ))}
    </span>
  );
}
