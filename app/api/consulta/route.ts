import { NextRequest, NextResponse } from "next/server";
import { cacheGet, cacheSet, presupuestoIAOk, rateLimitOk } from "@/lib/antiabuso";
import { ejecutar } from "@/lib/consultas";
import { cargarDatos } from "@/lib/datos";
import { parsear } from "@/lib/parser-reglas";
import { interpretarGemini, interpretarGroq } from "@/lib/proveedores-ia";
import type { Respuesta } from "@/lib/tipos";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimitOk(ip)) return NextResponse.json(
    { error: "Demasiadas preguntas seguidas. Espere un minuto e inténtelo de nuevo." },
    { status: 429 });
  const { pregunta } = (await req.json().catch(() => ({}))) as { pregunta?: string };
  if (!pregunta?.trim()) return NextResponse.json({ error: "Escriba una pregunta." }, { status: 400 });
  if (pregunta.length > 300) return NextResponse.json(
    { error: "La pregunta supera los 300 caracteres." }, { status: 400 });

  const enCache = cacheGet(pregunta);
  if (enCache) return NextResponse.json({ ...enCache, via: "cache" } satisfies Respuesta);

  const { filas, meta } = await cargarDatos();
  // 1) Parser por reglas (incluye fuera de alcance sin gastar cuota)
  const reglas = parsear(pregunta);
  if (reglas.confianza >= 0.8) {
    const r = ejecutar(reglas, filas, meta, reglas.operacion === "Q08" ? "aclaracion" : "reglas");
    cacheSet(pregunta, r); return NextResponse.json(r);
  }
  // 2) Groq -> 3) Gemini (solo si hay claves y queda presupuesto diario)
  if (presupuestoIAOk()) {
    const groq = await interpretarGroq(pregunta);
    if (groq && groq.confianza >= 0.5) {
      const r = ejecutar(groq, filas, meta, "groq"); cacheSet(pregunta, r);
      return NextResponse.json(r);
    }
    const gemini = await interpretarGemini(pregunta);
    if (gemini && gemini.confianza >= 0.5) {
      const r = ejecutar(gemini, filas, meta, "gemini"); cacheSet(pregunta, r);
      return NextResponse.json(r);
    }
  }
  // 4) Degradación elegante: aclaración de reglas (nunca cifra inventada)
  const r = ejecutar({ ...reglas, operacion: "Q08" }, filas, meta, "aclaracion");
  return NextResponse.json(r);
}
