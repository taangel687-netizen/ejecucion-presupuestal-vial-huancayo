import { cargarDatos } from "@/lib/datos";
export const dynamic = "force-dynamic";

export default async function Metodologia() {
  const { meta } = await cargarDatos();
  return (<>
    <div className="intro">
      <p className="antetitulo">Metodología y fuentes</p>
      <h1>Cómo se construyó la base y cómo responde el asistente</h1>
      <p>Criterios de inclusión, indicadores, fuentes oficiales y límites del prototipo,
        para que cualquier cifra del tablero o de la consulta asistida pueda verificarse.</p>
    </div>

    <section className="bloque">
      <h2>Alcance</h2>
      <p>Proyectos de inversión en vías urbanas y vecinales registrados en los pliegos
        de las 27 municipalidades distritales de la provincia de Huancayo (excluida la
        Municipalidad Provincial), ejercicios 2023, 2024 y 2025.</p>
      <ul className="lista">
        <li>El tipo de vía se define por la tipología de la ficha de inversión y el objeto
          vial, no solo por el grupo funcional presupuestal (hay vías urbanas codificadas
          fuera del grupo 0074).</li>
        <li>Unidad de análisis: año fiscal × municipalidad × CUI, tras consolidar el
          detalle presupuestal.</li>
        <li>Se excluyen IOARR, mantenimiento rutinario y registros genéricos sin CUI
          verificable en el Banco de Inversiones.</li>
      </ul>
    </section>

    <section className="bloque">
      <h2>Indicadores</h2>
      <p className="descripcion">Definiciones operativas usadas en el tablero y en la consulta asistida. Montos en soles corrientes.</p>
      <div className="definiciones">
        <div className="definicion"><h3>PIA</h3>
          <p>Presupuesto institucional de apertura: monto aprobado al iniciar el ejercicio.</p></div>
        <div className="definicion"><h3>PIM</h3>
          <p>Presupuesto institucional modificado: monto vigente tras las modificaciones del ejercicio.</p></div>
        <div className="definicion"><h3>Devengado</h3>
          <p>Monto devengado anual registrado en el pliego de la municipalidad.</p></div>
        <div className="definicion"><h3>Saldo por devengar</h3>
          <p>Parte del PIM que no llegó a devengarse en el ejercicio.</p></div>
      </div>
      <p className="formula">% de ejecución = devengado ÷ PIM × 100 &nbsp;·&nbsp; Saldo = PIM − devengado &nbsp;·&nbsp; Variación = PIM − PIA</p>
      <p>Si PIM = 0, el porcentaje es no aplicable. En agregados se suman primero los
        montos y luego se calcula el porcentaje (ponderado); nunca se promedian porcentajes.</p>
    </section>

    <div className="rejilla-2">
      <section className="bloque">
        <h2>Fuentes</h2>
        <ul className="lista">
          <li>Ministerio de Economía y Finanzas (MEF), Datos Abiertos: dataset «Presupuesto y
            ejecución de gasto – Devengado mensual», archivos anuales 2023, 2024 y 2025.</li>
          <li>Banco de Inversiones (DETALLE_INVERSIONES): verificación de CUI y tipo de inversión.</li>
        </ul>
        <p>Base vigente en esta pantalla: {meta.fuente}. La fecha de extracción y la versión
          de la base se registran en la tabla de carga (Supabase) y en la bitácora del ETL.</p>
      </section>
      <section className="bloque">
        <h2>Límites</h2>
        <ul className="lista">
          <li>No mide avance físico de obra, calidad constructiva ni razones de la ejecución.</li>
          <li>El presupuesto anual de un proyecto no es su costo total de inversión.</li>
          <li>La ubicación física de una obra y el pliego que registra su presupuesto pueden
            no coincidir; el estudio sigue el pliego.</li>
        </ul>
      </section>
    </div>

    <section className="bloque">
      <h2>Cómo funciona el asistente</h2>
      <p>La inteligencia artificial solo interpreta la pregunta y devuelve filtros en un
        formato cerrado (operación Q01–Q08, año, municipalidad, tipo de vía, indicador).
        Ninguna cifra la genera el modelo: toda cifra sale de consultas predefinidas sobre
        la base consolidada, las mismas del tablero.</p>
      <p>Orden de resolución: caché, parser por reglas, Groq (openai/gpt-oss-120b),
        Gemini Flash-Lite y, si todo falla, aclaración. Solo viaja la pregunta del usuario
        a la API de IA; nunca la base de datos ni datos personales. Si la pregunta es
        ambigua o está fuera del alcance (otro año, avance físico, causas), el asistente
        lo declara y no inventa cifras.</p>
    </section>
  </>);
}
