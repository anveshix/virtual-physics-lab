/** The lab bench panel every circuit is laid out on: dark laminate, steel rim, corner screws. */
export function BenchBoard({
  x,
  y,
  width,
  height,
  rx = 12
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  rx?: number;
}) {
  const screws = [
    [x + 14, y + 14],
    [x + width - 14, y + 14],
    [x + 14, y + height - 14],
    [x + width - 14, y + height - 14]
  ];
  return (
    <g className="bench-board">
      <rect x={x + 4} y={y + 12} width={width - 8} height={height} rx={rx} fill="#000" opacity={0.45} filter="url(#lab-soft)" />
      <rect x={x} y={y} width={width} height={height} rx={rx} fill="url(#lab-bench)" stroke="#070d0a" strokeWidth={1.6} />
      <rect x={x + 3} y={y + 3} width={width - 6} height={height - 6} rx={Math.max(rx - 2, 0)} fill="none" stroke="#889f94" strokeOpacity={0.45} strokeWidth={1.2} />
      <rect x={x} y={y} width={width} height={height} rx={rx} fill="url(#lab-sheen)" />
      {screws.map(([cx, cy], i) => (
        <g key={i} transform={`translate(${cx} ${cy})`}>
          <circle r={4.2} fill="#a2b1aa" stroke="#424f49" strokeWidth={0.8} />
          <path d="M-2.4 -0.6 L2.4 0.6" stroke="#3e4944" strokeWidth={1} transform={`rotate(${i * 37})`} />
        </g>
      ))}
    </g>
  );
}
