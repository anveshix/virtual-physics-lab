import type { ReactNode } from 'react';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { BatteryCell, Lead, MeterFace, Rheostat, Switch } from '@/components/instruments/Instruments';
import { SvgDefs } from '@/components/shell/Viewport';
import { PotentialKey, potentialColor, potentialScale } from './potential';
import { FLOW_DISCLOSURE } from '@/lab/motion';

/** A resistance box with its dial value on the lid. */
export function ResistanceBox({
  x,
  y,
  value,
  label,
  live
}: {
  x: number;
  y: number;
  value: number | string;
  label?: string;
  live?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y})`} className="component">
      <rect x={-42} y={-22} width={84} height={44} rx={5} fill="#1c372a" stroke="#465d52" strokeWidth={1.3} />
      <rect x={-34} y={-14} width={68} height={20} rx={3} fill="var(--board)" stroke="#32453c" strokeWidth={1} />
      <text y={1} textAnchor="middle" style={{ fontSize: 11.5 }} fill={live ? '#7af0dc' : '#dcebe0'} fontFamily="ui-monospace, monospace">
        {typeof value === 'number' ? `${value.toFixed(1)} Ω` : value}
      </text>
      {[-24, -8, 8, 24].map((cx) => (
        <circle key={cx} cx={cx} cy={14} r={3} fill="#c79a4d" />
      ))}
      <line x1={-52} y1={0} x2={-42} y2={0} className={`lead${live ? ' lead-live' : ''}`} />
      <line x1={42} y1={0} x2={52} y2={0} className={`lead${live ? ' lead-live' : ''}`} />
      {label ? (
        <text y={-28} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c1d0c9">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/** A voltmeter bridged across a component, drawn as a real parallel branch. */
export function VoltmeterBranch({
  x,
  y,
  voltage,
  span = 140,
  potentials
}: {
  x: number;
  y: number;
  voltage: number;
  span?: number;
  /** Potential fractions (0…1) of the two points the branch is clipped to. */
  potentials?: [number, number];
}) {
  const half = span / 2;
  const tint = (i: 0 | 1) => (potentials ? { stroke: potentialColor(potentials[i]) } : undefined);
  return (
    <g className="voltmeter-branch">
      <path d={`M ${x - half} ${y + 50} L ${x - half} ${y} L ${x - 34} ${y}`} className="lead" fill="none" style={tint(0)} />
      <path d={`M ${x + 34} ${y} L ${x + half} ${y} L ${x + half} ${y + 50}`} className="lead" fill="none" style={tint(1)} />
      <MeterFace x={x} y={y} deflection={Math.min(Math.abs(voltage) / 12, 1)} symbol="V" scale={0.6} value={`${voltage.toFixed(2)} V`} />
    </g>
  );
}

export interface SeriesLoopProps {
  emf: number;
  current: number;
  terminalV: number;
  rheostatFraction?: number;
  closed: boolean;
  /** Extra apparatus drawn inside the loop — the load, meters, stage handles. */
  extraLead?: ReactNode;
  /**
   * The potential drop across the load on the bottom lead, in volts. Given,
   * the leads are coloured by node potential; `loadEnds` are its terminals.
   */
  loadV?: number;
  loadEnds?: [number, number];
}

/**
 * The standard single-loop circuit board: cell, key, rheostat, ammeter and the
 * lead rectangle that carries them. Everything is positioned on a fixed
 * 820 × 470 stage so the placement audit can assert against it.
 */
export function SeriesLoop({
  emf,
  current,
  terminalV,
  rheostatFraction = 0.5,
  closed,
  extraLead,
  loadV,
  loadEnds = [348, 452]
}: SeriesLoopProps) {
  const live = closed && Math.abs(current) > 1e-9;
  const loop = 'M 120 350 L 120 200 L 700 200 L 700 350 L 120 350';
  // Node by node in the direction of conventional current: + → load → ammeter
  // → rheostat → key → −. With the key open no current flows, so everything
  // up to the key sits at the emf and only the far side of the key is at 0.
  const top = closed ? terminalV : emf;
  const afterLoad = closed ? top - (loadV ?? 0) : emf;
  const P = potentialScale([emf, top, 0]);
  const flow = live ? current : undefined;
  const meterEdge = 51 * 0.62;
  const nodes: { d: string; v: number }[] = [
    { d: `M 192 200 H 120 V 350 H ${loadEnds[0]}`, v: top },
    { d: `M ${loadEnds[1]} 350 H 700 V 200 H ${620 + meterEdge}`, v: afterLoad },
    { d: `M ${620 - meterEdge} 200 H 524`, v: afterLoad },
    { d: 'M 436 200 H 340', v: closed ? 0 : emf },
    { d: 'M 320 200 H 200', v: 0 }
  ];

  return (
    <svg viewBox="0 0 820 470" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={20} y={100} width={780} height={330} rx={14} />
      {loadV === undefined ? <Lead d={loop} live={live} flow={flow} width={2.4} /> : null}

      <BatteryCell x={200} y={200} emf={emf} live={live} label="Cell ε" />
      <Switch x={330} y={200} closed={closed} live={live} label="Key K" />
      <Rheostat x={480} y={200} fraction={rheostatFraction} live={live} label="Rheostat" />
      <MeterFace
        x={620}
        y={200}
        deflection={Math.min(Math.abs(current) / 1.2, 1)}
        symbol="A"
        scale={0.62}
        value={`${current.toFixed(3)} A`}
        label="Ammeter"
      />

      <text x={410} y={132} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={600} fill="#eef4f1">
        Series circuit · terminal voltage {terminalV.toFixed(2)} V
      </text>
      <text x={410} y={444} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#cfe0d5">
        {closed ? 'Key closed — current flows through the loop' : 'Key open — the circuit is broken'}
      </text>
      {/* The moving cue on a live lead shows the direction of conventional
          current. Saying so on the apparatus is required: without it the
          animation implies electrons racing round the wire at drift speed. */}
      <text x={410} y={460} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca">
        {FLOW_DISCLOSURE}
      </text>

      {extraLead}
      {loadV !== undefined ? (
        <>
          {nodes.map((n, i) => (
            <Lead key={i} d={n.d} live={live} flow={flow} potential={P(n.v)} width={2.4} />
          ))}
          <PotentialKey x={60} y={414} id="series-loop-potential" />
        </>
      ) : null}
    </svg>
  );
}
