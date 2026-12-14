import { normalizar } from "./catalogo";
import type { Respuesta } from "./tipos";
// Estado en memoria por instancia (suficiente para el prototipo en Vercel Hobby;
// el tablero es de solo lectura y la base histórica no cambia entre cargas).
const porIp = new Map<string, number[]>();
const cacheResp = new Map<string, Respuesta>();
let diaIA = "", llamadasIA = 0;
export function rateLimitOk(ip: string, ahora = Date.now()): boolean {
  const marcas = (porIp.get(ip) ?? []).filter((t) => ahora - t < 86_400_000);
  const ultimoMinuto = marcas.filter((t) => ahora - t < 60_000).length;
  if (ultimoMinuto >= 10 || marcas.length >= 100) { porIp.set(ip, marcas); return false; }
  marcas.push(ahora); porIp.set(ip, marcas); return true;
}
export const cacheGet = (pregunta: string) => cacheResp.get(normalizar(pregunta));
export function cacheSet(pregunta: string, r: Respuesta) {
  if (cacheResp.size > 500) cacheResp.clear();
  cacheResp.set(normalizar(pregunta), r);
}
/** Presupuesto diario interno: al agotarse, degradación a solo-reglas. */
export function presupuestoIAOk(): boolean {
  const hoy = new Date().toISOString().slice(0, 10);
  if (diaIA !== hoy) { diaIA = hoy; llamadasIA = 0; }
  const tope = Number(process.env.IA_PRESUPUESTO_DIARIO ?? 800);
  if (llamadasIA >= tope) return false;
  llamadasIA++; return true;
}
