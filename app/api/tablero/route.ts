import { NextRequest, NextResponse } from "next/server";
import { agregar, filtrar } from "@/lib/calculos";
import { cargarDatos } from "@/lib/datos";
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const { filas, meta } = await cargarDatos();
  const sel = filtrar(filas, {
    anios: q.get("anio") ? [Number(q.get("anio"))] : undefined,
    municipalidad: q.get("municipalidad"), tipoVia: q.get("tipo"), cui: q.get("cui") });
  return NextResponse.json({ agregado: agregar(sel), filas: sel, meta });
}
