/**
 * Lead colour = node potential, the CircuitJS convention. A lead is one node,
 * so it is one colour end to end; the colour changes only across a component,
 * where the potential actually drops. Equal colour means no potential
 * difference — which is exactly what a null-deflection balance looks like.
 */

const LOW = [107, 127, 153]; // slate: the lowest node, like CircuitJS's grey 0 V
const HIGH = [255, 107, 125]; // the + terminal's red

/** The lead colour for a potential fraction, 0 (lowest node) to 1 (highest). */
export function potentialColor(f: number): string {
  const t = Number.isFinite(f) ? Math.min(1, Math.max(0, f)) : 0;
  const c = LOW.map((lo, i) => Math.round(lo + (HIGH[i] - lo) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/** Maps node potentials in volts onto the 0…1 colour scale of one circuit. */
export function potentialScale(volts: number[]): (v: number) => number {
  const finite = volts.filter(Number.isFinite);
  const lo = finite.length ? Math.min(...finite) : 0;
  const span = finite.length ? Math.max(...finite) - lo : 0;
  return (v: number) => (span > 1e-12 ? (v - lo) / span : 0);
}

/** The small "low → high" key printed on any bench that colours its leads. */
export function PotentialKey({ x, y, id }: { x: number; y: number; id: string }) {
  return (
    <g className="potential-key" transform={`translate(${x} ${y})`}>
      <title>Lead colour shows potential: leads on one node share a colour.</title>
      <defs>
        <linearGradient id={id}>
          <stop offset="0" stopColor={potentialColor(0)} />
          <stop offset="1" stopColor={potentialColor(1)} />
        </linearGradient>
      </defs>
      <text x={0} y={4} style={{ fontSize: 12 }} fill="#a9bbcf">
        Lead potential
      </text>
      <text x={98} y={4} style={{ fontSize: 12 }} fill="#a9bbcf">
        low
      </text>
      <rect x={126} y={-3} width={56} height={6} rx={3} fill={`url(#${id})`} />
      <text x={190} y={4} style={{ fontSize: 12 }} fill="#a9bbcf">
        high
      </text>
    </g>
  );
}
