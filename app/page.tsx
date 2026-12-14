import Link from "next/link";
import { ANIOS, concentracionSaldo, matrizMunicipalidadAnio,
  medianaMunicipal, municipalidadesDe, rankingSaldo, seriePorcentaje }
  from "@/lib/agregaciones";
import { agregar, filtrar } from "@/lib/calculos";
import { cargarDatos } from "@/lib/datos";
import { porcentaje, soles } from "@/lib/formato";
import { BarraConcentracion, BarraSegmentada, MapaCalor, SlopeChart,
  Sparkline, Waffle100 } from "./componentes";
export const dynamic = "force-dynamic";

const millones = (n: number) =>
  `S/ ${(n / 1e6).toFixed(1).replace(".", ",")} millones`;
const cajaOracion = (s: string) => {
  const t = s.trim().toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export default async function Observatorio({ searchParams }:
  { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const { filas, meta } = await cargarDatos();
  const munis = municipalidadesDe(filas);
  const matriz = matrizMunicipalidadAnio(filas)
    .sort((a, b) => b.saldoTotal - a.saldoTotal);
  const agregadoAnio = ANIOS.map((anio) => ({ anio,
    agg: agregar(filtrar(filas, { anios: [anio] })) }));
  const serieAgregada = seriePorcentaje(filas);
  const serieMediana = ANIOS.map((anio) => ({ anio,
    porcentaje: medianaMunicipal(filas, anio) }));
  const ultimo = agregadoAnio[2].agg;
  const mediana2025 = serieMediana[2].porcentaje;
  const conc2025 = concentracionSaldo(filas, 2025);
  const urbana = ANIOS.map((anio) => ({ anio,
    agg: agregar(filtrar(filas, { anios: [anio], tipoVia: "urbana" })) }));
  const vecinal = ANIOS.map((anio) => ({ anio,
    agg: agregar(filtrar(filas, { anios: [anio], tipoVia: "vecinal" })) }));
  const topProyectos2025 = filas.filter((f) => f.anio === 2025)
    .map((f) => ({ f, saldo: f.pim - f.devengado }))
    .sort((a, b) => b.saldo - a.saldo).slice(0, 5);
  const saldoTopProyectos = topProyectos2025.reduce((s, x) => s + x.saldo, 0);

  // Explorador (herramienta, después de la historia)
  const anio = q.anio ? Number(q.anio) : undefined;
  const municipalidad = q.municipalidad || null;
  const tipo = q.tipo || null;
  const cui = q.cui || null;
  const hayFiltro = Boolean(anio || municipalidad || tipo || cui);
  const sel = filtrar(filas, { anios: anio ? [anio] : undefined, municipalidad,
    tipoVia: tipo, cui });
  const a = agregar(sel);
  const ranking = rankingSaldo(filas, anio ?? 2025);
  const maxSaldoRanking = Math.max(...ranking.map((r) => r.agg.saldo), 1);
  const proyectos = [...sel].sort((x, y) => (y.pim - y.devengado) - (x.pim - x.devengado))
    .slice(0, 50);
  const ambito = [
    anio ? `año ${anio}` : "periodo 2023–2025",
    municipalidad ? `Municipalidad Distrital de ${municipalidad}` : "27 municipalidades distritales",
    tipo ? `vías ${tipo}s` : "vías urbanas y vecinales",
    cui ? `CUI ${cui}` : null,
  ].filter(Boolean).join(" · ");

  return (<>
    <div className="intro">
      <p className="antetitulo">Observatorio · datos MEF 2023–2025</p>
      <h1>La municipalidad típica ejecuta más que la provincia. El saldo vive en pocos distritos.</h1>
      <p className="bajada">
        En 2025 la ejecución vial de las 27 municipalidades distritales de
        Huancayo se recuperó a <strong>{porcentaje(ultimo.porcentaje)}</strong> (2023:{" "}
        {porcentaje(agregadoAnio[0].agg.porcentaje)}; 2024:{" "}
        {porcentaje(agregadoAnio[1].agg.porcentaje)}), y la municipalidad mediana
        llegó a <strong>{porcentaje(mediana2025)}</strong>. Aun así quedaron{" "}
        <strong>{millones(ultimo.saldo)}</strong> sin devengar, y el{" "}
        {conc2025.topParticipacion.toFixed(1).replace(".", ",")} % de ese saldo se
        concentra en solo cinco municipalidades.
      </p>
      <div className="waffles">
        {agregadoAnio.map(({ anio: y, agg }) => (
          <Waffle100 key={y} anio={y} pct={agg.porcentaje ?? 0}
            saldoMillones={millones(agg.saldo)} />
        ))}
      </div>
      <p className="leyenda-waffle">
        <span className="muestra devengado" aria-hidden="true" />De cada S/ 100 de PIM,
        lo devengado.{" "}
        <span className="muestra saldo" aria-hidden="true" />Lo que quedó como saldo
        por devengar. Porcentaje ponderado por montos, nunca promedio de porcentajes.
      </p>
      <ul className="indice-preguntas">
        <li><a href="#saldo">¿Dónde quedó el saldo?</a></li>
        <li><a href="#distritos">¿Qué municipalidad ejecutó qué?</a></li>
        <li><a href="#vias">¿Urbana o vecinal?</a></li>
        <li><a href="#proyectos">¿Qué proyectos lo explican?</a></li>
        <li><a href="#explorador">Explorar cifras exactas</a></li>
        <li><Link href="/consulta">Preguntarle a la base</Link></li>
      </ul>
    </div>

    <section className="historia" id="saldo">
      <p className="pregunta">¿Dónde quedó el saldo?</p>
      <h2>El saldo no está repartido: cinco distritos concentran la mayor parte</h2>
      <p className="afirmacion">
        En 2023, cinco de 27 municipalidades reunían el{" "}
        {concentracionSaldo(filas, 2023).topParticipacion.toFixed(1).replace(".", ",")} %
        del saldo anual; en 2024 el {concentracionSaldo(filas, 2024).topParticipacion
          .toFixed(1).replace(".", ",")} % y en 2025 el{" "}
        {conc2025.topParticipacion.toFixed(1).replace(".", ",")} %. Por eso el
        agregado provincial ({porcentaje(ultimo.porcentaje)} en 2025) es menor que
        la municipalidad mediana ({porcentaje(mediana2025)}): unos pocos
        presupuestos grandes con baja ejecución arrastran la cifra.
      </p>
      {ANIOS.map((y) => {
        const c = concentracionSaldo(filas, y);
        return <BarraConcentracion key={y} anio={y} segmentos={c.segmentos}
          saldoTotal={c.saldoTotal} />;
      })}
      <p className="no-significa">
        Qué no significa: un saldo alto no prueba mala gestión ni obra paralizada;
        el PIM puede crecer tarde en el año (en 2023 el PIM fue 15,9 veces el PIA)
        y el devengado de un proyecto plurianual se reparte entre ejercicios.
      </p>
      <p className="fuente">Fuente: {meta.fuente}.</p>
    </section>

    <section className="historia" id="distritos">
      <p className="pregunta">¿Qué municipalidad ejecutó qué?</p>
      <h2>27 distritos, tres años: subidas, desplomes y recuperaciones</h2>
      <p className="afirmacion">
        Cada línea es una municipalidad. La mayoría termina 2025 por encima de
        2024, pero hay trayectorias extremas (caer casi a cero y volver a casi
        100 %) que el promedio esconde. El mapa de calor ordena los distritos
        por saldo acumulado del periodo; «s/r» es sin registros elegibles ese
        año, distinto de ejecutar 0 %.
      </p>
      <SlopeChart filas={matriz} agregado={serieAgregada} medianaSerie={serieMediana} />
      <MapaCalor filas={matriz} />
      <p className="no-significa">
        Qué no significa: un 100 % con PIM pequeño no pesa igual que un 80 % con
        PIM grande; por eso la última columna muestra la escala del presupuesto
        de cada distrito.
      </p>
      <p className="fuente">Fuente: {meta.fuente}.</p>
    </section>

    <section className="historia" id="vias">
      <p className="pregunta">¿Urbana o vecinal?</p>
      <h2>Lo vecinal se ejecuta mejor; lo urbano concentra el dinero</h2>
      <p className="afirmacion">
        Las vías vecinales ejecutaron {porcentaje(vecinal[0].agg.porcentaje)} en
        2023, {porcentaje(vecinal[1].agg.porcentaje)} en 2024 y{" "}
        {porcentaje(vecinal[2].agg.porcentaje)} en 2025, siempre por encima de las
        urbanas ({porcentaje(urbana[0].agg.porcentaje)},{" "}
        {porcentaje(urbana[1].agg.porcentaje)} y {porcentaje(urbana[2].agg.porcentaje)}).
        Pero en 2025 el {((100 * urbana[2].agg.pim) / ultimo.pim).toFixed(1)
          .replace(".", ",")} % del PIM fue urbano: la brecha de ejecución se
        achicó de 47,94 a 8,30 puntos, y el saldo sigue siendo casi todo urbano.
      </p>
      <div className="envoltura-tabla"><table>
        <caption className="solo-lectores">Ejecución por tipo de vía y año</caption>
        <thead><tr><th scope="col">Año</th><th scope="col">Tipo de vía</th>
          <th scope="col" className="num">PIM</th>
          <th scope="col" className="num">Devengado</th>
          <th scope="col" className="num">% ejecución</th>
          <th scope="col" className="num">Saldo</th></tr></thead>
        <tbody>
          {ANIOS.flatMap((y, i) => [
            { y, tipo: "urbana", agg: urbana[i].agg },
            { y, tipo: "vecinal", agg: vecinal[i].agg },
          ]).map(({ y, tipo: t, agg }) => (
            <tr key={`${y}-${t}`}><td>{y}</td>
              <td><span className={`etiqueta ${t}`}>{t}</span></td>
              <td className="num">{soles(agg.pim)}</td>
              <td className="num">{soles(agg.devengado)}</td>
              <td className="num">{porcentaje(agg.porcentaje)}
                <BarraSegmentada valor={agg.porcentaje} /></td>
              <td className="num">{soles(agg.saldo)}</td></tr>
          ))}
        </tbody>
      </table></div>
      <p className="fuente">Fuente: {meta.fuente}. Unidad: soles corrientes.</p>
    </section>

    <section className="historia" id="proyectos">
      <p className="pregunta">¿Qué proyectos lo explican?</p>
      <h2>Cinco proyectos reúnen {millones(saldoTopProyectos)} del saldo 2025</h2>
      <p className="afirmacion">
        El {((100 * saldoTopProyectos) / ultimo.saldo).toFixed(1).replace(".", ",")} %
        del saldo de 2025 está en estos cinco registros. Cada ficha muestra su
        serie anual completa.
      </p>
      <div className="destacados">
        {topProyectos2025.map(({ f, saldo }) => (
          <article className="destacado" key={f.cui}>
            <div className="saldo-cifra">{millones(saldo)}</div>
            <p>saldo por devengar en 2025 · ejecutó{" "}
              {porcentaje(agregar([f]).porcentaje)} de {soles(f.pim)}</p>
            <h3>{cajaOracion(f.nombreProyecto)}</h3>
            <p>{f.municipalidad} · vía {f.tipoVia} ·{" "}
              <Link className="cui" href={`/proyecto/${f.cui}`}>CUI {f.cui}</Link></p>
          </article>
        ))}
      </div>
      <p className="fuente">Fuente: {meta.fuente}.</p>
    </section>

    <section className="historia" id="explorador">
      <p className="pregunta">Explorar cifras exactas</p>
      <h2>El explorador: filtros, ranking por saldo y tablas</h2>
      {hayFiltro && (
        <p className="banda-ambito">
          Ámbito activo: <strong>{ambito}</strong> · {sel.length} registros
          año × CUI. <Link href="/#explorador">Volver a la historia completa</Link>
        </p>
      )}
      <div className="herramienta">
        <form className="filtros" method="get" action="/#explorador"
          aria-label="Filtros del explorador">
          <label>Año<select name="anio" defaultValue={q.anio ?? ""}>
            <option value="">2023–2025</option><option>2023</option>
            <option>2024</option><option>2025</option>
          </select></label>
          <label>Municipalidad<select name="municipalidad" defaultValue={municipalidad ?? ""}>
            <option value="">Todas las distritales</option>
            {munis.map((mun) => <option key={mun} value={mun}>{mun}</option>)}
          </select></label>
          <label>Tipo de vía<select name="tipo" defaultValue={tipo ?? ""}>
            <option value="">Urbana y vecinal</option>
            <option value="urbana">Urbana</option>
            <option value="vecinal">Vecinal</option>
          </select></label>
          <label>CUI<input name="cui" defaultValue={cui ?? ""} inputMode="numeric"
            pattern="[0-9]{7}" placeholder="7 dígitos" /></label>
          <button type="submit">Aplicar filtros</button>
          <Link className="enlace-limpiar" href="/#explorador">Limpiar</Link>
        </form>
        <p className="ambito">Ámbito mostrado: <strong>{ambito}</strong> ·{" "}
          {sel.length} registros año × CUI.</p>
        <div className="resumen-cifras" aria-label="Indicadores del ámbito">
          <div className="destacada"><div className="rotulo">% de ejecución</div>
            <div className="cifra">{porcentaje(a.porcentaje)}</div>
            <div className="nota">Devengado ÷ PIM, ponderado</div></div>
          <div><div className="rotulo">PIM</div>
            <div className="cifra">{soles(a.pim)}</div>
            <div className="nota">Presupuesto modificado</div></div>
          <div><div className="rotulo">Devengado</div>
            <div className="cifra">{soles(a.devengado)}</div>
            <div className="nota">Monto devengado</div></div>
          <div><div className="rotulo">Saldo por devengar</div>
            <div className="cifra">{soles(a.saldo)}</div>
            <div className="nota">PIM − devengado</div></div>
          <div><div className="rotulo">PIA</div>
            <div className="cifra">{soles(a.pia)}</div>
            <div className="nota">Presupuesto de apertura</div></div>
          <div><div className="rotulo">Proyectos (CUI)</div>
            <div className="cifra">{a.nProyectos}</div>
            <div className="nota">Códigos únicos de inversión</div></div>
        </div>
      </div>

      <h3>Ranking por saldo {anio ?? 2025}: a quién mirar primero</h3>
      <div className="envoltura-tabla"><table className="ranking">
        <caption className="solo-lectores">
          Municipalidades ordenadas por saldo por devengar en {anio ?? 2025},
          con su trayectoria de ejecución 2023 a 2025
        </caption>
        <thead><tr><th scope="col">#</th><th scope="col">Municipalidad</th>
          <th scope="col">Saldo {anio ?? 2025}</th>
          <th scope="col">Trayectoria % 2023–2025</th>
          <th scope="col" className="num">% {anio ?? 2025}</th>
          <th scope="col" className="num">PIM {anio ?? 2025}</th></tr></thead>
        <tbody>
          {ranking.map((r, i) => (
            <tr key={r.municipalidad} data-municipalidad={r.municipalidad}>
              <td className="posicion">{i + 1}</td>
              <td><Link href={`/?municipalidad=${encodeURIComponent(r.municipalidad)}&anio=${anio ?? 2025}#explorador`}>
                {r.municipalidad}</Link></td>
              <td>{soles(r.agg.saldo)}{" "}
                <span className="escala-cifra">
                  ({r.participacionSaldo.toFixed(1).replace(".", ",")} % del saldo)</span>
                <span className="barra-saldo" aria-hidden="true">
                  <span style={{ width: `${Math.max(0, 100 * r.agg.saldo / maxSaldoRanking)}%` }} />
                </span></td>
              <td><Sparkline serie={r.serie} nombre={r.municipalidad} /></td>
              <td className="num">{porcentaje(r.agg.porcentaje)}</td>
              <td className="num">{soles(r.agg.pim)}</td>
            </tr>
          ))}
        </tbody>
      </table></div>

      <details className="cifras-exactas">
        <summary>Ver proyectos del ámbito (hasta 50, por mayor saldo)</summary>
        {proyectos.length ? (
          <div className="envoltura-tabla"><table>
            <thead><tr><th scope="col">Año</th><th scope="col">CUI</th>
              <th scope="col">Proyecto</th><th scope="col">Municipalidad</th>
              <th scope="col">Vía</th><th scope="col" className="num">PIM</th>
              <th scope="col" className="num">Devengado</th>
              <th scope="col" className="num">% ejecución</th>
              <th scope="col" className="num">Saldo</th></tr></thead>
            <tbody>{proyectos.map((f, i) => (
              <tr key={`${f.anio}-${f.cui}-${i}`}><td>{f.anio}</td>
                <td><Link href={`/proyecto/${f.cui}`}>{f.cui}</Link></td>
                <td>{cajaOracion(f.nombreProyecto)}</td>
                <td>{f.municipalidad}</td>
                <td><span className={`etiqueta ${f.tipoVia}`}>{f.tipoVia}</span></td>
                <td className="num">{soles(f.pim)}</td>
                <td className="num">{soles(f.devengado)}</td>
                <td className="num">{porcentaje(agregar([f]).porcentaje)}</td>
                <td className="num">{soles(f.pim - f.devengado)}</td></tr>
            ))}</tbody>
          </table></div>
        ) : (
          <div className="vacio"><strong>Sin proyectos para los filtros elegidos</strong>
            Ajuste los filtros o limpie la búsqueda para ver todo el periodo.</div>
        )}
      </details>
      <p className="fuente">Fuente: {meta.fuente}. Unidad: soles corrientes.</p>
    </section>

    <section className="historia">
      <p className="pregunta">Preguntarle a la base</p>
      <h2>¿Otra pregunta? La consulta asistida responde con trazabilidad</h2>
      <p className="afirmacion">
        Escriba en lenguaje natural («¿Qué municipalidades tuvieron mayor saldo
        en 2024?»): la IA solo interpreta la pregunta y la cifra sale de
        consultas predefinidas sobre esta misma base, con filtros, periodo,
        unidad y fuente visibles. Y si quiere mirar hacia 2026, el módulo de{" "}
        <Link href="/escenarios">escenarios de referencia</Link> muestra bandas
        honestas y un simulador de metas, sin fingir una predicción.
      </p>
      <p><Link href="/consulta">Ir a la consulta asistida</Link> ·{" "}
        <Link href="/metodologia">Cómo se construyó la base</Link></p>
    </section>
  </>);
}
