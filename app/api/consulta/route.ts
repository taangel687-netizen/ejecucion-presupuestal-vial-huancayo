import { NextRequest, NextResponse } from "next/server";
import { cacheGet, cacheSet, presupuestoIAOk, rateLimitOk } from "@/lib/antiabuso";
import { fueraDeTema } from "@/lib/alcance";
import { responderConcepto } from "@/lib/conceptos";
import { resolverSeguimiento, sanitizarConsulta, type TurnoHistorial } from "@/lib/contexto";
import { ejecutar } from "@/lib/consultas";
import { conversar } from "@/lib/conversacion";
import { cargarDatos } from "@/lib/datos";
import { planificarGroq, redactarGroq } from "@/lib/ia-razonamiento";
import { parsear } from "@/lib/parser-reglas";
import { interpretarGemini, interpretarGroq } from "@/lib/proveedores-ia";
import { componerRespuesta, esAnalitica, planLocal, validarRedaccion } from "@/lib/razonamiento";
import type { Respuesta } from "@/lib/tipos";

/** Redacción razonada de Groq sobre cifras ya calculadas, con barrera numérica. */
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

  // 2) Seguimiento conversacional contra la consulta anterior («¿y en 2025?»).
  const anterior = [...(cuerpo.historial ?? [])].reverse()
    .map((t) => sanitizarConsulta(t?.consulta)).find(Boolean) ?? null;
  const seguimiento = resolverSeguimiento(pregunta, anterior);
  if (seguimiento) {
    const r = ejecutar(seguimiento.consulta, filas, meta, "reglas");
    return NextResponse.json({ ...r, razonamiento: [seguimiento.paso] });
  }

  // Alcance cerrado: jailbreak y temas ajenos, sin gastar Groq.
  const ajeno = fueraDeTema(pregunta);
  if (ajeno) return NextResponse.json(ajeno);

  // Fuera de alcance explícito (motivos, avance físico, otro año, Provincial):
  // se declara sin cifra antes de planificar, para no insinuar causas.
  const reglas = parsear(pregunta);
  if (reglas.operacion === "Q08" && reglas.confianza >= 0.9)
    return NextResponse.json(ejecutar(reglas, filas, meta, "aclaracion"));

  // 3) Pregunta analítica: Groq planifica subconsultas (o plan local sin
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

  // 4) Parser por reglas
  if (reglas.confianza >= 0.8) {
    const r = ejecutar(reglas, filas, meta, reglas.operacion === "Q08" ? "aclaracion" : "reglas");
    cacheSet(pregunta, r); return NextResponse.json(r);
  }
  // 5) Groq -> 6) Gemini (solo si hay claves y queda presupuesto diario),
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
  // 7) Degradación elegante: aclaración amable (nunca cifra inventada)
  const r = ejecutar({ ...reglas, operacion: "Q08" }, filas, meta, "aclaracion");
  return NextResponse.json(r);
}
