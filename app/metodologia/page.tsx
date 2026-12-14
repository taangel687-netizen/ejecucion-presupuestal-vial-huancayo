import Link from "next/link";
import { ANIOS, medianaMunicipalConN } from "@/lib/agregaciones";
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
  const medianas = ANIOS.map((anio) => ({ anio, ...medianaMunicipalConN(filas, anio) }));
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
      <p>La <strong>municipalidad mediana</strong> de un año es la del medio
        al ordenar por porcentaje solo las municipalidades con PIM mayor que
        cero ese año, y siempre se muestra con su n:{" "}
        {medianas.map((m) => `${m.anio}: ${porcentaje(m.porcentaje)} (n = ${m.n})`).join(" · ")}.
        Las municipalidades sin registro vial con PIM mayor que cero ese año
        no entran en la mediana; por eso n no siempre es 27.</p>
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
      <h2>La IA interpreta, planifica y redacta; las cifras las calcula el servidor</h2>
      <p>El asistente hace más que interpretar: sigue un orden fijo de
        capas, y conviene conocerlo para saber qué hizo la IA en cada
        respuesta. Primero, una capa de <strong>conversación</strong> atiende
        saludos, gracias y ayuda sin usar IA. Después, los{" "}
        <strong>conceptos</strong> («¿qué es el PIM?», agregado contra
        mediana) se explican con un ejemplo calculado de la base. Luego los{" "}
        <strong>guardarraíles de alcance</strong> rechazan lo que la base no
        sostiene —otro año, avance físico, motivos, la Municipalidad
        Provincial, temas ajenos— aunque la pregunta sea un seguimiento de
        la anterior. Recién entonces se resuelve el{" "}
        <strong>seguimiento conversacional</strong> («¿y en 2025?», «¿y solo
        vecinales?»), conservando la consulta o la comparación completa
        anterior.</p>
      <p>Para una pregunta de datos, primero intentan las{" "}
        <strong>reglas propias</strong> del prototipo, que convierten la
        pregunta en filtros de un formato cerrado (operación Q01–Q08, año,
        municipalidad, tipo de vía, indicador). Si la pregunta es analítica
        (comparar dos municipalidades en dos años, explicar qué distritos
        concentran el saldo), un plan local o <strong>Groq planifica las
        subconsultas</strong> necesarias; el servidor valida cada subconsulta
        contra el catálogo, <strong>calcula todas las cifras desde la
        base</strong> y <strong>Groq redacta la explicación sobre esos
        resultados ya calculados</strong>. Antes de mostrarse, la redacción
        pasa una <strong>validación numérica</strong>: todo número del texto
        debe existir en los resultados calculados; si aparece una cifra
        inventada o una negativa, la redacción se descarta y queda la
        respuesta de plantilla con las mismas cifras. Si las reglas no
        alcanzan para una pregunta simple, Groq la interpreta al mismo
        formato cerrado (con Gemini Flash-Lite de respaldo) y también puede
        redactar sobre el resultado calculado, con la misma validación. Si
        aun así falta un dato, el asistente pide una aclaración amable en
        vez de adivinar.</p>
      <p>Qué viaja a la IA: la <strong>pregunta del usuario</strong> y, solo
        para redactar, los <strong>resultados agregados ya calculados</strong>{" "}
        que se van a explicar. Nunca viaja la base completa ni datos
        personales. Ninguna cifra la genera el modelo: toda cifra sale de
        las consultas Q01–Q08 sobre la base, con trazabilidad visible
        (ámbito, periodo, unidad y fuente) en cada respuesta con datos. El
        prototipo se evaluó con una matriz de 30 casos: exactitud 24/24,
        trazabilidad 23/23 y excepciones 6/6 en la modalidad por reglas
        registrada en la tesis.</p>
      <p className="fuente">Fuentes: MEF, Datos Abiertos, dataset «Presupuesto y
        ejecución de gasto – Devengado mensual» 2023–2025; Banco de Inversiones
        (Invierte.pe) para verificación de CUI y tipo de inversión.</p>
    </section>
  </>);
}
