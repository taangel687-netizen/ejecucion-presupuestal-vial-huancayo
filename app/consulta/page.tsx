"use client";
import { useState } from "react";
import type { Respuesta } from "@/lib/tipos";

const SUGERIDAS = ["¿Qué porcentaje ejecutó Pilcomayo en 2024?",
  "Compara vías urbanas y vecinales en 2025",
  "¿Qué municipalidades tuvieron mayor saldo en 2023?",
  "¿Cómo evolucionó el devengado vial entre 2023 y 2025?",
  "Proyectos viales de El Tambo en 2025",
  "¿Cuántas municipalidades tuvieron presupuesto vial en 2024?"];

const VIA: Record<Respuesta["via"], { texto: string; ia: boolean }> = {
  groq: { texto: "Interpretado con IA (Groq)", ia: true },
  gemini: { texto: "Interpretado con IA (Gemini)", ia: true },
  reglas: { texto: "Interpretado por reglas", ia: false },
  cache: { texto: "Respuesta en caché", ia: false },
  aclaracion: { texto: "Necesita aclaración", ia: false },
};

/** Alineación por tipo de contenido, no por posición de columna. */
const esNumerica = (v: string) =>
  /^(−|-)?(S\/\s*)?[\d\s]+([.,]\d+)?\s*%?$/.test(v.trim()) ||
  v.includes("no aplicable");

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
      setHistorial((h) => [...h, { p, r: res.ok ? j : undefined,
        error: res.ok ? undefined : j.error ?? "Error al consultar." }]);
      if (res.ok) setPregunta("");
    } catch {
      setHistorial((h) => [...h,
        { p, error: "No se pudo conectar con el servidor. Inténtelo de nuevo." }]);
    }
    setCargando(false);
  }
  return (<>
    <div className="intro">
      <p className="antetitulo">Consulta asistida</p>
      <h1>Pregunte en lenguaje natural; la cifra sale de la base</h1>
      <p className="bajada">El asistente interpreta su pregunta y responde con
        consultas predefinidas sobre la base consolidada, mostrando qué entendió,
        filtros, periodo, unidad y fuente. Alcance: municipalidades distritales
        de Huancayo, vías urbanas y vecinales, 2023–2025. Si la pregunta está
        fuera del alcance, lo declara y no inventa cifras.</p>
    </div>

    <div className="herramienta">
      <h3>Su pregunta</h3>
      <p className="ambito">Empiece con un ejemplo o escriba la suya indicando
        municipalidad, año e indicador.</p>
      <div className="sugeridas">{SUGERIDAS.map((e) => (
        <button key={e} type="button" className="secundario" disabled={cargando}
          onClick={() => preguntar(e)}>{e}</button>))}</div>
      <form className="pregunta" onSubmit={(e) => { e.preventDefault(); preguntar(pregunta); }}>
        <label className="saltar" htmlFor="campo-pregunta">Escriba su pregunta</label>
        <input id="campo-pregunta" value={pregunta} maxLength={300}
          placeholder="¿Cuánto devengó Sicaya en vías vecinales en 2024?"
          onChange={(e) => setPregunta(e.target.value)} />
        <button type="submit" disabled={cargando || !pregunta.trim()}>
          {cargando ? "Consultando…" : "Preguntar"}</button>
      </form>
      {cargando && (
        <p className="cargando" role="status"><span className="rueda" aria-hidden="true" />
          Interpretando la pregunta y consultando la base…</p>)}
    </div>

    <div aria-live="polite">
      {historial.map((h, i) => (<article className="respuesta" key={i}>
        <p className="pregunta-texto"><strong>Pregunta:</strong> {h.p}</p>
        {h.error && <p className="error" role="alert">{h.error}</p>}
        {h.r && <>
          <p className="entendi">Entendí:
            <span className="pildora">{h.r.filtros}</span>
            <span className="pildora">{h.r.periodo}</span>
            <span className={`insignia${VIA[h.r.via].ia ? " ia" : ""}`}>
              {VIA[h.r.via].texto}</span>
          </p>
          <p className="texto">{h.r.texto}</p>
          {h.r.tabla && <div className="envoltura-tabla"><table>
            <thead><tr>{h.r.tabla.encabezados.map((e, k) => (
              <th key={e} scope="col"
                className={h.r!.tabla!.filas.some((f) => esNumerica(f[k] ?? "")) && k > 0
                  ? "num" : undefined}>{e}</th>))}</tr></thead>
            <tbody>{h.r.tabla.filas.map((f, j) => <tr key={j}>
              {f.map((v, k) => <td key={k}
                className={k > 0 && esNumerica(v) ? "num" : undefined}>{v}</td>)}</tr>)}</tbody>
          </table></div>}
          <dl className="trazabilidad">
            <div><dt>Filtros</dt><dd>{h.r.filtros}</dd></div>
            <div><dt>Periodo</dt><dd>{h.r.periodo}</dd></div>
            <div><dt>Unidad</dt><dd>{h.r.unidad}</dd></div>
            <div><dt>Fuente</dt><dd>{h.r.fuente}</dd></div>
          </dl>
          {h.r.enlaceTablero && <p><a href={h.r.enlaceTablero}>Ver este ámbito en el explorador</a></p>}
        </>}
      </article>))}
    </div>
  </>);
}
