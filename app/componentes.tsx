/** Gráfico de barras SVG propio, sin librerías. */
export function Barras({ datos, rotulo }: { datos: { nombre: string; valor: number }[]; rotulo: string }) {
  const max = Math.max(...datos.map((d) => d.valor), 1);
  const ancho = 720, altoBarra = 26, espacio = 8, margen = 190;
  const alto = datos.length * (altoBarra + espacio) + 10;
  return (<svg viewBox={`0 0 ${ancho} ${alto}`} width="100%" role="img" aria-label={rotulo}>
    {datos.map((d, i) => { const y = 5 + i * (altoBarra + espacio);
      const w = Math.max(1, ((ancho - margen - 10) * d.valor) / max);
      return (<g key={d.nombre}>
        <text x={margen - 8} y={y + 17} textAnchor="end" fontSize="13">{d.nombre}</text>
        <rect x={margen} y={y} width={w} height={altoBarra} fill="#2f4a5e" />
      </g>); })}
  </svg>);
}
