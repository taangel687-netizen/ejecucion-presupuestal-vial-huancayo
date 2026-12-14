import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
export const metadata: Metadata = {
  title: "Ejecución presupuestal vial — Municipalidades distritales de Huancayo, 2023–2025",
  description: "Prototipo de consulta con inteligencia artificial sobre ejecución presupuestal de proyectos viales (datos MEF).",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="es"><body>
    <header className="sitio"><div className="envoltura">
      <h1>Ejecución presupuestal de proyectos viales en municipalidades distritales de Huancayo, 2023–2025</h1>
      <p>Prototipo de consulta con inteligencia artificial · 27 municipalidades distritales · Vías urbanas y vecinales · Fuente: MEF</p>
      <nav><Link href="/">Tablero</Link><Link href="/consulta">Consulta asistida</Link>
      <Link href="/metodologia">Metodología y fuentes</Link></nav>
    </div></header>
    <main>{children}</main>
    <footer className="sitio"><div className="envoltura">
      Prototipo de tesis. La inteligencia artificial solo interpreta la pregunta; toda cifra
      proviene de consultas predefinidas sobre la base consolidada. Sin avance físico ni causas.
    </div></footer>
  </body></html>);
}
