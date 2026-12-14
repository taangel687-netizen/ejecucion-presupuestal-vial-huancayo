import { JSON_SCHEMA, PROMPT_SISTEMA, validarConsultaIA } from "./esquema";
import { MUNICIPALIDADES } from "./catalogo";
import type { Consulta } from "./tipos";
const diccionario = MUNICIPALIDADES.map((m) => m.distrito).join(", ");
const promptUsuario = (p: string) =>
  `Municipalidades válidas: ${diccionario}. Años válidos: 2023, 2024, 2025.\nPregunta: ${p}`;

/** Groq (principal): openai/gpt-oss-120b, JSON Schema cerrado. Sin clave -> null. */
export async function interpretarGroq(pregunta: string): Promise<Consulta | null> {
  const key = process.env.GROQ_API_KEY; if (!key) return null;
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
        reasoning_effort: "low", max_completion_tokens: 300, temperature: 0,
        messages: [{ role: "system", content: PROMPT_SISTEMA },
                   { role: "user", content: promptUsuario(pregunta) }],
        response_format: { type: "json_schema",
          json_schema: { name: "consulta", strict: true, schema: JSON_SCHEMA } } }) });
    if (!res.ok) return null; // 429/5xx -> respaldo Gemini
    const j = await res.json();
    return validarConsultaIA(JSON.parse(j.choices?.[0]?.message?.content ?? "null"));
  } catch { return null; }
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
