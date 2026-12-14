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
    <svg width={tamano} height={tamano} viewBox="0 0 64 64"
      aria-hidden="true" focusable="false">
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

/** Tramos discretos del mapa de calor con contraste texto/fondo >= 4,5:1
 *  en TODOS los tramos (verificado con la fórmula WCAG de luminancia
 *  relativa; la interpolación continua anterior caía a 2,8–4,2:1 entre
 *  73 % y 100 % con texto claro). Tramos claros con texto basalto
 *  #2A251F: 13,15 / 11,75 / 10,55 / 8,89 : 1. Tramos oscuros con texto
 *  papel #F4EEE3: 6,38 / 8,37 / 10,59 : 1. El salto de luminancia entre
 *  70 % y 71 % es deliberado: ningún fondo intermedio admite texto
 *  oscuro ni claro a 4,5:1. */
export const TRAMOS_CALOR: { hasta: number; fondo: string; texto: string }[] = [
  { hasta: 25, fondo: "#F4EEE3", texto: "#2A251F" },
  { hasta: 40, fondo: "#DCE5D8", texto: "#2A251F" },
  { hasta: 55, fondo: "#CBDCC6", texto: "#2A251F" },
  { hasta: 70, fondo: "#B9CBB8", texto: "#2A251F" },
  { hasta: 85, fondo: "#3E5C50", texto: "#F4EEE3" },
  { hasta: 95, fondo: "#2F4A3F", texto: "#F4EEE3" },
  { hasta: 100, fondo: "#223A31", texto: "#F4EEE3" },
];
export function estiloCeldaCalor(pct: number): { background: string; color: string } {
  const t = TRAMOS_CALOR.find((x) => pct <= x.hasta) ?? TRAMOS_CALOR[TRAMOS_CALOR.length - 1];
  return { background: t.fondo, color: t.texto };
}

/** Mapa de calor municipalidad × año (tabla accesible). Sin registro y
 *  PIM = 0 se distinguen del 0 % ejecutado. */
export function MapaCalor({ filas }: { filas: FilaMatriz[] }) {
  const maxPim = Math.max(...filas.map((f) => f.total.pim), 1);
  return (
    <div className="envoltura-tabla" tabIndex={0} role="region"
      aria-label="Mapa de calor: porcentaje de ejecución por municipalidad y año (tabla con desplazamiento horizontal)">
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
                  style={estiloCeldaCalor(c.agg.porcentaje!)}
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

/** Barras simples por año (v5.2): dos barras horizontales por año,
 *  provincia (agregado) y municipalidad mediana, escala 0–100 y valor
 *  grande al final. Sin líneas cruzadas: se entiende en 5 segundos. */
export function BarrasAnio({ agregado, medianaSerie }: {
  agregado: { anio: number; porcentaje: number | null }[];
  medianaSerie: { anio: number; porcentaje: number | null; n?: number }[];
}) {
  const fila = (rotulo: string, pct: number | null, clase: string) => (
    <div className="barra-anio-fila">
      <span className="barra-anio-rotulo">{rotulo}</span>
      <span className="barra-anio-riel" aria-hidden="true">
        <span className={`barra-anio-relleno ${clase}`}
          style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }} />
      </span>
      <strong className="barra-anio-valor">{porcentaje(pct)}</strong>
    </div>
  );
  return (
    <div className="barras-anio" role="img"
      aria-label={`Ejecución por año. Provincia y municipalidad mediana: ${agregado.map((a, i) =>
        `${a.anio}, provincia ${porcentaje(a.porcentaje)}, mediana ${porcentaje(medianaSerie[i]?.porcentaje)}` +
        (medianaSerie[i]?.n ? ` (n = ${medianaSerie[i].n} municipalidades con PIM mayor que cero)` : "")).join("; ")}`}>
      {agregado.map((a, i) => (
        <div className="barra-anio-grupo" key={a.anio}>
          <div className="barra-anio-anio">{a.anio}</div>
          {fila("Provincia", a.porcentaje, "provincia")}
          {fila(`Municipalidad mediana${medianaSerie[i]?.n ? ` (n = ${medianaSerie[i].n})` : ""}`,
            medianaSerie[i]?.porcentaje ?? null, "mediana")}
        </div>
      ))}
      <p className="barras-anio-nota">
        La barra ocre es toda la provincia junta; la verde, el distrito del
        medio entre las municipalidades con PIM mayor que cero ese año
        (n = 23 en 2023, 27 en 2024 y 26 en 2025). La provincia va más baja
        porque unos pocos presupuestos grandes con saldo la arrastran.
      </p>
    </div>
  );
}

export interface CasoExtremo {
  nombre: string; pct: number; frase: string;
}

/** Cuatro casos extremos 2025 en filas simples con mini barra. */
export function CasosExtremos({ casos }: { casos: CasoExtremo[] }) {
  return (
    <div className="casos-extremos">
      <h3>Los extremos de 2025, en simple</h3>
      {casos.map((c) => (
        <article className="caso-extremo" key={c.nombre}>
          <div className="caso-cab">
            <Link href={`/?municipalidad=${encodeURIComponent(c.nombre)}&anio=2025#explorador`}>
              {c.nombre}</Link>
            <strong>{porcentaje(c.pct)}</strong>
          </div>
          <span className="barra-anio-riel" aria-hidden="true">
            <span className={`barra-anio-relleno ${c.pct >= 90 ? "mediana" : c.pct === 0 ? "cero" : "provincia"}`}
              style={{ width: `${Math.min(100, Math.max(0, c.pct))}%` }} />
          </span>
          <p>{c.frase}</p>
        </article>
      ))}
    </div>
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
