import { JSON_SCHEMA, PROMPT_SISTEMA, validarConsultaIA } from "./esquema";
import { MUNICIPALIDADES } from "./catalogo";
import type { Consulta } from "./tipos";
const diccionario = MUNICIPALIDADES.map((m) => m.distrito).join(", ");
const promptUsuario = (p: string) =>
  `Municipalidades válidas: ${diccionario}. Años válidos: 2023, 2024, 2025.\nPregunta: ${p}`;

const FORMATO_JSON_GROQ = `Responde SOLO con un objeto JSON válido, sin texto adicional ni bloques de código, con exactamente estos campos:
{"operacion":"Q01|Q02|Q03|Q04|Q05|Q06|Q07|Q08","anios":[2023,2024,2025],"municipalidad":"nombre del distrito o null","tipo_via":"urbana|vecinal|ambas|null","indicador":"pia|pim|devengado|porcentaje|saldo|variacion|null","orden":"asc|desc|null","limite":"entero de 1 a 27 o null","cui":"7 dígitos o null","confianza":"número de 0 a 1","aclaracion":"texto breve o null"}
Incluye en "anios" solo los años pedidos (2023, 2024 o 2025). Usa null en todo campo que no aplique.
El campo "municipalidad" debe ser exactamente uno de los distritos válidos indicados o null; nunca inventes ni abrevies el nombre. El campo "confianza" debe ser 0.9 cuando la pregunta es clara y se puede interpretar sin ambigüedad; usa un valor menor solo si la pregunta es ambigua o falta información.`;

/** Groq (principal): openai/gpt-oss-120b, JSON libre validado. Sin clave -> null. */
export async function interpretarGroq(pregunta: string): Promise<Consulta | null> {
  const key = process.env.GROQ_API_KEY; if (!key) return null;
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
        reasoning_effort: "low", max_completion_tokens: 1000, temperature: 0,
        messages: [{ role: "system", content: `${PROMPT_SISTEMA}\n${FORMATO_JSON_GROQ}` },
                   { role: "user", content: promptUsuario(pregunta) }],
        response_format: { type: "json_object" } }) });
    if (!res.ok) { console.error(`Groq HTTP ${res.status}`); return null; }
    const j = await res.json();
    const crudo: unknown = JSON.parse(j.choices?.[0]?.message?.content ?? "null");
    const consulta = validarConsultaIA(crudo);
    if (consulta) {
      console.log(`Groq OK: operacion=${consulta.operacion} confianza=${consulta.confianza}`);
    } else {
      const claves = crudo && typeof crudo === "object" ? Object.keys(crudo) : [];
      console.error(`Groq JSON no válido: campos recibidos [${claves.join(", ")}]`);
    }
    return consulta;
  } catch (e) {
    console.error(`Groq error: ${e instanceof Error ? e.name : "desconocido"}`);
    return null;
  }
}
/** Gemini Flash-Lite (respaldo), mismo esquema. Sin clave -> null. */
export async function interpretarGemini(pregunta: string): Promise<Consulta | null> {
  const key = process.env.GEMINI_API_KEY; if (!key) return null;
  const modelo = process.env.GEMINI_MODEL ?? "gemini-2.5-flash-lite";
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
      { method: "POST", signal: AbortSignal.timeout(8000),
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: PROMPT_SISTEMA }] },
          contents: [{ parts: [{ text: promptUsuario(pregunta) }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 300,
            responseMimeType: "application/json", responseJsonSchema: JSON_SCHEMA } }) });
    if (!res.ok) return null;
    const j = await res.json();
    const texto = j.candidates?.[0]?.content?.parts?.[0]?.text ?? "null";
    return validarConsultaIA(JSON.parse(texto));
  } catch { return null; }
}
