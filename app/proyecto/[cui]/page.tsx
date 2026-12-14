import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { agregar, filtrar } from "@/lib/calculos";
import { cargarDatos } from "@/lib/datos";
import { nombreLegibleProyecto, porcentaje, soles } from "@/lib/formato";
import { BarraSegmentada } from "../../componentes";
// Fichas prerenderizadas para los CUI de la base y dynamicParams=false:
// un CUI inexistente es un 404 real en el enrutador, no un soft-404 200
// tras el streaming (notFound() en la página llegaba tarde para el estado
// HTTP). La base es la consolidada del estudio; actualizarla ya exige
// redeploy del CSV/Supabase, así que prerenderizar no pierde frescura útil.
export const dynamicParams = false;
export async function generateStaticParams() {
  const { filas } = await cargarDatos();
  return [...new Set(filas.map((f) => f.cui))].map((cui) => ({ cui }));
}

const cajaOracion = nombreLegibleProyecto;

/** Metadatos desde el ÚLTIMO ejercicio con registro del proyecto. */
export async function generateMetadata({ params }:
    { params: Promise<{ cui: string }> }): Promise<Metadata> {
  const { cui } = await params;
  const { filas } = await cargarDatos();
  const delCui = filas.filter((f) => f.cui === cui)
    .sort((a, b) => a.anio - b.anio);
  // notFound() también aquí, antes de renderizar: si solo se llama en la
  // página tras el streaming del layout, Next responde 200 (soft 404).
  if (!delCui.length) notFound();
  const ultimo = delCui[delCui.length - 1];
  const agg = agregar([ultimo]);
  return {
    title: `CUI ${cui} · ${ultimo.municipalidad} ${ultimo.anio} — Observatorio vial de Huancayo`,
    description: `${cajaOracion(ultimo.nombreProyecto)} En ${ultimo.anio} ` +
      `ejecutó ${porcentaje(agg.porcentaje)} de un PIM de ${soles(agg.pim)} ` +
      `(saldo ${soles(agg.saldo)}), Municipalidad Distrital de ` +
      `${ultimo.municipalidad}, vías ${ultimo.tipoVia}s. Datos MEF 2023–2025.`,
  };
}

/** Barras pareadas PIM (riel) vs. devengado (verde) por año; el tramo no
 *  cubierto es el saldo. Años sin registro se muestran como hueco. */
function BarrasPareadas({ serie }: {
  serie: { anio: number; pim: number; devengado: number }[];
}) {
  const max = Math.max(...serie.map((s) => s.pim), 1);
  return (
    <div>
      {serie.map((s) => (
        <div key={s.anio} style={{ marginBottom: ".9rem" }}>
          <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap",
            fontVariantNumeric: "tabular-nums" }}>
            <strong style={{ fontFamily: "var(--fuente-titular)" }}>{s.anio}</strong>
            <span>PIM {soles(s.pim)}</span>
            <span>Devengado {soles(s.devengado)}</span>
            <span>{s.pim > 0 ? porcentaje((100 * s.devengado) / s.pim)
              : "sin PIM: porcentaje no aplicable"}</span>
          </div>
          <svg viewBox="0 0 1000 30" className="grafico" role="img"
            aria-label={`${s.anio}: PIM ${soles(s.pim)}, devengado ${soles(s.devengado)}, saldo ${soles(s.pim - s.devengado)}`}>
            <rect x="0" y="4" width={1000 * s.pim / max} height="22" fill="#E4DAC4" />
            <rect x="0" y="4" width={1000 * Math.min(s.devengado, s.pim) / max}
              height="22" fill="#3E5C50" />
          </svg>
        </div>
      ))}
      <p className="leyenda-waffle">
        <span className="muestra devengado" aria-hidden="true" />Devengado.{" "}
        <span className="muestra" aria-hidden="true" style={{ background: "#E4DAC4" }} />
        Resto del PIM = saldo por devengar del ejercicio.
      </p>
    </div>
  );
}

