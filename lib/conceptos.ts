import { medianaMunicipalConN } from "./agregaciones";
import { agregar, filtrar } from "./calculos";
import { normalizar } from "./catalogo";
import type { MetaDatos } from "./consultas";
import { porcentaje, soles } from "./formato";
import type { Fila, Respuesta } from "./tipos";

const base = (meta: MetaDatos, texto: string, paso: string): Respuesta => ({
  texto, operacion: "Q01", via: "reglas",
  filtros: "ejemplo calculado: Municipalidad Distrital de Pilcomayo, vías urbanas y vecinales",
  periodo: "2024", unidad: "soles corrientes", fuente: meta.fuente,
  tabla: null, enlaceTablero: "/?anio=2024&municipalidad=Pilcomayo",
  razonamiento: [paso], consulta: null,
});

/**
 * Preguntas de concepto con explicación y ejemplo calculado de la base.
 * null = no es pregunta de concepto.
 */
export function responderConcepto(pregunta: string, filas: Fila[],
    meta: MetaDatos): Respuesta | null {
  const t = normalizar(pregunta);
  // Un año fuera de 2023–2025 no se «explica» como concepto: lo rechaza el
  // guardarraíl de alcance que corre después en la ruta.
  const aniosFuera = [...t.matchAll(/\b(19|20)\d{2}\b/g)]
    .map((x) => Number(x[0])).filter((a) => ![2023, 2024, 2025].includes(a));
  if (aniosFuera.length) return null;
  const pil = agregar(filtrar(filas, { anios: [2024], municipalidad: "Pilcomayo" }));
  const ejemplo = `Ejemplo real, Pilcomayo en 2024: PIA ${soles(pil.pia)}, ` +
    `PIM ${soles(pil.pim)}, devengado ${soles(pil.devengado)}, ` +
    `ejecución ${porcentaje(pil.porcentaje)} y saldo ${soles(pil.saldo)}.`;

  // Agregado vs mediana (la pregunta analítica clásica de este estudio)
  if (/\b(mediana)\b/.test(t) && /\b(agregado|promedio|provincia|menor|mayor|diferencia|por que)\b/.test(t)) {
    const anio = [2023, 2024, 2025].find((a) => t.includes(String(a))) ?? 2025;
    const agg = agregar(filtrar(filas, { anios: [anio] }));
    const { porcentaje: med, n } = medianaMunicipalConN(filas, anio);
    const top = [...new Set(filas.filter((f) => f.anio === anio).map((f) => f.municipalidad))]
      .map((mun) => ({ mun, a: agregar(filtrar(filas, { anios: [anio], municipalidad: mun })) }))
      .sort((x, y) => y.a.saldo - x.a.saldo).slice(0, 3);
    const r = base(meta,
      `Porque miden cosas distintas. El agregado de ${anio} es ` +
      `${porcentaje(agg.porcentaje)}: suma el devengado registrado ese año ` +
      `(${soles(agg.devengado)}) y lo divide entre el PIM total ` +
      `(${soles(agg.pim)}), así que los distritos con presupuestos grandes ` +
      `pesan más. La mediana es ${porcentaje(med)}: es la municipalidad ` +
      `del medio cuando se ordenan las ${n} municipalidades con PIM mayor ` +
      `que cero en ${anio} (n = ${n} de las 27 distritales; las demás no ` +
      `tuvieron registro vial con PIM mayor que cero ese año) por su ` +
      `porcentaje, sin importar su tamaño. Si los distritos grandes ` +
      `ejecutan menos, el agregado ` +
      `queda por debajo de la mediana, como pasa en ${anio}: solo ` +
      `${top.map((x) => x.mun).join(", ")} concentran ` +
      `${soles(top.reduce((s, x) => s + x.a.saldo, 0))} del saldo de ` +
      `${soles(agg.saldo)}. En resumen: la municipalidad típica ejecuta ` +
      `mejor que el conjunto, porque el saldo vive en pocos distritos grandes.`,
      `Calculé el agregado ponderado y la mediana municipal de ${anio} y el saldo de los tres distritos con mayor saldo.`);
    r.filtros = "todas las municipalidades distritales del ámbito, vías urbanas y vecinales";
    r.periodo = String(anio); r.enlaceTablero = `/?anio=${anio}`;
    return r;
  }

  if (!/\b(que es|que significa|significado|definicion|para que sirve|que quiere decir)\b/.test(t))
    return null;
  if (/\bpim\b/.test(t)) return base(meta,
    `El PIM es el Presupuesto Institucional Modificado: el presupuesto ` +
    `final que una municipalidad tuvo disponible en el año, después de ` +
    `todos los cambios (transferencias, incorporaciones, recortes). Es el ` +
    `denominador del porcentaje de ejecución. ${ejemplo}`,
    "Definí el PIM y lo ilustré con las cifras calculadas de Pilcomayo 2024.");
  if (/\bpia\b/.test(t)) return base(meta,
    `El PIA es el Presupuesto Institucional de Apertura: lo que se aprobó ` +
    `al empezar el año, antes de cualquier modificación. Compararlo con ` +
    `el PIM muestra cuánto creció (o se recortó) el presupuesto durante ` +
    `el ejercicio. ${ejemplo}`,
    "Definí el PIA y lo ilustré con las cifras calculadas de Pilcomayo 2024.");
  if (/\bdeveng/.test(t)) return base(meta,
    `El devengado es el gasto ya reconocido: la municipalidad recibió el ` +
    `bien o servicio, o la obra avanzó, y la obligación de pago quedó ` +
    `registrada en el SIAF. No es necesariamente dinero ya pagado, pero ` +
    `sí es el avance presupuestal real del año. ${ejemplo}`,
    "Definí el devengado y lo ilustré con las cifras calculadas de Pilcomayo 2024.");
  if (/\bsaldo\b/.test(t)) return base(meta,
    `El saldo por devengar es la parte del PIM que no se llegó a ejecutar ` +
    `en el año: saldo = PIM − devengado. Ojo, es un saldo presupuestal ` +
    `del ejercicio, no el costo que falta para terminar la obra. ${ejemplo}`,
    "Definí el saldo y lo ilustré con las cifras calculadas de Pilcomayo 2024.");
  if (/\b(porcentaje|ejecucion)\b/.test(t)) return base(meta,
    `El porcentaje de ejecución es devengado ÷ PIM × 100. En este ` +
    `observatorio siempre se calcula ponderado por montos (se suman los ` +
    `soles y luego se divide), nunca promediando porcentajes, porque un ` +
    `distrito con presupuesto grande debe pesar más que uno pequeño. ${ejemplo}`,
    "Definí el porcentaje ponderado y lo ilustré con Pilcomayo 2024.");
  if (/\bcui\b/.test(t)) return base(meta,
    `El CUI es el Código Único de Inversiones: el número que identifica a ` +
    `cada proyecto en el Banco de Inversiones (Invierte.pe). Con él se ` +
    `puede seguir un proyecto entre años; por ejemplo, el CUI 2468388 es ` +
    `la avenida Mariscal Cáceres en Pilcomayo.`,
    "Definí el CUI con el proyecto de control del estudio.");
  if (/\b(vecinal|urbana)\b/.test(t)) return base(meta,
    `Las vías urbanas son las calles y avenidas dentro de la ciudad; las ` +
    `vecinales son los caminos que conectan centros poblados y zonas ` +
    `rurales del distrito. En la base, el tipo de vía se verificó proyecto ` +
    `por proyecto en el Banco de Inversiones, no solo por el código ` +
    `presupuestal. ${ejemplo}`,
    "Expliqué la diferencia urbana/vecinal según la metodología del estudio.");
  return null;
}
