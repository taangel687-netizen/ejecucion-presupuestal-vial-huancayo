import Link from "next/link";
import { agregar } from "@/lib/calculos";
import { cargarDatos } from "@/lib/datos";
import { porcentaje, soles } from "@/lib/formato";
export const dynamic = "force-dynamic";
export default async function Proyecto({ params }: { params: Promise<{ cui: string }> }) {
  const { cui } = await params;
  const { filas, meta } = await cargarDatos();
  const delCui = filas.filter((f) => f.cui === cui).sort((a, b) => a.anio - b.anio);
  if (!delCui.length) return (<>
    <h2>Proyecto CUI {cui}</h2><p>No se encontró este CUI en la base cargada
    (2023–2025, municipalidades distritales de Huancayo).</p>
    <p><Link href="/">Volver al tablero</Link></p></>);
  const p = delCui[0];
  return (<>
    <h2>Proyecto CUI {cui}</h2>
    <p>«{p.nombreProyecto}»</p>
    <p>Municipalidad Distrital de {p.municipalidad} · Vías {p.tipoVia}s ·
      Grupo funcional {p.grupoFuncional}</p>
    <section className="bloque"><h2>Serie anual</h2>
      <div className="envoltura-tabla"><table><thead><tr><th>Año</th>
        <th className="num">PIA</th><th className="num">PIM</th><th className="num">Devengado</th>
        <th className="num">% ejecución</th><th className="num">Saldo</th>
        <th className="num">Variación PIM−PIA</th></tr></thead>
        <tbody>{delCui.map((f) => { const a = agregar([f]); return (<tr key={f.anio}>
          <td>{f.anio}</td><td className="num">{soles(a.pia)}</td>
          <td className="num">{soles(a.pim)}</td><td className="num">{soles(a.devengado)}</td>
          <td className="num">{porcentaje(a.porcentaje)}</td>
          <td className="num">{soles(a.saldo)}</td><td className="num">{soles(a.variacion)}</td>
        </tr>); })}</tbody></table></div>
      <p className="fuente">Fuente: {meta.fuente}. Unidad: soles corrientes.
        Ficha de inversión: buscar el CUI {cui} en el Banco de Inversiones (Invierte.pe).</p>
    </section>
    <p><Link href="/">Volver al tablero</Link></p></>);
}
