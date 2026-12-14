import Link from "next/link";
import { agregar, filtrar } from "@/lib/calculos";
import { cargarDatos } from "@/lib/datos";
import { porcentaje, soles } from "@/lib/formato";
import { Barras } from "./componentes";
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
  const porAnio = [2023, 2024, 2025].map((y) => ({ nombre: String(y),
    valor: agregar(filtrar(filas, { anios: [y], municipalidad, tipoVia: tipo })).devengado }));
  const porMuni = munis.map((mun) => ({ nombre: mun, agg: agregar(
      filtrar(sel, { municipalidad: mun })) }))
    .filter((x) => x.agg.pim > 0).sort((x, y) => y.agg.devengado - x.agg.devengado);
  const proyectos = [...sel].sort((x, y) => y.pim - x.pim).slice(0, 50);
  const tarjetas: [string, string][] = [["PIA", soles(a.pia)], ["PIM", soles(a.pim)],
    ["Devengado", soles(a.devengado)], ["% de ejecución", porcentaje(a.porcentaje)],
    ["Saldo por devengar", soles(a.saldo)], ["Proyectos (CUI)", String(a.nProyectos)]];
  return (<>
    <form className="filtros" method="get">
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
      <Link href="/">Limpiar</Link>
    </form>
    <section className="tarjetas">{tarjetas.map(([r, v]) => (
      <div className="tarjeta" key={r}><div className="rotulo">{r}</div>
      <div className="cifra">{v}</div></div>))}</section>
    <section className="bloque"><h2>Devengado por año (soles corrientes)</h2>
      <Barras datos={porAnio} rotulo="Devengado por año" />
      <p className="fuente">Fuente: {meta.fuente}. % de ejecución = devengado/PIM×100, ponderado por montos.</p>
    </section>
    <section className="bloque"><h2>Por municipalidad (según filtros)</h2>
      <div className="envoltura-tabla"><table><thead><tr><th>Municipalidad</th>
        <th className="num">PIA</th><th className="num">PIM</th><th className="num">Devengado</th>
        <th className="num">% ejecución</th><th className="num">Saldo</th></tr></thead>
        <tbody>{porMuni.map(({ nombre, agg }) => (<tr key={nombre}><td>{nombre}</td>
          <td className="num">{soles(agg.pia)}</td><td className="num">{soles(agg.pim)}</td>
          <td className="num">{soles(agg.devengado)}</td>
          <td className="num">{porcentaje(agg.porcentaje)}</td>
          <td className="num">{soles(agg.saldo)}</td></tr>))}</tbody></table></div>
      {!porMuni.length && <p>Sin registros para los filtros elegidos.</p>}
      <p className="fuente">Fuente: {meta.fuente}.</p></section>
    <section className="bloque"><h2>Proyectos (año × municipalidad × CUI)</h2>
      <div className="envoltura-tabla"><table><thead><tr><th>Año</th><th>CUI</th><th>Proyecto</th>
        <th>Municipalidad</th><th>Vía</th><th className="num">PIM</th>
        <th className="num">Devengado</th><th className="num">% ejecución</th></tr></thead>
        <tbody>{proyectos.map((f, i) => (<tr key={`${f.anio}-${f.cui}-${i}`}><td>{f.anio}</td>
          <td><Link href={`/proyecto/${f.cui}`}>{f.cui}</Link></td><td>{f.nombreProyecto}</td>
          <td>{f.municipalidad}</td><td>{f.tipoVia}</td>
          <td className="num">{soles(f.pim)}</td><td className="num">{soles(f.devengado)}</td>
          <td className="num">{porcentaje(agregar([f]).porcentaje)}</td></tr>))}</tbody></table></div>
      {!proyectos.length && <p>Sin proyectos para los filtros elegidos.</p>}
      <p className="fuente">Fuente: {meta.fuente}. Unidad: soles corrientes.</p></section>
  </>);
}
