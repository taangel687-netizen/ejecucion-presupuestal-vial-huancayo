import { NextRequest, NextResponse } from "next/server";
import { cacheGet, cacheSet, presupuestoIAOk, rateLimitOk } from "@/lib/antiabuso";
import { responderConcepto } from "@/lib/conceptos";
import { guardarrailAlcance, resolverSeguimiento, sanitizarConsulta,
  sanitizarPlan, type TurnoHistorial } from "@/lib/contexto";
import { ejecutar } from "@/lib/consultas";
import { conversar } from "@/lib/conversacion";
import { cargarDatos } from "@/lib/datos";
import { planificarGroq, redactarGroq } from "@/lib/ia-razonamiento";
import { parsear } from "@/lib/parser-reglas";
import { interpretarGemini, interpretarGroq } from "@/lib/proveedores-ia";
import { componerRespuesta, esAnalitica, planLocal, validarRedaccion } from "@/lib/razonamiento";
import type { Respuesta } from "@/lib/tipos";

/**
 * Orden real de resolución: 0 conversación (saludos/ayuda, sin IA) ->
 * 1 conceptos con ejemplo calculado -> 2 guardarraíles de alcance ->
 * 3 seguimiento contra la consulta/plan anterior -> 4 analítica (plan
 * local o Groq planifica subconsultas; el servidor calcula; Groq redacta
 * sobre los resultados agregados con validación numérica) -> 5 caché ->
 * 6 parser por reglas -> 7 Groq interpreta una consulta (+ redacción
 * validada) -> 8 Gemini de respaldo -> 9 aclaración amable.
 * A la IA viajan la pregunta y, para redactar, los resultados agregados
 * ya calculados; nunca la base completa ni datos personales.
 */