export default async function Proyecto({ params }: { params: Promise<{ cui: string }> }) {
  const { cui } = await params;
  const { filas, meta } = await cargarDatos();
  const delCui = filas.filter((f) => f.cui === cui).sort((a, b) => a.anio - b.anio);
  if (!delCui.length) notFound();
  const p = delCui[delCui.length - 1]; // ficha según el último ejercicio
  const total = agregar(delCui);
  const ultimo = delCui[delCui.length - 1];
  const aggUltimo = agregar([ultimo]);
  const saldoAnio = agregar(filtrar(filas, { anios: [ultimo.anio] })).saldo;
  const participacion = saldoAnio > 0 ? (100 * aggUltimo.saldo) / saldoAnio : 0;
  const rankingAnio = filas.filter((f) => f.anio === ultimo.anio)
    .map((f) => ({ cui: f.cui, saldo: f.pim - f.devengado }))
    .sort((x, y) => y.saldo - x.saldo);
  const puesto = rankingAnio.findIndex((r) => r.cui === cui) + 1;
  return (<>
    <p className="migas"><Link href="/">Observatorio</Link> / Proyecto CUI {cui}</p>
    <div className="intro">
      <p className="antetitulo">Ficha de proyecto · CUI {cui}</p>
      <h1 style={{ maxWidth: "34ch", fontSize: "1.8rem" }}>{cajaOracion(p.nombreProyecto)}</h1>
      <p className="ficha">
        <span>Municipalidad: <strong>Distrital de {p.municipalidad}</strong></span>
        <span>Tipo de vía: <span className={`etiqueta ${p.tipoVia}`}>{p.tipoVia}</span></span>
        <span>Grupo funcional: <strong>{p.grupoFuncional}</strong></span>
        <span>Ejercicios con registro: <strong>{delCui.map((f) => f.anio).join(", ")}</strong></span>
      </p>
      <p className="veredicto">
        En {ultimo.anio} ejecutó <strong>{porcentaje(aggUltimo.porcentaje)}</strong> de
        su PIM y dejó un saldo de <strong>{soles(aggUltimo.saldo)}</strong>
        {aggUltimo.saldo > 0 && <>: es el registro n.º {puesto} por saldo entre
          los {rankingAnio.length} de ese año y representa el{" "}
          {participacion.toFixed(2).replace(".", ",")} % del saldo anual de las
          27 municipalidades</>}.
      </p>
    </div>

    <div className="resumen-cifras" aria-label="Suma de ejercicios 2023 a 2025">
      <div className="destacada"><div className="rotulo">% ejecución, suma 2023–2025</div>
        <div className="cifra">{porcentaje(total.porcentaje)}</div>
        <div className="nota">Devengado ÷ PIM de los ejercicios con registro</div></div>
      <div><div className="rotulo">PIM acumulado</div>
        <div className="cifra">{soles(total.pim)}</div></div>
      <div><div className="rotulo">Devengado acumulado</div>
        <div className="cifra">{soles(total.devengado)}</div></div>
      <div><div className="rotulo">Saldo acumulado</div>
        <div className="cifra">{soles(total.saldo)}</div></div>
      <div><div className="rotulo">PIA acumulado</div>
        <div className="cifra">{soles(total.pia)}</div></div>
      <div><div className="rotulo">Variación PIM − PIA</div>
        <div className="cifra">{soles(total.variacion)}</div></div>
    </div>
    <p className="ambito">La suma de ejercicios no es el costo total del proyecto:
      es lo presupuestado y devengado en los pliegos de 2023–2025.</p>

    <section className="historia">
      <p className="pregunta">¿Cómo se movió año a año?</p>
      <h2>PIM contra devengado, ejercicio por ejercicio</h2>
      <BarrasPareadas serie={delCui.map((f) => ({ anio: f.anio, pim: f.pim,
        devengado: f.devengado }))} />
      <div className="envoltura-tabla" tabIndex={0} role="region"
        aria-label={`Serie anual del proyecto CUI ${cui} (tabla con desplazamiento horizontal)`}><table>
        <caption className="solo-lectores">Serie anual del proyecto CUI {cui}</caption>
        <thead><tr><th scope="col">Año</th>
          <th scope="col" className="num">PIA</th><th scope="col" className="num">PIM</th>
          <th scope="col" className="num">Devengado</th>
          <th scope="col" className="num">% ejecución</th>
          <th scope="col" className="num">Saldo</th>
          <th scope="col" className="num">Variación PIM−PIA</th></tr></thead>
        <tbody>{delCui.map((f) => { const a = agregar([f]); return (
          <tr key={f.anio}><td>{f.anio}</td><td className="num">{soles(a.pia)}</td>
            <td className="num">{soles(a.pim)}</td>
            <td className="num">{soles(a.devengado)}</td>
            <td className="num">{porcentaje(a.porcentaje)}
              <BarraSegmentada valor={a.porcentaje} /></td>
            <td className="num">{soles(a.saldo)}</td>
            <td className="num">{soles(a.variacion)}</td></tr>); })}</tbody>
        <tfoot><tr><td>Suma 2023–2025</td><td className="num">{soles(total.pia)}</td>
          <td className="num">{soles(total.pim)}</td>
          <td className="num">{soles(total.devengado)}</td>
          <td className="num">{porcentaje(total.porcentaje)}</td>
          <td className="num">{soles(total.saldo)}</td>
          <td className="num">{soles(total.variacion)}</td></tr></tfoot>
      </table></div>
      <details className="cifras-exactas">
        <summary>Nombre oficial tal como figura en la base</summary>
        <p style={{ fontFamily: "var(--fuente-mono)", fontSize: ".88rem" }}>
          {p.nombreProyecto}</p>
      </details>
      <p className="fuente">Fuente: {meta.fuente}. Unidad: soles corrientes.
        Ficha de inversión: buscar el CUI {cui} en el Banco de Inversiones (Invierte.pe).</p>
      <p><Link href="/">Volver al observatorio</Link> ·{" "}
        <Link href={`/?municipalidad=${encodeURIComponent(p.municipalidad)}#explorador`}>
          Ver {p.municipalidad} en el explorador</Link></p>
    </section>
  </>);
}
