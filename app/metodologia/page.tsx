import Link from "next/link";
import { agregar, filtrar } from "@/lib/calculos";
import { cargarDatos } from "@/lib/datos";
import { porcentaje, soles } from "@/lib/formato";
export const dynamic = "force-dynamic";

export default async function Metodologia() {
  const { filas, meta } = await cargarDatos();
  const nCui = new Set(filas.map((f) => f.cui)).size;
  const nMun = new Set(filas.map((f) => f.municipalidad)).size;
  const sinPim = filas.filter((f) => f.pim === 0).length;
  const pilcomayo2024 = agregar(filtrar(filas,
    { anios: [2024], municipalidad: "Pilcomayo" }));
  return (<>
    <div className="intro">
      <p className="antetitulo">Metodología y fuentes</p>
      <h1>Cómo se construyó la base y cómo responde el asistente</h1>
      <p className="bajada">Criterios de inclusión, indicadores, fuentes oficiales
        y límites del prototipo, para que cualquier cifra del observatorio o de
        la consulta asistida pueda verificarse.</p>
    </div>

    <section className="historia">
      <p className="pregunta">¿De dónde salen las cifras?</p>
      <h2>El embudo: de los archivos del MEF a {filas.length} registros</h2>
      <div className="embudo" aria-label="Embudo de construcción de la base">
        <div><div className="n">3</div>
          <div className="que">archivos anuales MEF 2023, 2024 y 2025
            (devengado mensual, datos abiertos)</div></div>
        <div><div className="n">{filas.length}</div>
          <div className="que">registros consolidados año × municipalidad × CUI</div></div>
        <div><div className="n">{nCui}</div>
          <div className="que">proyectos únicos (CUI) verificados en el
            Banco de Inversiones</div></div>
        <div><div className="n">{nMun}</div>
          <div className="que">municipalidades distritales de Huancayo
            (excluida la Provincial)</div></div>
        <div><div className="n">{sinPim}</div>
          <div className="que">registros con PIM = 0: su porcentaje es
            no aplicable, nunca 0 %</div></div>
      </div>
      <ul className="lista">
        <li>Alcance: proyectos de inversión en vías urbanas y vecinales en los
          pliegos de las 27 municipalidades distritales, ejercicios 2023–2025.</li>
        <li>El tipo de vía se define por la tipología de la ficha de inversión y
          el objeto vial verificado, no solo por el grupo funcional
          presupuestal: 58 registros viales verificados están codificados fuera
          de los grupos 0066/0074 y se incluyen por su objeto, con el grupo
          registrado por fila.</li>
        <li>Se excluyen IOARR, mantenimiento rutinario y registros genéricos sin
          CUI verificable; la bitácora de inclusión/exclusión guarda cada caso
          con su motivo (224 registros excluidos o ambiguos).</li>
        <li>Base vigente en esta pantalla: {meta.fuente}.</li>
      </ul>
    </section>

    <section className="historia">
      <p className="pregunta">¿Qué significa cada indicador?</p>
      <h2>Indicadores, con un ejemplo calculado</h2>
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
      <p className="formula">% de ejecución = devengado ÷ PIM × 100 · Saldo = PIM − devengado · Variación = PIM − PIA</p>
      <p>Ejemplo real: Pilcomayo en 2024 devengó {soles(pilcomayo2024.devengado)} de
        un PIM de {soles(pilcomayo2024.pim)}; su ejecución fue{" "}
        {porcentaje(pilcomayo2024.porcentaje)} y su saldo{" "}
        {soles(pilcomayo2024.saldo)}. En agregados se suman primero los montos y
        luego se calcula el porcentaje (ponderado); nunca se promedian porcentajes.
        Montos en soles corrientes, sin ajuste por inflación.</p>
    </section>

    <section className="historia">
      <p className="pregunta">¿Qué no se puede afirmar?</p>
      <h2>Límites: frases que este observatorio no sostiene</h2>
      <ul className="lista">
        <li>«La obra avanzó 80 %»: no mide avance físico, calidad constructiva ni
          razones de la ejecución.</li>
        <li>«Se ejecutó mal por…»: no hay causas en la base; solo montos por pliego.</li>
        <li>«El proyecto costó su PIM»: el presupuesto anual no es el costo total
          de inversión.</li>
        <li>«En 2026 se ejecutará X %»: con tres años no hay predicción
          defendible; el módulo de <Link href="/escenarios">escenarios 2026</Link>{" "}
          es exploratorio, fuera del alcance evaluado, y muestra bandas de
          referencia y un simulador de metas, no un pronóstico.</li>
        <li>La ubicación física de una obra y el pliego que registra su
          presupuesto pueden no coincidir; el estudio sigue el pliego.</li>
      </ul>
    </section>

    <section className="historia">
      <p className="pregunta">¿Y la inteligencia artificial?</p>
      <h2>La IA interpreta; las cifras salen de consultas predefinidas</h2>
      <p>El modelo solo convierte la pregunta en filtros de un formato cerrado
        (operación Q01–Q08, año, municipalidad, tipo de vía, indicador).
        Ninguna cifra la genera el modelo: toda cifra sale de las mismas
        consultas predefinidas del observatorio, con trazabilidad visible.</p>
      <p>Cómo responde el asistente: primero atiende saludos y preguntas de
        ayuda sin usar IA; luego intenta entender la pregunta con reglas
        propias y, si no alcanza, con un modelo de IA (Groq
        openai/gpt-oss-120b, con Gemini Flash-Lite de respaldo). Si aun así
        falta un dato, pide una aclaración amable en vez de adivinar.
        Solo viaja la pregunta del usuario a la API de IA; nunca la base de
        datos ni datos personales. Si la pregunta es ambigua o está fuera del
        alcance (otro año, avance físico, causas), el asistente lo declara y
        no inventa cifras. El prototipo se evaluó con una matriz de 30 casos:
        exactitud 24/24, trazabilidad 23/23 y excepciones 6/6 en la modalidad
        por reglas registrada en la tesis.</p>
      <p className="fuente">Fuentes: MEF, Datos Abiertos, dataset «Presupuesto y
        ejecución de gasto – Devengado mensual» 2023–2025; Banco de Inversiones
        (Invierte.pe) para verificación de CUI y tipo de inversión.</p>
    </section>
  </>);
}
