import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "./componentes";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ejecución presupuestal vial — Municipalidades distritales de Huancayo, 2023–2025",
  description: "Prototipo de consulta con inteligencia artificial sobre ejecución presupuestal de proyectos viales en las 27 municipalidades distritales de Huancayo (datos MEF, 2023–2025).",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es"><body>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <header className="sitio">
        <div className="franja" aria-hidden="true" />
        <div className="envoltura cabecera">
          <Link className="marca" href="/">
            <Logo />
            <span>
              <span className="nombre">Observatorio presupuestal vial · Huancayo</span>
              <span className="titulo">Ejecución presupuestal de proyectos viales en municipalidades distritales de Huancayo, 2023–2025</span>
            </span>
          </Link>
          <div className="datos">
            <strong>27 municipalidades distritales</strong><br />
            Vías urbanas y vecinales · Ejercicios 2023–2025<br />
            Fuente: MEF, datos abiertos
          </div>
        </div>
        <nav className="principal" aria-label="Navegación principal">
          <div className="envoltura">
            <Link href="/">Tablero de indicadores</Link>
            <Link href="/consulta">Consulta asistida</Link>
            <Link href="/metodologia">Metodología y fuentes</Link>
          </div>
        </nav>
      </header>
      <main className="envoltura" id="contenido">{children}</main>
      <footer className="sitio">
        <div className="envoltura columnas">
          <div>
            <h2>Prototipo de tesis</h2>
            <p>La inteligencia artificial solo interpreta la pregunta; toda cifra proviene de
              consultas predefinidas sobre la base consolidada del estudio. No mide avance
              físico de obra ni causas de la ejecución.</p>
          </div>
          <div>
            <h2>Fuentes</h2>
            <ul>
              <li>MEF, Datos Abiertos: «Presupuesto y ejecución de gasto – Devengado mensual» 2023–2025.</li>
              <li>Banco de Inversiones (Invierte.pe): verificación de CUI y tipo de inversión.</li>
            </ul>
          </div>
          <div>
            <h2>Secciones</h2>
            <ul>
              <li><Link href="/">Tablero de indicadores</Link></li>
              <li><Link href="/consulta">Consulta asistida</Link></li>
              <li><Link href="/metodologia">Metodología y fuentes</Link></li>
            </ul>
          </div>
        </div>
      </footer>
    </body></html>
  );
}
