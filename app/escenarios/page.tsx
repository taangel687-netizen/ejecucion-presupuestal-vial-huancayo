import Link from "next/link";
import { municipalidadesDe, seriePorcentaje } from "@/lib/agregaciones";
import { agregar, filtrar } from "@/lib/calculos";
import { cargarDatos } from "@/lib/datos";
import { porcentaje } from "@/lib/formato";
import Simulador, { type AmbitoEscenario } from "./simulador";
export const dynamic = "force-dynamic";

export default async function Escenarios() {
  const { filas, meta } = await cargarDatos();
  const ambitos: AmbitoEscenario[] = [
    { nombre: "27 municipalidades distritales (agregado)",
      serie: seriePorcentaje(filas),
      pimUltimoAnio: agregar(filtrar(filas, { anios: [2025] })).pim },
    ...municipalidadesDe(filas).map((mun) => ({
      nombre: `Municipalidad Distrital de ${mun}`,
      serie: seriePorcentaje(filas, { municipalidad: mun }),
      pimUltimoAnio: agregar(filtrar(filas,
        { anios: [2025], municipalidad: mun })).pim,
    })),
  ];
  const serie = seriePorcentaje(filas);
  return (<>
    <div className="intro">
      <p className="antetitulo">Escenarios 2026 · módulo exploratorio</p>
      <h1>No predecimos 2026: mostramos escenarios y un simulador de metas</h1>
      <p className="bajada">
        La ejecución agregada fue {porcentaje(serie[0].porcentaje)} en 2023,{" "}
        {porcentaje(serie[1].porcentaje)} en 2024 y{" "}
        {porcentaje(serie[2].porcentaje)} en 2025. Con solo tres observaciones
        anuales, una predicción puntual no es estadísticamente defendible.
        Lo que sí se puede hacer con honestidad es acotar futuros plausibles
        desde la propia historia y calcular qué exigiría una meta.
      </p>
    </div>

    <div className="aviso-exploratorio" role="note">
      <strong>Fuera del alcance evaluado de la tesis.</strong> El estudio cubre
      2023–2025 y su prototipo se evaluó con la matriz de 30 casos sobre ese
      periodo. Este módulo es una extensión exploratoria: no es un pronóstico,
      no usa un modelo de IA predictivo y sus bandas no son intervalos de
      confianza. Ninguna cifra de 2026 debe citarse como resultado del estudio.
    </div>

    <Simulador ambitos={ambitos} />

    <section className="historia">
      <p className="pregunta">¿Cómo se calcula?</p>
      <h2>Fórmulas cerradas sobre la base real, sin caja negra</h2>
      <p className="formula">
        v = (|%2024 − %2023| + |%2025 − %2024|) / 2 · conservador = %2025 − v ·
        base = %2025 · optimista = %2025 + v (tope 0–100 %)
      </p>
      <ul className="lista">
        <li><strong>Escenarios:</strong> la banda usa la volatilidad realmente
          observada entre 2023 y 2025. Si un distrito fue volátil, su banda es
          ancha; esa anchura es información, no un defecto.</li>
        <li><strong>Tendencia referencial:</strong> recta de mínimos cuadrados
          sobre los tres años, extrapolada a 2026 y recortada a 0–100 %. Con
          tres puntos quedan 1 grado de libertad: sirve como referencia de
          dirección, jamás como predicción ni con decimales de falsa precisión.</li>
        <li><strong>Simulador de meta:</strong> devengado necesario = PIM
          supuesto × meta % y saldo = PIM − devengado. Es aritmética
          condicional («para llegar a 85 % habría que devengar…»), la
          herramienta de planificación más útil y más honesta de las tres.</li>
        <li><strong>Sin historia suficiente, sin escenario:</strong> ámbitos con
          menos de dos años con PIM mayor que cero no muestran banda.</li>
      </ul>
      <p className="no-significa">
        Qué no afirmar: «en 2026 la ejecución será X %», «el modelo es confiable
        porque el R² es alto» o «la IA predice». Con tres observaciones, ninguna
        de esas frases se sostiene ante un jurado.
      </p>
      <p className="fuente">Fuente de la serie: {meta.fuente}.{" "}
        <Link href="/metodologia">Metodología completa</Link>.</p>
    </section>
  </>);
}
