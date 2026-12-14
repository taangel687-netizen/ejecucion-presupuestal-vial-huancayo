import type { Metadata } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans, Overpass } from "next/font/google";
import { FranjaEstratos, Logo } from "./componentes";
import "./globals.css";

/* Overpass deriva de Highway Gothic, la tipografía de la señalización vial;
   Plex Sans/Mono dan voz de archivo técnico y cifras tabulares. */
const overpass = Overpass({ subsets: ["latin"], weight: ["600", "700", "800"],
  variable: "--fuente-titular" });
const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"],
  variable: "--fuente-texto" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600"],
  variable: "--fuente-mono" });

export const metadata: Metadata = {
  title: "Observatorio vial de Huancayo — Ejecución presupuestal 2023–2025",
  description: "Ejecución presupuestal de proyectos viales en las 27 municipalidades distritales de Huancayo (datos MEF, 2023–2025), con consulta asistida por IA y escenarios de referencia 2026.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${overpass.variable} ${plexSans.variable} ${plexMono.variable}`}>
      <body>
        <a className="saltar" href="#contenido">Saltar al contenido</a>
        <header className="sitio">
          <div className="envoltura cabecera">
            <Link className="marca" href="/">
              <Logo />
              <span>
                <span className="nombre">Observatorio vial</span>
                <span className="sub">Huancayo · 27 distritos · 2023–2025</span>
              </span>
            </Link>
            <p className="tesis">
              Ejecución presupuestal de proyectos viales en municipalidades
              distritales de Huancayo, 2023–2025, y prototipo de consulta con
              inteligencia artificial
            </p>
          </div>
          <FranjaEstratos />
          <nav className="principal" aria-label="Navegación principal">
            <div className="envoltura">
              <Link href="/">Observatorio</Link>
              <Link href="/consulta">Consulta asistida</Link>
              <Link href="/escenarios">Escenarios 2026</Link>
              <Link href="/metodologia">Metodología y fuentes</Link>
            </div>
          </nav>
        </header>
        <main className="envoltura" id="contenido">{children}</main>
        <footer className="sitio">
          <div className="envoltura columnas">
            <div>
              <p className="pie-marca"><Logo tamano={34} /> Observatorio vial · Huancayo</p>
              <p>Prototipo de tesis. Las reglas y la IA interpretan la pregunta
                —en preguntas analíticas la IA también planifica subconsultas y
                redacta sobre resultados ya calculados, con validación
                numérica—; toda cifra la calcula el servidor desde la base
                consolidada del estudio. No mide avance físico de obra ni
                causas de la ejecución. Los escenarios 2026 son exploratorios y
                están fuera del alcance evaluado.</p>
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
                <li><Link href="/">Observatorio</Link></li>
                <li><Link href="/consulta">Consulta asistida</Link></li>
                <li><Link href="/escenarios">Escenarios 2026</Link></li>
                <li><Link href="/metodologia">Metodología y fuentes</Link></li>
              </ul>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