async function conRedaccion(pregunta: string, r: Respuesta): Promise<Respuesta> {
  if (r.operacion === "Q08" || !r.tabla || !presupuestoIAOk()) return r;
  const resultados = `${r.texto}\n${r.tabla.filas.map((f) => f.join(" | ")).join("\n")}`;
  const texto = await redactarGroq(pregunta, resultados);
  if (!texto || !validarRedaccion(texto, resultados)) return r;
  return { ...r, texto,
    razonamiento: [...(r.razonamiento ?? []),
      "Interpreté su pregunta, calculé la cifra desde la base y redacté la explicación usando solo esos resultados."] };
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimitOk(ip)) return NextResponse.json(
    { error: "Va muy rápido: espere un minuto y seguimos consultando." },
    { status: 429 });
  const cuerpo = (await req.json().catch(() => ({}))) as
    { pregunta?: string; historial?: TurnoHistorial[] };
  const pregunta = cuerpo.pregunta;
  if (!pregunta?.trim()) return NextResponse.json(
    { error: "Escriba su pregunta y le respondo con la cifra." }, { status: 400 });
  if (pregunta.length > 300) return NextResponse.json(
    { error: "Su pregunta es muy larga (máximo 300 caracteres). ¿La acorta un poco?" },
    { status: 400 });

  // 0) Conversación (saludos, gracias, ayuda): sin gastar cuota de IA.
  const charla = conversar(pregunta);
  if (charla) return NextResponse.json(charla);

  const { filas, meta } = await cargarDatos();

  // 1) Conceptos («¿qué es el PIM?», agregado vs mediana) con ejemplo calculado.
  const concepto = responderConcepto(pregunta, filas, meta);
  if (concepto) return NextResponse.json(concepto);

  // 2) Guardarraíles de alcance ANTES del seguimiento: año fuera de
  //    2023–2025, avance físico, motivos, Provincial y temas ajenos se
  //    rechazan aunque haya contexto («¿y solo vecinales en 2022?»
  //    rechaza 2022, no hereda la consulta anterior).
  const guardarraíl = guardarrailAlcance(pregunta);
  if (guardarraíl) return NextResponse.json(guardarraíl);

  // 3) Seguimiento conversacional contra la consulta o el plan completo
  //    anterior («¿y en 2025?», «¿y solo vecinales?» tras comparar dos
  //    municipalidades en dos años conserva ambas y ambos años).
  const turnoAnterior = [...(cuerpo.historial ?? [])].reverse()
    .find((t) => sanitizarPlan(t?.plan) || sanitizarConsulta(t?.consulta));
  const seguimiento = resolverSeguimiento(pregunta,
    sanitizarConsulta(turnoAnterior?.consulta),
    sanitizarPlan(turnoAnterior?.plan));
  if (seguimiento?.limitacion) {
    return NextResponse.json(ejecutar(
      { operacion: "Q08", anios: [], municipalidad: null, municipalidad2: null,
        municipalidades: null, tipoVia: null, indicador: null, orden: null,
        limite: null, cui: null, confianza: 0.95,
        aclaracion: seguimiento.limitacion },
      filas, meta, "aclaracion"));
  }
  if (seguimiento) {
    if (seguimiento.consultas.length > 1) {
      const sub = seguimiento.consultas.map((c) =>
        ejecutar(c, filas, meta, "reglas"));
      return NextResponse.json(
        componerRespuesta(sub, [seguimiento.paso], "reglas", null));
    }
    const r = ejecutar(seguimiento.consulta, filas, meta, "reglas");
    return NextResponse.json({ ...r, razonamiento: [seguimiento.paso] });
  }

  const reglas = parsear(pregunta);

  // 4) Pregunta analítica: Groq planifica subconsultas (o plan local sin
  //    clave), el servidor calcula todo y Groq redacta con barrera numérica.
  if (esAnalitica(pregunta)) {
    // Patrón conocido (p. ej. 2 municipalidades × 2 años): manda el plan
    // local exacto; Groq planifica solo patrones no cubiertos y redacta.
    const local = planLocal(pregunta);
    const planIA = !local && presupuestoIAOk() ? await planificarGroq(pregunta) : null;
    const plan = local ?? planIA;
    if (plan) {
      const sub = plan.subconsultas.map((c) =>
        ejecutar(c, filas, meta, planIA ? "groq" : "reglas"));
      const resultados = sub.map((r) =>
        `${r.texto}\n${(r.tabla?.filas ?? []).map((f) => f.join(" | ")).join("\n")}`).join("\n");
      const redaccion = presupuestoIAOk()
        ? await redactarGroq(pregunta, resultados) : null;
      const via = planIA || (redaccion && validarRedaccion(redaccion, resultados))
        ? "groq" : "reglas";
      const r = componerRespuesta(sub, plan.pasos, via, redaccion);
      return NextResponse.json(r);
    }
  }

  const enCache = cacheGet(pregunta);
  if (enCache) return NextResponse.json({ ...enCache, via: "cache" } satisfies Respuesta);

  // 6) Parser por reglas (la caché es el paso 5, justo arriba)
  if (reglas.confianza >= 0.8) {
    const r = ejecutar(reglas, filas, meta, reglas.operacion === "Q08" ? "aclaracion" : "reglas");
    cacheSet(pregunta, r); return NextResponse.json(r);
  }
  // 7) Groq interpreta -> 8) Gemini de respaldo (solo si hay claves y queda presupuesto diario),
  //    con redacción razonada validada sobre el resultado calculado.
  if (presupuestoIAOk()) {
    const groq = await interpretarGroq(pregunta);
    if (groq && groq.confianza >= 0.5) {
      const r = await conRedaccion(pregunta, ejecutar(groq, filas, meta, "groq"));
      cacheSet(pregunta, r); return NextResponse.json(r);
    }
    const gemini = await interpretarGemini(pregunta);
    if (gemini && gemini.confianza >= 0.5) {
      const r = ejecutar(gemini, filas, meta, "gemini"); cacheSet(pregunta, r);
      return NextResponse.json(r);
    }
  }
  // 9) Degradación elegante: aclaración amable (nunca cifra inventada)
  const r = ejecutar({ ...reglas, operacion: "Q08" }, filas, meta, "aclaracion");
  return NextResponse.json(r);
}
