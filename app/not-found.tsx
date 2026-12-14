import Link from "next/link";

/** 404 real (estado HTTP 404) con salida útil, no una ficha vacía. */
export default function NoEncontrado() {
  return (<>
    <div className="intro">
      <p className="antetitulo">Error 404</p>
      <h1>No encontré esa página en el observatorio</h1>
      <p className="bajada">Puede que el código del proyecto esté mal escrito
        o que no sea un proyecto vial de una municipalidad distrital de
        Huancayo entre 2023 y 2025.</p>
    </div>
    <div className="vacio">
      <strong>¿Seguimos explorando?</strong>
      <p><Link href="/">Volver al observatorio</Link> ·{" "}
        <Link href="/consulta">Preguntar en la consulta asistida</Link> ·{" "}
        <Link href="/metodologia">Ver metodología y fuentes</Link></p>
    </div>
  </>);
}
