import Link from "next/link";
import { ANIOS, concentracionSaldo, matrizMunicipalidadAnio,
  medianaMunicipalConN, municipalidadesDe, rankingSaldo, seriePorcentaje }
  from "@/lib/agregaciones";
import { agregar, filtrar } from "@/lib/calculos";
import { cargarDatos } from "@/lib/datos";
import { validarFiltrosPortada } from "@/lib/filtros-portada";
import { nombreLegibleProyecto, porcentaje, soles } from "@/lib/formato";
import { BarraConcentracion, BarraSegmentada, BarrasAnio,
  CasosExtremos, MapaCalor, Sparkline } from "./componentes";
export const dynamic = "force-dynamic";

const millones = (n: number) =>
  `S/ ${(n / 1e6).toFixed(1).replace(".", ",")} millones`;
const cajaOracion = nombreLegibleProyecto;

/** Portada v5 (orden de Angel): primero los filtros del explorador,
 *  abiertos y visibles; después los hallazgos con gráficos. «Ver
 *  detalle» solo para lo pesado (mapa de calor, proyectos largos). */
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
    ...medianaMunicipalConN(filas, anio) }));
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
  const celda = (nombre: string, anio: number) =>
    matriz.find((f) => f.municipalidad === nombre)?.celdas
      .find((c) => c.anio === anio);
  const casosExtremos = [
    { nombre: "Pucará",
      frase: `Ejecutó todo su presupuesto vial de 2025, aunque era pequeño: ${soles(celda("Pucará", 2025)!.agg.pim)}.` },
    { nombre: "Ingenio",
      frase: `Casi todo ejecutado, y venía de casi cero en 2024 (${porcentaje(celda("Ingenio", 2024)!.agg.porcentaje)}): la gran recuperación del año.` },
    { nombre: "San Agustín",
      frase: `Menos de un tercio ejecutado; le quedaron ${soles(celda("San Agustín", 2025)!.agg.saldo)} sin devengar.` },
    { nombre: "Huasicancha",
      frase: `Tuvo ${soles(celda("Huasicancha", 2025)!.agg.pim)} de presupuesto y no devengó nada. No es «sin datos»: es cero ejecutado.` },
  ].map((c) => ({ ...c, pct: celda(c.nombre, 2025)!.agg.porcentaje! }));

  // Explorador: primero en la portada, filtros abiertos (v5). Los filtros
  // se validan contra el catálogo: uno inválido muestra aviso claro y no
  // se enseñan cifras ni ranking (nunca NaN ni ranking en cero).
  const { anio, municipalidad, tipo, cui, errores: erroresFiltro } =
    validarFiltrosPortada(q);
  const hayFiltro = Boolean(q.anio || q.municipalidad || q.tipo || q.cui);
  const sel = filtrar(filas, { anios: anio ? [anio] : undefined, municipalidad,
    tipoVia: tipo, cui });
  const a = agregar(sel);
  // Ranking filtrado de verdad por año, tipo de vía y CUI; la municipalidad
  // elegida se resalta en el ranking comparativo de las 27 (rotulado).
  const ranking = rankingSaldo(filas, anio ?? 2025, { tipoVia: tipo, cui });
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
        Ejecución vial de las 27 municipalidades distritales de Huancayo.
        Primero explore los datos con los filtros; después, los hallazgos del periodo en gráficos.
      </p>
    </div>

    <section className="historia" id="explorador">
      <p className="pregunta">Primero, los datos</p>
      <h2>Explora los datos</h2>
      <p className="afirmacion">
        Filtre por año, municipalidad, tipo de vía y CUI y vea al instante
        las cifras y el ranking por saldo. O pregúntele a la base en lenguaje
        natural en la{" "}
        <Link href="/consulta">consulta asistida</Link>: las reglas y la IA
        (Groq) interpretan su pregunta —en preguntas analíticas la IA
        también planifica subconsultas y redacta la explicación—, pero
        cada cifra la calcula el servidor desde la base y la redacción se
        valida número a número antes de mostrarse, con su fuente.
      </p>
      {hayFiltro && !erroresFiltro.length && (
        <p className="banda-ambito">
          Ámbito activo: <strong>{ambito}</strong> · {sel.length} registros
          año × CUI. <Link href="/#explorador">Limpiar filtros</Link>
        </p>
      )}
      {erroresFiltro.length > 0 && (
        <div className="aviso-filtro" role="alert">
          <strong>Revise los filtros:</strong>
          <ul>{erroresFiltro.map((e) => <li key={e}>{e}</li>)}</ul>
          <p>No se muestran cifras ni ranking con filtros inválidos.{" "}
            <Link href="/#explorador">Limpiar filtros</Link> o corrija el
            valor en el formulario.</p>
        </div>
      )}
        <div className="herramienta">
          <form className="filtros" method="get" action="/#explorador"
            aria-label="Filtros del explorador">
            <label>Año<select name="anio" defaultValue={anio ?? ""}>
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
            <label>CUI<input name="cui" defaultValue={q.cui ?? ""} inputMode="numeric"
              pattern="[0-9]{7}" placeholder="7 dígitos" /></label>
            <button type="submit">Aplicar filtros</button>
            <Link className="enlace-limpiar" href="/#explorador">Limpiar</Link>
          </form>
          {!erroresFiltro.length && <>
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
          </>}
        </div>

        {!erroresFiltro.length && <>
        <h3>Ranking por saldo {anio ?? 2025}: a quién mirar primero</h3>
        <p className="ambito">
          Ranking comparativo de las 27 municipalidades distritales en{" "}
          {anio ?? 2025}
          {tipo ? `, solo vías ${tipo}s` : ", vías urbanas y vecinales"}
          {cui ? `, solo el CUI ${cui}` : ""}
          {municipalidad
            ? `; ${municipalidad} va resaltada y las cifras de arriba son solo de ella`
            : ""}
          . «Sin registro» significa que ese año no tuvo proyectos viales
          con esos filtros: no es un saldo de S/ 0.
        </p>
        <div className="envoltura-tabla" tabIndex={0} role="region"
          aria-label={`Ranking por saldo ${anio ?? 2025} (tabla con desplazamiento horizontal)`}>
        <table className="ranking">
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
              <tr key={r.municipalidad} data-municipalidad={r.municipalidad}
                className={municipalidad === r.municipalidad ? "resaltada" : undefined}>
                <td className="posicion">{r.estado === "sin-registro" ? "—" : i + 1}</td>
                <td><Link href={`/?municipalidad=${encodeURIComponent(r.municipalidad)}&anio=${anio ?? 2025}#explorador`}>
                  {r.municipalidad}</Link></td>
                {r.estado === "sin-registro" ? (
                  <td><span className="sin-registro">sin registro</span></td>
                ) : (
                  <td>{soles(r.agg.saldo)}{" "}
                    <span className="escala-cifra">
                      ({r.participacionSaldo.toFixed(1).replace(".", ",")} % del saldo)</span>
                    <span className="barra-saldo" aria-hidden="true">
                      <span style={{ width: `${Math.max(0, 100 * r.agg.saldo / maxSaldoRanking)}%` }} />
                    </span></td>
                )}
                <td><Sparkline serie={r.serie} nombre={r.municipalidad} /></td>
                <td className="num">{r.estado === "sin-registro"
                  ? <span className="sin-registro">sin registro</span>
                  : porcentaje(r.agg.porcentaje)}</td>
                <td className="num">{r.estado === "sin-registro"
                  ? <span className="sin-registro">sin registro</span>
                  : soles(r.agg.pim)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>

        <details className="cifras-exactas">
          <summary>Ver proyectos del ámbito (hasta 50, por mayor saldo)</summary>
          {proyectos.length ? (
            <div className="envoltura-tabla" tabIndex={0} role="region"
              aria-label="Proyectos del ámbito (tabla con desplazamiento horizontal)"><table>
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
        </>}
    </section>

    <section className="historia" id="resumen">
      <p className="pregunta">El periodo en tres cifras</p>
      <h2>Lo esencial de 2023–2025</h2>
      <div className="cifras-hero">
        <div>
          <div className="cifra-grande">{porcentaje(ultimo.porcentaje)}</div>
          <p>ejecutó la provincia en 2025, tras {porcentaje(agregadoAnio[0].agg.porcentaje)} en
            2023 y {porcentaje(agregadoAnio[1].agg.porcentaje)} en 2024</p>
        </div>
        <div>
          <div className="cifra-grande">{porcentaje(mediana2025)}</div>
          <p>ejecutó la municipalidad mediana en 2025 (n = {serieMediana[2].n}{" "}
            municipalidades con PIM mayor que cero): el distrito típico
            va mejor que el promedio provincial</p>
        </div>
        <div>
          <div className="cifra-grande">{millones(ultimo.saldo)}</div>
          <p>quedaron sin devengar en 2025, y el{" "}
            {conc2025.topParticipacion.toFixed(1).replace(".", ",")} % está en
            solo cinco municipalidades</p>
        </div>
      </div>
    </section>

    <section className="historia" id="saldo">
      <p className="pregunta">¿Dónde quedó el saldo?</p>
      <h2>Cinco distritos concentran la mayor parte</h2>
      <p className="afirmacion">
        El saldo no está repartido: cada año, tres distritos reúnen casi
        la mitad o más. Por eso unos pocos presupuestos grandes arrastran
        la cifra provincial.
      </p>
      {ANIOS.map((y) => {
        const c = concentracionSaldo(filas, y, 3);
        return <BarraConcentracion key={y} anio={y} segmentos={c.segmentos}
          saldoTotal={c.saldoTotal} />;
      })}
      <p className="no-significa">
        Qué no significa: un saldo alto no prueba mala gestión; el PIM puede
        crecer tarde en el año (en 2023 fue 15,9 veces el PIA).
      </p>
    </section>

    <section className="historia" id="distritos">
      <p className="pregunta">¿Cuánto se ejecutó cada año?</p>
      <h2>2025 fue el mejor año, y aun así quedó saldo</h2>
      <p className="afirmacion">
        Dos barras por año y nada más: cuánto ejecutó la provincia junta y
        cuánto el distrito típico. En 2025 ambos suben, pero ninguno llega
        al 100 %.
      </p>
      <BarrasAnio agregado={serieAgregada} medianaSerie={serieMediana} />
      <CasosExtremos casos={casosExtremos} />
      <p className="no-significa">
        Ojo: un 100 % con presupuesto pequeño no pesa igual que un 80 % con
        presupuesto grande. Por eso la provincia puede ir más baja que el
        distrito típico.
      </p>
      <details className="detalle">
        <summary>Ver detalle: los 27 distritos año por año</summary>
        <p className="detalle-nota">
          Ordenados por saldo acumulado del periodo. «s/r» es sin registros
          elegibles ese año, distinto de ejecutar 0 %. La última columna
          muestra la escala del presupuesto de cada distrito.
        </p>
        <MapaCalor filas={matriz} />
      </details>
    </section>

    <section className="historia" id="vias">
      <p className="pregunta">¿Urbana o vecinal?</p>
      <h2>Lo vecinal se ejecuta mejor; lo urbano concentra el dinero</h2>
      <p className="afirmacion">
        En 2025 las vías vecinales ejecutaron {porcentaje(vecinal[2].agg.porcentaje)} y
        las urbanas {porcentaje(urbana[2].agg.porcentaje)}, pero el{" "}
        {((100 * urbana[2].agg.pim) / ultimo.pim).toFixed(1).replace(".", ",")} %
        del presupuesto fue urbano: el saldo sigue siendo casi todo urbano.
      </p>
      <div className="cifras-hero dos">
        <div>
          <div className="cifra-grande">{porcentaje(vecinal[2].agg.porcentaje)}</div>
          <p>vías vecinales en 2025 · saldo {millones(vecinal[2].agg.saldo)}</p>
        </div>
        <div>
          <div className="cifra-grande">{porcentaje(urbana[2].agg.porcentaje)}</div>
          <p>vías urbanas en 2025 · saldo {millones(urbana[2].agg.saldo)}</p>
        </div>
      </div>
      <details className="detalle">
        <summary>Ver detalle: tabla por tipo de vía y los cinco proyectos del saldo 2025</summary>
        <div className="envoltura-tabla" tabIndex={0} role="region"
          aria-label="Ejecución por tipo de vía y año (tabla con desplazamiento horizontal)"><table>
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
        <h3 className="detalle-titulo">
          Cinco proyectos reúnen {millones(saldoTopProyectos)} del saldo 2025
          ({((100 * saldoTopProyectos) / ultimo.saldo).toFixed(1).replace(".", ",")} %)
        </h3>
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
      </details>
      <p className="fuente">Fuente: {meta.fuente}. Unidad: soles corrientes.
        Porcentajes ponderados por montos, nunca promedio de porcentajes.
        Cómo se construyó la base: <Link href="/metodologia">metodología</Link>.</p>
    </section>
  </>);
}