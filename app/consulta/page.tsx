"use client";
import { useEffect, useRef, useState } from "react";
import type { Respuesta } from "@/lib/tipos";

const SUGERIDAS = ["¿Qué porcentaje ejecutó Pilcomayo en 2024?",
  "¿Cómo le fue al conjunto de distritos con sus caminos en 2024?",
  "¿Qué municipalidad dejó más saldo sin ejecutar en 2025?",
  "Compara vías urbanas y vecinales en 2025",
  "Proyectos viales de El Tambo en 2025",
  "¿Cuántas municipalidades tuvieron presupuesto vial en 2024?"];

/** Procedencia en tono discreto; el detalle técnico vive en Metodología. */
const VIA: Partial<Record<Respuesta["via"], string>> = {
  groq: "Interpretado con IA",
  gemini: "Interpretado con IA",
  reglas: "Respuesta directa de la base",
  cache: "Respuesta directa de la base",
};

/** Alineación por tipo de contenido, no por posición de columna. */
const esNumerica = (v: string) =>
  /^(−|-)?(S\/\s*)?[\d\s]+([.,]\d+)?\s*%?$/.test(v.trim()) ||
  v.includes("no aplicable");

export default function Consulta() {
  const [pregunta, setPregunta] = useState("");
  const [historial, setHistorial] = useState<{ p: string; r?: Respuesta; error?: string }[]>([]);
  const [cargando, setCargando] = useState(false);
  const ultimaRespuesta = useRef<HTMLElement | null>(null);
  const yaRespondio = useRef(false);
  // Al llegar una respuesta nueva, el foco va a ella (no en la carga inicial)
  // para que quien navega con teclado o lector de pantalla la encuentre.
  useEffect(() => {
    if (!historial.length) return;
    if (yaRespondio.current) ultimaRespuesta.current?.focus({ preventScroll: false });
    yaRespondio.current = true;
  }, [historial.length]);
  async function preguntar(texto: string) {
    const p = texto.trim(); if (!p || cargando) return;
    setCargando(true);
    try {
      const historialEnvio = historial.slice(-4)
        .map((h) => ({ pregunta: h.p, consulta: h.r?.consulta ?? null,
          plan: h.r?.plan ?? null }));
      const res = await fetch("/api/consulta", { method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pregunta: p, historial: historialEnvio }) });
      const j = await res.json();
      setHistorial((h) => [...h, { p, r: res.ok ? j : undefined,
        error: res.ok ? undefined : j.error ?? "Algo salió mal. Inténtelo de nuevo." }]);
      if (res.ok) setPregunta("");
    } catch {
      setHistorial((h) => [...h,
        { p, error: "No pude conectarme con el servidor. ¿Lo intentamos de nuevo?" }]);
    }
    setCargando(false);
  }
  return (<>
    <div className="intro">
      <p className="antetitulo">Consulta asistida</p>
      <h1>Pregunte como habla; le respondo con la cifra</h1>
      <p className="bajada">Soy el asistente del Observatorio Vial. Interpreto
        su pregunta y busco la respuesta en la base del MEF: presupuesto vial
        de las 27 municipalidades distritales de Huancayo, 2023–2025. Cada
        cifra muestra de dónde salió, y si algo está fuera de la base, se lo
        digo sin inventar números.</p>
    </div>

    <div className="herramienta">
      <h3>Su pregunta</h3>
      <p className="ambito">Empiece con un ejemplo o escriba la suya: una
        municipalidad, un año y la cifra que busca bastan. Y puede seguir la
        conversación: «¿y en 2025?», «¿y solo vecinales?», «compáralo con Sicaya».</p>
      <div className="sugeridas">{SUGERIDAS.map((e) => (
        <button key={e} type="button" className="secundario" disabled={cargando}
          onClick={() => preguntar(e)}>{e}</button>))}</div>
      <form className="pregunta" onSubmit={(e) => { e.preventDefault(); preguntar(pregunta); }}>
        <label className="etiqueta-pregunta" htmlFor="campo-pregunta">
          Escriba su pregunta</label>
        <input id="campo-pregunta" value={pregunta} maxLength={300}
          placeholder="¿Cuánto devengó Sicaya en vías vecinales en 2024?"
          onChange={(e) => setPregunta(e.target.value)} />
        <button type="submit" disabled={cargando || !pregunta.trim()}>
          {cargando ? "Buscando…" : "Preguntar"}</button>
      </form>
      {cargando && (
        <p className="cargando" role="status"><span className="rueda" aria-hidden="true" />
          Entendiendo su pregunta y buscando en la base…</p>)}
    </div>

    <div role="log" aria-live="polite" aria-label="Respuestas del asistente">
      {historial.map((h, i) => (
      <article className="respuesta" key={i} tabIndex={-1}
        ref={i === historial.length - 1 ? ultimaRespuesta : undefined}
        aria-label={`Respuesta ${i + 1} del asistente`}>
        <p className="pregunta-texto"><strong>Usted:</strong> {h.p}</p>
        {h.error && <p className="error" role="alert">{h.error}</p>}
        {h.r && <>
          <p className="texto">{h.r.texto}</p>
          {h.r.tabla && <div className="envoltura-tabla" tabIndex={0} role="region"
            aria-label="Tabla de resultados (con desplazamiento horizontal)"><table>
            <thead><tr>{h.r.tabla.encabezados.map((e, k) => (
              <th key={e} scope="col"
                className={h.r!.tabla!.filas.some((f) => esNumerica(f[k] ?? "")) && k > 0
                  ? "num" : undefined}>{e}</th>))}</tr></thead>
            <tbody>{h.r.tabla.filas.map((f, j) => <tr key={j}>
              {f.map((v, k) => <td key={k}
                className={k > 0 && esNumerica(v) ? "num" : undefined}>{v}</td>)}</tr>)}</tbody>
          </table></div>}
          {h.r.ejemplos && <div className="sugeridas ejemplos-respuesta">
            {h.r.ejemplos.map((e) => (
              <button key={e} type="button" className="secundario" disabled={cargando}
                onClick={() => preguntar(e)}>{e}</button>))}</div>}
          {h.r.operacion !== "Q08" && h.r.via !== "conversacion" &&
            h.r.via !== "aclaracion" && h.r.filtros && (
            <details className="trazabilidad-compacta">
              <summary>Cómo llegué a esta cifra · {h.r.filtros} · {h.r.periodo}
                {VIA[h.r.via] ? ` · ${VIA[h.r.via]}` : ""}</summary>
              <dl className="trazabilidad">
                <div><dt>Ámbito</dt><dd>{h.r.filtros}</dd></div>
                <div><dt>Periodo</dt><dd>{h.r.periodo}</dd></div>
                <div><dt>Unidad</dt><dd>{h.r.unidad}</dd></div>
                <div><dt>Fuente</dt><dd>{h.r.fuente}</dd></div>
              </dl>
            </details>)}
          {h.r.razonamiento && h.r.razonamiento.length > 0 && (
            <details className="trazabilidad-compacta">
              <summary>Cómo lo razoné</summary>
              <ol className="razonamiento">
                {h.r.razonamiento.map((paso, k) => <li key={k}>{paso}</li>)}
              </ol>
            </details>)}
          {h.r.enlaceTablero && <p><a href={h.r.enlaceTablero}>Ver este ámbito en el explorador</a></p>}
        </>}
      </article>))}
    </div>
  </>);
}
