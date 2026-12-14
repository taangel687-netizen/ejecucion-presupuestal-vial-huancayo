/** Marca propia del prototipo: vía en perspectiva con línea central discontinua
 *  y barras de ejecución. No reproduce escudos oficiales. */
export function Logo({ tamano = 52 }: { tamano?: number }) {
  return (
    <svg width={tamano} height={tamano} viewBox="0 0 64 64" role="img"
      aria-label="Logotipo del prototipo de ejecución presupuestal vial">
      <rect x="2" y="2" width="60" height="60" rx="12" fill="#123a5f" />
      <path d="M26 58 L31 18 L33 18 L38 58 Z" fill="#2e6f6a" />
      <path d="M31.6 52 L32 44 M31.9 38 L32.1 31 M32.15 26 L32.25 21"
        stroke="#f2c14e" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="10" y="42" width="6" height="14" rx="1.5" fill="#dce8f2" />
      <rect x="48" y="34" width="6" height="22" rx="1.5" fill="#b97d1e" />
      <rect x="10" y="24" width="6" height="6" rx="1.5" fill="#7fa8c9" />
      <rect x="48" y="18" width="6" height="6" rx="1.5" fill="#7fa8c9" />
    </svg>
  );
}

/** Gráfico de barras horizontales SVG propio, sin librerías, con valores rotulados. */
export function Barras({ datos, rotulo, formato, color = "#123a5f" }: {
  datos: { nombre: string; valor: number }[]; rotulo: string;
  formato?: (n: number) => string; color?: string;
}) {
  const max = Math.max(...datos.map((d) => d.valor), 1);
  const ancho = 720, altoBarra = 30, espacio = 12, margen = 70, margenDer = 190;
  const alto = datos.length * (altoBarra + espacio) + 8;
  const fmt = formato ?? ((n: number) => String(n));
  return (
    <svg className="grafico" viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label={rotulo}>
      <line className="eje" x1={margen} y1="2" x2={margen} y2={alto - 4} strokeWidth="1" />
      {datos.map((d, i) => {
        const y = 4 + i * (altoBarra + espacio);
        const w = Math.max(2, ((ancho - margen - margenDer) * d.valor) / max);
        return (
          <g key={d.nombre}>
            <text x={margen - 10} y={y + altoBarra / 2 + 5} textAnchor="end" fontSize="15" fontWeight="600">{d.nombre}</text>
            <rect x={margen} y={y} width={w} height={altoBarra} rx="4" fill={color} />
            <text className="valor" x={margen + w + 10} y={y + altoBarra / 2 + 5} fontSize="14">{fmt(d.valor)}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Barra de porcentaje para celdas de tabla (0–100, con tope visual). */
export function BarraPct({ valor }: { valor: number | null }) {
  if (valor === null) return null;
  const ancho = Math.min(100, Math.max(0, valor));
  return (
    <div className="barra-pct" aria-hidden="true"><span style={{ width: `${ancho}%` }} /></div>
  );
}
