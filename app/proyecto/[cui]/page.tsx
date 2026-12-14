import Link from "next/link";
import { agregar } from "@/lib/calculos";
import { cargarDatos } from "@/lib/datos";
import { porcentaje, soles } from "@/lib/formato";
import { BarraPct, Barras } from "../../componentes";
export const dynamic = "force-dynamic";

export default async function Proyecto({ params }: { params: Promise<{ cui: string }> }) {
  const { cui } = await params;
  const { filas, meta } = await cargarDatos();
  const delCui = filas.filter((f) => f.cui === cui).sort((a, b) => a.anio - b.anio);
  if (!delCui.length) return (<>
    <p className="migas"><Link href="/">Tablero</Link> / Proyecto CUI {cui}</p>
    <div className="intro">
      <p className="antetitulo">Ficha de proyecto</p>
      <h1>Proyecto CUI {cui}</h1>
    </div>
    <div className="vacio"><strong>No se encontró este CUI en la base cargada</strong>
      Alcance: 2023–2025, municipalidades distritales de Huancayo, vías urbanas y vecinales.
      <p><Link href="/">Volver al tablero</Link></p></div>
  </>);
  const p = delCui[0];
  const total = agregar(delCui);
  return (<>
    <p className="migas"><Link href="/">Tablero</Link> / Proyecto CUI {cui}</p>
    <div className="intro">
      <p className="antetitulo">Ficha de proyecto · CUI {cui}</p>
      <h1>{p.nombreProyecto}</h1>
      <p className="ficha">
        <span>Municipalidad: <strong>Distrital de {p.municipalidad}</strong></span>
        <span>Tipo de vía: <span className={`etiqueta ${p.tipoVia}`}>{p.tipoVia}</span></span>
        <span>Grupo funcional: <strong>{p.grupoFuncional}</strong></span>
        <span>Ejercicios con registro: <strong>{delCui.map((f) => f.anio).join(", ")}</strong></span>
      </p>
    </div>

    <section className="tarjetas" aria-label="Totales del proyecto en el periodo">
      <div className="tarjeta destacada">
        <div className="rotulo">% de ejecución del periodo</div>
        <div className="cifra">{porcentaje(total.porcentaje)}</div>
        <div className="nota">Devengado ÷ PIM, ponderado por montos</div>
        {total.porcentaje !== null && (
          <div className="medidor" aria-hidden="true">
            <span style={{ width: `${Math.min(100, Math.max(0, total.porcentaje))}%` }} />
          </div>)}
      </div>
      <div className="tarjeta"><div className="rotulo">PIM acumulado</div>
        <div className="cifra">{soles(total.pim)}</div></div>
      <div className="tarjeta"><div className="rotulo">Devengado acumulado</div>
        <div className="cifra">{soles(total.devengado)}</div></div>
      <div className="tarjeta"><div className="rotulo">Saldo por devengar</div>
        <div className="cifra">{soles(total.saldo)}</div></div>
      <div className="tarjeta"><div className="rotulo">PIA acumulado</div>
        <div className="cifra">{soles(total.pia)}</div></div>
      <div className="tarjeta"><div className="rotulo">Variación PIM − PIA</div>
        <div className="cifra">{soles(total.variacion)}</div></div>
    </section>

    <div className="rejilla-2">
      <section className="bloque">
        <h2>Devengado por año</h2>
        <p className="descripcion">Monto devengado anual del proyecto, en soles corrientes.</p>
        <Barras datos={delCui.map((f) => ({ nombre: String(f.anio), valor: f.devengado }))}
          rotulo={`Devengado anual del proyecto CUI ${cui}`} formato={soles} />
        <p className="fuente">Fuente: {meta.fuente}.</p>
      </section>
      <section className="bloque">
        <h2>Porcentaje de ejecución por año</h2>
        <p className="descripcion">Devengado ÷ PIM × 100 de cada ejercicio registrado.</p>
        <Barras datos={delCui.map((f) => ({ nombre: String(f.anio), valor: agregar([f]).porcentaje ?? 0 }))}
          rotulo={`Porcentaje de ejecución anual del proyecto CUI ${cui}`} color="#2e6f6a"
          formato={(n) => porcentaje(n)} />
        <p className="fuente">Fuente: {meta.fuente}.</p>
      </section>
    </div>

    <section className="bloque">
      <h2>Serie anual</h2>
      <p className="descripcion">Presupuesto y ejecución del proyecto en cada ejercicio con registro.</p>
      <div className="envoltura-tabla"><table>
        <thead><tr><th scope="col">Año</th>
          <th scope="col" className="num">PIA</th><th scope="col" className="num">PIM</th>
          <th scope="col" className="num">Devengado</th>
          <th scope="col" className="num">% ejecución</th>
          <th scope="col" className="num">Saldo</th>
          <th scope="col" className="num">Variación PIM−PIA</th></tr></thead>
        <tbody>{delCui.map((f) => { const a = agregar([f]); return (<tr key={f.anio}>
          <td>{f.anio}</td><td className="num">{soles(a.pia)}</td>
          <td className="num">{soles(a.pim)}</td><td className="num">{soles(a.devengado)}</td>
          <td className="num celda-pct">{porcentaje(a.porcentaje)}<BarraPct valor={a.porcentaje} /></td>
          <td className="num">{soles(a.saldo)}</td><td className="num">{soles(a.variacion)}</td>
        </tr>); })}</tbody>
        <tfoot><tr><td>Periodo</td><td className="num">{soles(total.pia)}</td>
          <td className="num">{soles(total.pim)}</td><td className="num">{soles(total.devengado)}</td>
          <td className="num">{porcentaje(total.porcentaje)}</td>
          <td className="num">{soles(total.saldo)}</td><td className="num">{soles(total.variacion)}</td>
        </tr></tfoot>
      </table></div>
      <p className="fuente">Fuente: {meta.fuente}. Unidad: soles corrientes.
        Ficha de inversión: buscar el CUI {cui} en el Banco de Inversiones (Invierte.pe).</p>
    </section>
    <p><Link href="/">Volver al tablero</Link></p>
  </>);
}
