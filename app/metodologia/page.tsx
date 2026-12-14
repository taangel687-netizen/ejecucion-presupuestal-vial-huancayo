import { cargarDatos } from "@/lib/datos";
export const dynamic = "force-dynamic";
export default async function Metodologia() {
  const { meta } = await cargarDatos();
  return (<>
    <h2>Metodología y fuentes</h2>
    <section className="bloque"><h2>Alcance</h2>
      <p>Proyectos de inversión en vías urbanas y vecinales registrados en los pliegos
      de las 27 municipalidades distritales de la provincia de Huancayo (excluida la
      Municipalidad Provincial), ejercicios 2023, 2024 y 2025. El tipo de vía se define
      por la tipología de la ficha de inversión y el objeto vial, no solo por el grupo
      funcional presupuestal (hay vías urbanas codificadas fuera del grupo 0074).
      Unidad de análisis: año fiscal × municipalidad × CUI, tras consolidar el detalle
      presupuestal. Se excluyen IOARR, mantenimiento rutinario y registros genéricos sin
      CUI verificable en el Banco de Inversiones.</p></section>
    <section className="bloque"><h2>Indicadores</h2>
      <p>PIA: presupuesto institucional de apertura. PIM: presupuesto institucional
      modificado. Devengado: monto devengado anual. Porcentaje de ejecución =
      devengado/PIM×100; si PIM = 0, no aplicable. Saldo por devengar = PIM − devengado.
      Variación = PIM − PIA. En agregados se suman los montos y luego se calcula el
      porcentaje (ponderado); nunca se promedian porcentajes. Montos en soles corrientes.</p></section>
    <section className="bloque"><h2>Fuentes</h2>
      <p>Ministerio de Economía y Finanzas (MEF), Datos Abiertos: dataset «Presupuesto y
      ejecución de gasto – Devengado mensual», archivos anuales 2023, 2024 y 2025; Banco
      de Inversiones (DETALLE_INVERSIONES) para verificar CUI y tipo de inversión.
      Base vigente en esta pantalla: {meta.fuente}. La fecha de extracción y la versión
      de la base se registran en la tabla de carga (Supabase) y en la bitácora del ETL.</p></section>
    <section className="bloque"><h2>Cómo funciona el asistente</h2>
      <p>La inteligencia artificial solo interpreta la pregunta y devuelve filtros en un
      formato cerrado (operación Q01–Q08, año, municipalidad, tipo de vía, indicador).
      Ninguna cifra la genera el modelo: toda cifra sale de consultas predefinidas sobre
      la base consolidada, las mismas del tablero. El orden de resolución es: caché,
      parser por reglas, Groq (openai/gpt-oss-120b), Gemini Flash-Lite y, si todo falla,
      aclaración. Solo viaja la pregunta del usuario a la API de IA; nunca la base de
      datos ni datos personales. Si la pregunta es ambigua o está fuera del alcance
      (otro año, avance físico, causas), el asistente lo declara y no inventa cifras.</p></section>
    <section className="bloque"><h2>Límites</h2>
      <p>Este prototipo no mide avance físico de obra, calidad constructiva ni razones de
      la ejecución. El presupuesto anual de un proyecto no es su costo total de inversión.
      La ubicación física de una obra y el pliego que registra su presupuesto pueden no
      coincidir; el estudio sigue el pliego.</p></section>
  </>);
}
