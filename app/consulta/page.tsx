"use client";
import { useState } from "react";
import type { Respuesta } from "@/lib/tipos";
const SUGERIDAS = ["¿Qué porcentaje ejecutó Pilcomayo en 2024?",
  "Compara vías urbanas y vecinales en 2025",
  "¿Qué municipalidades tuvieron mayor saldo en 2023?",
  "¿Cómo evolucionó el devengado vial entre 2023 y 2025?",
  "Proyectos viales de El Tambo en 2025",
  "¿Cuántas municipalidades tuvieron presupuesto vial en 2024?"];
export default function Consulta() {
  const [pregunta, setPregunta] = useState("");
  const [historial, setHistorial] = useState<{ p: string; r?: Respuesta; error?: string }[]>([]);
  const [cargando, setCargando] = useState(false);
  async function preguntar(texto: string) {
    const p = texto.trim(); if (!p || cargando) return;
    setCargando(true);
    try {
      const res = await fetch("/api/consulta", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pregunta: p }) });
      const j = await res.json();
      setHistorial((h) => [{ p, r: res.ok ? j : undefined,
        error: res.ok ? undefined : j.error ?? "Error al consultar." }, ...h]);
    } catch { setHistorial((h) => [{ p, error: "No se pudo conectar con el servidor." }, ...h]); }
    setCargando(false);
  }
  return (<>
    <h2>Consulta asistida</h2>
    <p>Pregunte en lenguaje natural. El asistente interpreta la pregunta y responde con
      cifras de consultas predefinidas sobre la base consolidada, con filtros y fuente.
      Alcance: municipalidades distritales de Huancayo, vías urbanas y vecinales, 2023–2025.</p>
    <div className="sugeridas">{SUGERIDAS.map((e) => (
      <button key={e} className="secundario" onClick={() => preguntar(e)}>{e}</button>))}</div>
    <div className="pregunta">
      <input value={pregunta} maxLength={300} placeholder="Escriba su pregunta: ¿Cuánto devengó Sicaya en vías vecinales en 2024?"
        onChange={(e) => setPregunta(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && preguntar(pregunta)} />
      <button onClick={() => preguntar(pregunta)} disabled={cargando}>
        {cargando ? "Consultando…" : "Preguntar"}</button>
    </div>
    {historial.map((h, i) => (<article className="respuesta" key={i}>
      <p><strong>Pregunta:</strong> {h.p}</p>
      {h.error && <p role="alert">{h.error}</p>}
      {h.r && <>
        <p>{h.r.texto}</p>
        {h.r.tabla && <div className="envoltura-tabla"><table><thead><tr>
          {h.r.tabla.encabezados.map((e) => <th key={e}>{e}</th>)}</tr></thead>
          <tbody>{h.r.tabla.filas.map((f, j) => <tr key={j}>
            {f.map((v, k) => <td key={k}>{v}</td>)}</tr>)}</tbody></table></div>}
        <p className="trazabilidad">Filtros: {h.r.filtros}. Periodo: {h.r.periodo}.
          Unidad: {h.r.unidad}. Fuente: {h.r.fuente}.</p>
        {h.r.enlaceTablero && <p><a href={h.r.enlaceTablero}>Ver en el tablero</a></p>}
      </>}
    </article>))}
  </>);
}
