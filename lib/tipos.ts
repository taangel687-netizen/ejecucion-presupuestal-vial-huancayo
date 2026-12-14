import type { TipoVia } from "./catalogo";
export interface Fila {
  anio: number; municipalidad: string; cui: string; nombreProyecto: string;
  tipoVia: TipoVia; grupoFuncional: string;
  pia: number; pim: number; devengado: number;
}
export type Indicador = "pia" | "pim" | "devengado" | "porcentaje" | "saldo" | "variacion";
export type Operacion = "Q01"|"Q02"|"Q03"|"Q04"|"Q05"|"Q06"|"Q07"|"Q08";
export interface Consulta {
  operacion: Operacion; anios: number[]; municipalidad: string | null;
  municipalidad2?: string | null;
  /** Lista explícita de municipalidades a comparar/ordenar (3 o más). */
  municipalidades?: string[] | null;
  tipoVia: TipoVia | "ambas" | null;
  indicador: Indicador | null; orden: "asc" | "desc" | null;
  limite: number | null; cui: string | null; confianza: number;
  aclaracion: string | null;
}
export interface Agregado {
  pia: number; pim: number; devengado: number;
  porcentaje: number | null; saldo: number; variacion: number; nProyectos: number;
}
export interface Respuesta {
  texto: string; operacion: Operacion;
  via: "cache"|"reglas"|"groq"|"gemini"|"aclaracion"|"conversacion";
  filtros: string; periodo: string; unidad: string; fuente: string;
  tabla: { encabezados: string[]; filas: string[][] } | null;
  enlaceTablero: string | null;
  /** Preguntas de ejemplo clicables (conversación y aclaraciones). */
  ejemplos?: string[];
  /** Consulta estructurada ejecutada; la UI la devuelve para seguimientos. */
  consulta?: Consulta | null;
  /** Plan completo cuando la respuesta compuso varias subconsultas
   *  (comparación 2 municipalidades × 2 años, etc.): el seguimiento se
   *  resuelve contra TODAS, no solo contra la primera. */
  plan?: Consulta[] | null;
  /** Pasos del razonamiento, para el expandible «Cómo lo razoné». */
  razonamiento?: string[];
}
