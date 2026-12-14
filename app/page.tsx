import Link from "next/link";
import { agregar, filtrar } from "@/lib/calculos";
import { cargarDatos } from "@/lib/datos";
import { porcentaje, soles } from "@/lib/formato";
import { BarraPct, Barras } from "./componentes";
export const dynamic = "force-dynamic";

export default async function Tablero({ searchParams }:
  { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const { filas, meta } = await cargarDatos();
  const anio = q.anio ? Number(q.anio) : undefined;
  const municipalidad = q.municipalidad || null;
  const tipo = q.tipo || null;
  const cui = q.cui || null;
  const sel = filtrar(filas, { anios: anio ? [anio] : undefined, municipalidad, tipoVia: tipo, cui });
  const a = agregar(sel);
  const munis = [...new Set(filas.map((f) => f.municipalidad))].sort();
  const porAnio = [2023, 2024, 2025].map((y) => {
    const agg = agregar(filtrar(filas, { anios: [y], municipalidad, tipoVia: tipo }));
    return { nombre: String(y), valor: agg.devengado, pct: agg.porcentaje };
  });
  const porMuni = munis.map((mun) => ({ nombre: mun, agg: agregar(
      filtrar(sel, { municipalidad: mun })) }))
    .filter((x) => x.agg.pim > 0).sort((x, y) => y.agg.devengado - x.agg.devengado);
  const proyectos = [...sel].sort((x, y) => y.pim - x.pim).slice(0, 50);
  const ambito = [
    anio ? `año ${anio}` : "periodo 2023–2025",
    municipalidad ? `Municipalidad Distrital de ${municipalidad}` : "27 municipalidades distritales",
    tipo ? `vías ${tipo}s` : "vías urbanas y vecinales",
    cui ? `CUI ${cui}` : null,
  ].filter(Boolean).join(" · ");
  return (<>
    <div className="intro">
      <p className="antetitulo">Tablero de indicadores</p>
      <h1>¿Cuánto presupuesto vial se ejecutó y cuánto quedó sin devengar?</h1>
      <p>Indicadores de ejecución presupuestal de proyectos de inversión vial, calculados
        sobre la base consolidada del estudio (una fila por año × municipalidad × CUI).
        Use los filtros para acotar el ámbito; todas las cifras se recalculan con los
        mismos criterios de la <Link href="/metodologia">metodología</Link>.</p>
    </div>

    <form className="filtros" method="get" aria-label="Filtros del tablero">
      <label>Año<select name="anio" defaultValue={q.anio ?? ""}>
        <option value="">2023–2025</option><option>2023</option><option>2024</option><option>2025</option>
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
      <Link className="enlace-limpiar" href="/">Limpiar</Link>
    </form>
    <p className="ambito">Ámbito mostrado: <strong>{ambito}</strong> · {sel.length} registros año × CUI.</p>

    <section className="tarjetas" aria-label="Indicadores principales">
      <div className="tarjeta destacada">
        <div className="rotulo">% de ejecución</div>
        <div className="cifra">{porcentaje(a.porcentaje)}</div>
        <div className="nota">Devengado ÷ PIM, ponderado por montos</div>
        {a.porcentaje !== null && (
          <div className="medidor" aria-hidden="true">
            <span style={{ width: `${Math.min(100, Math.max(0, a.porcentaje))}%` }} />
          </div>)}
      </div>
      <div className="tarjeta"><div className="rotulo">PIM</div>
        <div className="cifra">{soles(a.pim)}</div>
        <div className="nota">Presupuesto institucional modificado</div></div>
      <div className="tarjeta"><div className="rotulo">Devengado</div>
        <div className="cifra">{soles(a.devengado)}</div>
        <div className="nota">Monto devengado del ámbito</div></div>
      <div className="tarjeta"><div className="rotulo">Saldo por devengar</div>
        <div className="cifra">{soles(a.saldo)}</div>
        <div className="nota">PIM − devengado</div></div>
      <div className="tarjeta"><div className="rotulo">PIA</div>
        <div className="cifra">{soles(a.pia)}</div>
        <div className="nota">Presupuesto institucional de apertura</div></div>
      <div className="tarjeta"><div className="rotulo">Proyectos (CUI)</div>
        <div className="cifra">{a.nProyectos}</div>
        <div className="nota">Códigos únicos de inversión</div></div>
    </section>

    <div className="rejilla-2">
      <section className="bloque">
        <h2>Devengado por año</h2>
        <p className="descripcion">Monto devengado anual en soles corrientes, con los filtros de municipalidad y tipo de vía aplicados.</p>
        <Barras datos={porAnio} rotulo="Devengado por año en soles corrientes" formato={soles} />
        <p className="fuente">Fuente: {meta.fuente}.</p>
      </section>
      <section className="bloque">
        <h2>Porcentaje de ejecución por año</h2>
        <p className="descripcion">Devengado ÷ PIM × 100 de cada ejercicio; agregado ponderado por montos, nunca promedio de porcentajes.</p>
        <Barras datos={porAnio.map((d) => ({ nombre: d.nombre, valor: d.pct ?? 0 }))}
          rotulo="Porcentaje de ejecución por año" color="#2e6f6a"
          formato={(n) => porcentaje(n)} />
        <p className="fuente">Fuente: {meta.fuente}.</p>
      </section>
    </div>

    <section className="bloque">
      <h2>Ejecución por municipalidad</h2>
      <p className="descripcion">Ordenadas por monto devengado, según los filtros aplicados. La barra bajo el porcentaje facilita comparar la ejecución entre distritos.</p>
      {porMuni.length ? (
        <div className="envoltura-tabla"><table>
          <thead><tr><th scope="col">Municipalidad</th>
            <th scope="col" className="num">PIA</th><th scope="col" className="num">PIM</th>
            <th scope="col" className="num">Devengado</th>
            <th scope="col" className="num">% ejecución</th>
            <th scope="col" className="num">Saldo</th></tr></thead>
          <tbody>{porMuni.map(({ nombre, agg }) => (<tr key={nombre}>
            <td><Link href={`/?municipalidad=${encodeURIComponent(nombre)}${anio ? `&anio=${anio}` : ""}${tipo ? `&tipo=${tipo}` : ""}`}>{nombre}</Link></td>
            <td className="num">{soles(agg.pia)}</td><td className="num">{soles(agg.pim)}</td>
            <td className="num">{soles(agg.devengado)}</td>
            <td className="num celda-pct">{porcentaje(agg.porcentaje)}<BarraPct valor={agg.porcentaje} /></td>
            <td className="num">{soles(agg.saldo)}</td></tr>))}</tbody>
          <tfoot><tr><td>Total del ámbito</td><td className="num">{soles(a.pia)}</td>
            <td className="num">{soles(a.pim)}</td><td className="num">{soles(a.devengado)}</td>
            <td className="num">{porcentaje(a.porcentaje)}</td>
            <td className="num">{soles(a.saldo)}</td></tr></tfoot>
        </table></div>
      ) : (
        <div className="vacio"><strong>Sin registros para los filtros elegidos</strong>
          Pruebe con otro año, municipalidad o tipo de vía.</div>
      )}
      <p className="fuente">Fuente: {meta.fuente}. Unidad: soles corrientes.</p>
    </section>

    <section className="bloque">
      <h2>Proyectos con mayor PIM</h2>
      <p className="descripcion">Hasta 50 registros año × municipalidad × CUI, ordenados por PIM descendente. El CUI enlaza a la ficha del proyecto con su serie anual.</p>
      {proyectos.length ? (
        <div className="envoltura-tabla"><table>
          <thead><tr><th scope="col">Año</th><th scope="col">CUI</th><th scope="col">Proyecto</th>
            <th scope="col">Municipalidad</th><th scope="col">Vía</th>
            <th scope="col" className="num">PIM</th><th scope="col" className="num">Devengado</th>
            <th scope="col" className="num">% ejecución</th></tr></thead>
          <tbody>{proyectos.map((f, i) => (<tr key={`${f.anio}-${f.cui}-${i}`}><td>{f.anio}</td>
            <td><Link href={`/proyecto/${f.cui}`}>{f.cui}</Link></td><td>{f.nombreProyecto}</td>
            <td>{f.municipalidad}</td>
            <td><span className={`etiqueta ${f.tipoVia}`}>{f.tipoVia}</span></td>
            <td className="num">{soles(f.pim)}</td><td className="num">{soles(f.devengado)}</td>
            <td className="num">{porcentaje(agregar([f]).porcentaje)}</td></tr>))}</tbody>
        </table></div>
      ) : (
        <div className="vacio"><strong>Sin proyectos para los filtros elegidos</strong>
          Ajuste los filtros o limpie la búsqueda para ver todo el periodo.</div>
      )}
      <p className="fuente">Fuente: {meta.fuente}. Unidad: soles corrientes.</p>
    </section>
  </>);
}
