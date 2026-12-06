import type { ReactNode } from 'react';
import { degToRad } from '@/physics-engine/units';
import { potentialColor } from './potential';

/* ── shared bits ────────────────────────────────────────────────────────── */

interface Placed {
  /** Optional so an instrument can also be positioned by a parent transform. */
  x?: number;
  y?: number;
}

const liveClass = (live?: boolean) => `lead${live ? ' lead-live' : ''}`;

/**
 * A wire lead between two points, brighter when current flows. When `flow`
 * is given, a stream of charge-carrier dots animates along the wire — the
 * animation duration comes from the model's current magnitude, so a heavier
 * current visibly moves faster, and it reverses with `flow < 0`.
 */
export function Lead({
  d,
  live,
  flow,
  width,
  potential
}: {
  d: string;
  live?: boolean;
  flow?: number;
  width?: number;
  /** The lead's node potential as a fraction of the circuit's span, 0…1. */
  potential?: number;
}) {
  const animating = live && flow !== undefined && Math.abs(flow) > 1e-9;
  const period = animating ? Math.max(0.25, Math.min(3, 1.6 / Math.sqrt(Math.abs(flow!)))) : undefined;
  return (
    <>
      <path
        d={d}
        className={liveClass(live)}
        fill="none"
        strokeWidth={width}
        style={potential === undefined ? undefined : { stroke: potentialColor(potential) }}
      />
      {animating ? (
        <path
          d={d}
          className="lead-flow"
          fill="none"
          style={{
            animationDuration: `${period}s`,
            animationDirection: flow! < 0 ? 'reverse' : 'normal'
          }}
        />
      ) : null}
    </>
  );
}

/* ── meters ─────────────────────────────────────────────────────────────── */

export interface MeterFaceProps extends Placed {
  /** Needle position, −1 … 1 (or 0 … 1 for a normal meter). */
  deflection: number;
  symbol: string;
  value?: string;
  label?: string;
  scale?: number;
  zeroCentre?: boolean;
}

/**
 * A moving-coil meter with a real arc scale. The needle angle is driven only by
 * `deflection`, which comes straight out of the physics model.
 */
export function MeterFace({
  x = 0,
  y = 0,
  deflection,
  symbol,
  value,
  label,
  scale = 1,
  zeroCentre = false
}: MeterFaceProps) {
  const R = 42;
  const sweep = zeroCentre ? 100 : 110;
  const clamped = Math.max(zeroCentre ? -1 : 0, Math.min(1, deflection));
  const angle = zeroCentre ? clamped * (sweep / 2) : -sweep / 2 + clamped * sweep;

  const ticks = Array.from({ length: 11 }, (_, i) => {
    const f = i / 10;
    const a = zeroCentre ? -sweep / 2 + f * sweep : -sweep / 2 + f * sweep;
    const ar = degToRad(a - 90);
    return { x1: Math.cos(ar) * (R - 4), y1: Math.sin(ar) * (R - 4), x2: Math.cos(ar) * R, y2: Math.sin(ar) * R, major: i % 5 === 0 };
  });

  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} className="meter">
      <ellipse cy={R + 12} rx={R + 6} ry={7} fill="#000" opacity={0.4} filter="url(#lab-soft)" />
      {/* Bezel: machined ring, black inner lip, then the dial. */}
      <circle r={R + 11} fill="url(#lab-bezel)" stroke="#1f2a37" strokeWidth={1.2} />
      <circle r={R + 6.5} fill="#0c1219" />
      <circle r={R + 3} fill="url(#lab-dial)" stroke="#9fb0c2" strokeWidth={1} />
      <path
        d={`M ${Math.cos(degToRad(-sweep / 2 - 90)) * (R - 12)} ${Math.sin(degToRad(-sweep / 2 - 90)) * (R - 12)} A ${R - 12} ${R - 12} 0 0 1 ${Math.cos(degToRad(sweep / 2 - 90)) * (R - 12)} ${Math.sin(degToRad(sweep / 2 - 90)) * (R - 12)}`}
        fill="none"
        stroke="#c0392b"
        strokeWidth={0.8}
        opacity={0.55}
      />
      {ticks.map((t, i) => (
        <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={t.major ? '#1c2836' : '#66788c'} strokeWidth={t.major ? 1.6 : 0.9} />
      ))}
      {/* the needle carries its own CSS transition, so it settles onto a new
          reading with a damped swing instead of jumping — a real moving-coil
          meter never snaps. */}
      <g className="meter-needle" style={{ transform: `rotate(${angle}deg)` }}>
        <line x1={1.2} y1={4} x2={1.2} y2={-(R - 8)} stroke="#000" strokeWidth={2.2} strokeLinecap="round" opacity={0.18} />
        <line x1={0} y1={7} x2={0} y2={-(R - 8)} stroke="#c0392b" strokeWidth={2} strokeLinecap="round" />
        <circle cy={7} r={2.6} fill="#7c2018" />
      </g>
      <circle r={4} fill="url(#lab-bezel)" stroke="#1c2836" strokeWidth={0.8} className="stage-pin" />
      <text y={-14} textAnchor="middle" style={{ fontSize: 15 }} fontWeight={700} fill="#1c2836">
        {symbol}
      </text>
      {value ? (
        <text y={R - 8} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#1c2836" fontFamily="ui-monospace, monospace">
          {value}
        </text>
      ) : null}
      {/* glass: a curved reflection across the upper dial */}
      <path
        d={`M ${-(R + 1) * 0.86} ${-(R + 1) * 0.3} A ${R + 1} ${R + 1} 0 0 1 ${(R + 1) * 0.5} ${-(R + 1) * 0.86} Q ${-(R + 1) * 0.1} ${-(R + 1) * 0.5} ${-(R + 1) * 0.86} ${-(R + 1) * 0.3} Z`}
        fill="#ffffff"
        opacity={0.2}
      />
      {label ? (
        <text y={R + 28} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/* ── passive components ─────────────────────────────────────────────────── */

export interface ResistorProps extends Placed {
  value?: string | number;
  label?: string;
  live?: boolean;
}

const BAND = ['#111', '#7a4a1e', '#d33', '#f08a24', '#f2d227', '#2a9d4a', '#2f6bd1', '#8b44c9', '#8a8f96', '#f4f4f4'];
/** Colour bands for a resistance in ohms (two digits and a multiplier). */
function bandsFor(ohms: number): string[] {
  if (!Number.isFinite(ohms) || ohms <= 0) return [BAND[1]!, BAND[0]!, BAND[2]!];
  let exp = Math.floor(Math.log10(ohms)) - 1;
  let digits = Math.round(ohms / 10 ** exp);
  if (digits >= 100) { digits = Math.round(digits / 10); exp += 1; }
  const mult = exp < 0 ? '#c9a24a' : BAND[Math.min(exp, 9)]!;
  return [BAND[Math.floor(digits / 10)]!, BAND[digits % 10]!, mult];
}

/** A colour-banded ceramic resistor with its value plate. */
export function Resistor({ x = 0, y = 0, value, label, live }: ResistorProps) {
  const ohms = typeof value === 'number' ? value : parseFloat(String(value ?? ''));
  const bands = bandsFor(ohms);
  return (
    <g transform={`translate(${x} ${y})`} className="component">
      <line x1={-36} y1={0} x2={-20} y2={0} className={liveClass(live)} />
      <line x1={20} y1={0} x2={36} y2={0} className={liveClass(live)} />
      <ellipse cy={11} rx={22} ry={3.5} fill="#000" opacity={0.4} filter="url(#lab-soft)" />
      <rect x={-22} y={-8} width={44} height={16} rx={7} fill="url(#lab-ceramic)" stroke="#6e5f3f" strokeWidth={0.8} />
      {bands.map((c, i) => (
        <rect key={i} x={-13 + i * 8} y={-8} width={4} height={16} fill={c} />
      ))}
      <rect x={13} y={-8} width={3.4} height={16} fill="#c9a24a" />
      <rect x={-18} y={-6} width={36} height={3} rx={1.5} fill="#fff" opacity={0.35} />
      {label ? (
        <text y={-16} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#b9c7d8">
          {label}
        </text>
      ) : null}
      {value !== undefined ? (
        <text y={25} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">
          {typeof value === 'number' ? `${value} Ω` : value}
        </text>
      ) : null}
    </g>
  );
}

/** A rheostat: a resistance box with a sliding contact showing its setting. */
export function Rheostat({
  x = 0,
  y = 0,
  fraction,
  label,
  live
}: Placed & { fraction: number; label?: string; live?: boolean }) {
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <g transform={`translate(${x} ${y})`} className="component">
      <ellipse cy={14} rx={44} ry={4} fill="#000" opacity={0.4} filter="url(#lab-soft)" />
      <rect x={-44} y={-11} width={88} height={22} rx={5} fill="url(#lab-ceramic)" stroke="#6e5f3f" strokeWidth={1} />
      {Array.from({ length: 14 }, (_, i) => (
        <line key={i} x1={-39 + i * 6} y1={-9} x2={-39 + i * 6} y2={9} stroke="url(#lab-copper)" strokeWidth={2.2} />
      ))}
      <rect x={-44} y={-11} width={88} height={6} rx={3} fill="#fff" opacity={0.22} />
      <rect x={-50} y={-3.5} width={8} height={7} rx={2} fill="#c79a4d" stroke="#6f5320" strokeWidth={0.6} />
      <rect x={42} y={-3.5} width={8} height={7} rx={2} fill="#c79a4d" stroke="#6f5320" strokeWidth={0.6} />
      <line x1={-56} y1={0} x2={-50} y2={0} className={liveClass(live)} />
      <line x1={50} y1={0} x2={56} y2={0} className={liveClass(live)} />
      <rect x={-46} y={-19} width={92} height={3.4} rx={1.7} fill="url(#lab-metal)" stroke="#44515f" strokeWidth={0.6} />
      <g transform={`translate(${-40 + f * 80} 0)`}>
        <rect x={-4.5} y={-28} width={9} height={11} rx={2.5} fill="url(#lab-ebonite)" stroke="#07090d" />
        <line x1={0} y1={-17} x2={0} y2={-9} stroke="#25d0ee" strokeWidth={2} />
        <path d="M -4 -9 L 4 -9 L 0 -3 Z" fill="#25d0ee" className="stage-pin" />
      </g>
      {label ? (
        <text y={28} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/** A dry cell (or a battery of cells when `gap` widens it): brass cap at +, zinc case at −. */
export function BatteryCell({
  x = 0,
  y = 0,
  emf,
  label,
  live,
  gap = 0
}: Placed & { emf?: number; label?: string; live?: boolean; gap?: number }) {
  const left = -18 - gap;
  const w = 36 + gap;
  return (
    <g transform={`translate(${x} ${y})`} className="component">
      <line x1={-30 - gap} y1={0} x2={left} y2={0} className={liveClass(live)} />
      <line x1={18} y1={0} x2={30} y2={0} className={liveClass(live)} />
      <ellipse cy={17} rx={w / 2 + 2} ry={3.5} fill="#000" opacity={0.4} filter="url(#lab-soft)" transform={`translate(${left + w / 2} 0)`} />
      <rect x={left - 4} y={-5} width={5} height={10} rx={1.5} fill="url(#lab-brass)" stroke="#6f5320" strokeWidth={0.6} />
      <rect x={left} y={-13} width={w} height={26} rx={4} fill="url(#lab-cell)" stroke="#05080c" strokeWidth={1} />
      <rect x={left} y={-13} width={Math.min(w * 0.38, 18)} height={26} rx={4} fill="url(#lab-brass)" opacity={0.85} />
      <rect x={left + 3} y={-11} width={w - 6} height={5} rx={2.5} fill="#fff" opacity={0.2} />
      <text x={left + 6} y={4} style={{ fontSize: 12 }} fontWeight={800} fill="#2b1e06" textAnchor="middle">+</text>
      <text x={18 - 6} y={4} style={{ fontSize: 13 }} fontWeight={800} fill="#cfdcea" textAnchor="middle">−</text>
      {label ? (
        <text y={32} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">
          {label}
          {emf !== undefined ? ` = ${emf.toFixed(2)} V` : ''}
        </text>
      ) : null}
    </g>
  );
}

/** A knife switch on an ebonite base. `closed` is model state, never a local toggle. */
export function Switch({
  x = 0,
  y = 0,
  closed,
  label,
  live
}: Placed & { closed: boolean; label?: string; live?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} className="component">
      <line x1={-26} y1={0} x2={-14} y2={0} className={liveClass(live && closed)} />
      <line x1={14} y1={0} x2={26} y2={0} className={liveClass(live && closed)} />
      <rect x={-20} y={3} width={40} height={9} rx={2} fill="url(#lab-ebonite)" stroke="#07090d" strokeWidth={0.8} />
      <ellipse cy={15} rx={20} ry={3} fill="#000" opacity={0.4} filter="url(#lab-soft)" />
      {[-12, 12].map((cx) => (
        <g key={cx}>
          <rect x={cx - 4} y={-4} width={8} height={8} rx={1.8} fill="url(#lab-brass)" stroke="#6f5320" strokeWidth={0.6} />
          <circle cx={cx} cy={0} r={1.6} fill="#6f5320" />
        </g>
      ))}
      <g transform={`rotate(${closed ? 0 : -52} -12 0)`}>
        <rect x={-12} y={-2} width={25} height={4} rx={1.5} fill="url(#lab-copper)" stroke="#6e3a14" strokeWidth={0.5} />
        <rect x={6} y={-7} width={8} height={9} rx={3} fill="url(#lab-ebonite)" stroke="#07090d" strokeWidth={0.6} />
      </g>
      {closed ? <circle cx={-12} cy={0} r={1.4} fill="#45d68b" /> : null}
      {label ? (
        <text y={28} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/**
 * A two-way key: the blade pivots at `o` and rests on contact `a` or `b`.
 * Drawn as bare contacts so the leads that meet them carry their own colour.
 */
export function TwoWayKey({
  o,
  a,
  b,
  toA,
  label,
  labelAt
}: {
  o: { x: number; y: number };
  a: { x: number; y: number };
  b: { x: number; y: number };
  toA: boolean;
  label?: string;
  labelAt?: { x: number; y: number };
}) {
  const to = toA ? a : b;
  return (
    <g className="component two-way-key">
      <line x1={o.x} y1={o.y} x2={to.x} y2={to.y} stroke="#45d68b" strokeWidth={2.8} strokeLinecap="round" />
      {[a, b].map((c, i) => (
        <circle key={i} cx={c.x} cy={c.y} r={3.4} fill="#cfdcea" />
      ))}
      <circle cx={o.x} cy={o.y} r={4} fill="#cfdcea" stroke="#45d68b" strokeWidth={1.2} />
      {label && labelAt ? (
        <text x={labelAt.x} y={labelAt.y} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/* ── optics primitives ──────────────────────────────────────────────────── */

export interface RayProps {
  from: { x: number; y: number };
  to: { x: number; y: number };
  color?: string;
  width?: number;
  markerId?: string;
  dashed?: boolean;
}

/** A light ray with an arrowhead — the workhorse of every optics bench. */
export function Ray({ from, to, color = '#ffd257', width = 1.8, markerId = 'ray-head', dashed }: RayProps) {
  if (![from.x, from.y, to.x, to.y].every(Number.isFinite)) return null;
  return (
    <line
      x1={from.x}
      y1={from.y}
      x2={to.x}
      y2={to.y}
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dashed ? '5 4' : undefined}
      markerEnd={`url(#${markerId})`}
      className="ray"
    />
  );
}

/** A labelled angle arc, used to mark i, r and δ on the bench. */
export function AngleArc({
  centre,
  fromAngleDeg,
  toAngleDeg,
  radius = 40,
  label,
  color = '#8497ad'
}: {
  centre: { x: number; y: number };
  fromAngleDeg: number;
  toAngleDeg: number;
  radius?: number;
  label?: string;
  color?: string;
}) {
  const a = degToRad(fromAngleDeg);
  const b = degToRad(toAngleDeg);
  const p1 = { x: centre.x + Math.cos(a) * radius, y: centre.y + Math.sin(a) * radius };
  const p2 = { x: centre.x + Math.cos(b) * radius, y: centre.y + Math.sin(b) * radius };
  const large = Math.abs(toAngleDeg - fromAngleDeg) > 180 ? 1 : 0;
  const sweepFlag = toAngleDeg > fromAngleDeg ? 1 : 0;
  const mid = degToRad((fromAngleDeg + toAngleDeg) / 2);

  return (
    <g className="angle-arc">
      <path
        d={`M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${radius} ${radius} 0 ${large} ${sweepFlag} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`}
        fill="none"
        stroke={color}
        strokeWidth={1.2}
        strokeDasharray="3 3"
      />
      {label ? (
        <text
          x={centre.x + Math.cos(mid) * (radius + 14)}
          y={centre.y + Math.sin(mid) * (radius + 14) + 4}
          textAnchor="middle"
          style={{ fontSize: 12.5 }}
          fill={color}
        >
          {label}
        </text>
      ) : null}
    </g>
  );
}

/** A biconvex or biconcave lens outline. */
export function LensSvg({
  x = 0,
  y = 0,
  height = 150,
  thickness = 16,
  convex = true,
  label
}: Placed & { height?: number; thickness?: number; convex?: boolean; label?: string }) {
  const h = height / 2;
  const t = thickness / 2;
  const d = convex
    ? `M ${x} ${y - h} Q ${x + t * 2} ${y} ${x} ${y + h} Q ${x - t * 2} ${y} ${x} ${y - h} Z`
    : `M ${x - t} ${y - h} Q ${x + t} ${y} ${x - t} ${y + h} L ${x + t} ${y + h} Q ${x - t} ${y} ${x + t} ${y - h} Z`;
  return (
    <g className="optic">
      <path d={d} fill="url(#lab-glass)" stroke="#bfe6f7" strokeWidth={1.8} style={{ filter: 'drop-shadow(0 0 6px #6ee7ff66)' }} />
      <path d={d} fill="#bfe6f7" opacity={0.12} />
      <path d={convex ? `M ${x - t * 0.7} ${y - h * 0.7} Q ${x - t * 0.9} ${y} ${x - t * 0.7} ${y + h * 0.7}` : `M ${x - t * 0.5} ${y - h * 0.8} L ${x - t * 0.5} ${y + h * 0.8}`} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={2} strokeLinecap="round" />
      {label ? (
        <text x={x} y={y + h + 18} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/** A spherical mirror arc with its silvered back. */
export function MirrorSvg({
  x = 0,
  y = 0,
  radius,
  concave = true,
  height = 190,
  label
}: Placed & { radius: number; concave?: boolean; height?: number; label?: string }) {
  const h = height / 2;
  const r = Math.max(Math.abs(radius), h + 4);
  const bulge = r - Math.sqrt(Math.max(r * r - h * h, 0));
  const dir = concave ? -1 : 1;
  const d = `M ${x} ${y - h} Q ${x + dir * bulge * 1.6} ${y} ${x} ${y + h}`;
  return (
    <g className="optic">
      {/* Glass body, hatched silvered back (the non-reflecting side), then the polished front. */}
      <path d={d} fill="none" stroke="#1f3a4d" strokeWidth={12} transform={`translate(${dir * -6} 0)`} opacity={0.75} />
      <path d={d} fill="none" stroke="#9fd8f2" strokeWidth={1} transform={`translate(${dir * -12} 0)`} opacity={0.5} />
      {Array.from({ length: 15 }, (_, i) => {
        const tt = (i + 0.5) / 15;
        const px = (1 - tt) * (1 - tt) * x + 2 * (1 - tt) * tt * (x + dir * bulge * 1.6) + tt * tt * x;
        const py = (1 - tt) * (1 - tt) * (y - h) + 2 * (1 - tt) * tt * y + tt * tt * (y + h);
        return <line key={i} x1={px + dir * -12} y1={py - 4} x2={px + dir * -20} y2={py + 4} stroke="#6c7e94" strokeWidth={1.4} />;
      })}
      <path d={d} fill="none" stroke="#eef5fc" strokeWidth={3.2} style={{ filter: 'drop-shadow(0 0 5px #bfe6f7aa)' }} />
      {label ? (
        <text x={x} y={y + h + 18} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/* ── magnetism ──────────────────────────────────────────────────────────── */

/** A bar magnet: lacquered N (red) and S (blue) halves with a gloss band, rotatable about its centre. */
export function BarMagnet({
  x = 0,
  y = 0,
  width = 120,
  height = 34,
  rotate = 0
}: Placed & { width?: number; height?: number; rotate?: number }) {
  const w = width / 2;
  const h = height / 2;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`} className="magnet">
      <ellipse cy={h + 8} rx={w} ry={4} fill="#000" opacity={0.35} filter="url(#lab-soft)" />
      <rect x={-w} y={-h} width={w} height={height} rx={Math.min(h * 0.4, 8)} fill="url(#lab-north)" stroke="#5a0e1a" strokeWidth={1} />
      <rect x={0} y={-h} width={w} height={height} rx={Math.min(h * 0.4, 8)} fill="url(#lab-south)" stroke="#0e2a5c" strokeWidth={1} />
      <rect x={-w + 4} y={-h + 3} width={width - 8} height={height * 0.2} rx={height * 0.1} fill="#fff" opacity={0.3} />
      <text x={-w / 2} y={height * 0.17} textAnchor="middle" fontSize={height * 0.5} fontWeight={800} fill="#fff">N</text>
      <text x={w / 2} y={height * 0.17} textAnchor="middle" fontSize={height * 0.5} fontWeight={800} fill="#fff">S</text>
    </g>
  );
}

/** A circular coil seen edge-on, with the current direction marked. */
export function CoilLoop({
  radius,
  turns = 1,
  current = 0,
  direction = 1
}: {
  radius: number;
  turns?: number;
  current?: number;
  direction?: 1 | -1;
}) {
  const live = Math.abs(current) > 1e-9;
  return (
    <g className="coil">
      <ellipse rx={radius * 0.3} ry={radius} fill="none" stroke="#7a4219" strokeWidth={5} />
      <ellipse rx={radius * 0.3} ry={radius} fill="none" stroke="url(#lab-copper)" strokeWidth={3.4} />
      {live ? <ellipse rx={radius * 0.3} ry={radius} fill="none" stroke="#25d0ee" strokeWidth={1} opacity={0.8} /> : null}
      <text y={-radius - 10} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">
        N = {turns}
      </text>
      <text y={radius + 18} textAnchor="middle" style={{ fontSize: 12.5 }} fill={live ? '#25d0ee' : '#5e7189'}>
        {direction > 0 ? '⊙ out of page' : '⊗ into page'}
      </text>
    </g>
  );
}

/** A solenoid: copper windings on a clear former, rear half of each turn behind, front half over it. */
export function SolenoidSvg({
  x = 0,
  y = 0,
  length,
  radius,
  turns,
  live
}: Placed & { length: number; radius: number; turns: number; live?: boolean }) {
  const n = Math.max(3, Math.min(Math.round(turns), 40));
  const step = length / n;
  const rx = Math.max(step * 0.34, 2.5);
  return (
    <g transform={`translate(${x} ${y})`} className="solenoid">
      <rect x={0} y={-radius} width={length} height={radius * 2} fill="#bfe6f7" opacity={0.09} stroke="#9fd8f2" strokeOpacity={0.4} />
      {Array.from({ length: n }, (_, i) => (
        <ellipse key={`b${i}`} cx={i * step + step / 2} cy={0} rx={rx} ry={radius} fill="none" stroke="#7a4219" strokeWidth={3.4} opacity={0.8} />
      ))}
      {Array.from({ length: n }, (_, i) => {
        const cx = i * step + step / 2;
        return (
          <g key={`f${i}`}>
            <path d={`M${cx} ${-radius} A${rx} ${radius} 0 0 1 ${cx} ${radius}`} fill="none" stroke="url(#lab-copper)" strokeWidth={3.6} />
            <path d={`M${cx + 0.8} ${-radius + 3} A${rx - 0.8} ${radius - 3} 0 0 1 ${cx + 0.8} ${radius - 3}`} fill="none" stroke="#ffe3bd" strokeWidth={0.9} opacity={0.5} />
          </g>
        );
      })}
      <line x1={-18} y1={0} x2={0} y2={0} className={liveClass(live)} />
      <line x1={length} y1={0} x2={length + 18} y2={0} className={liveClass(live)} />
    </g>
  );
}

/* ── electrostatics ─────────────────────────────────────────────────────── */

/** A charged metal sphere: gloss and shading, coloured by sign (read from the model, never assumed). */
export function ChargeGlyph({
  x = 0,
  y = 0,
  q,
  radius = 14,
  label
}: Placed & { q: number; radius?: number; label?: string }) {
  const positive = q >= 0;
  return (
    <g transform={`translate(${x} ${y})`} className="charge">
      <circle r={radius + 5} fill={positive ? '#ff6b7d' : '#5aa9ff'} opacity={0.14} />
      <circle r={radius} fill={positive ? 'url(#lab-sphere-pos)' : 'url(#lab-sphere-neg)'} stroke={positive ? '#5a0e1a' : '#0e2a5c'} strokeWidth={1.2} />
      <ellipse cx={-radius * 0.32} cy={-radius * 0.42} rx={radius * 0.34} ry={radius * 0.2} fill="#fff" opacity={0.55} transform={`rotate(-30 ${-radius * 0.32} ${-radius * 0.42})`} />
      <text y={radius * 0.4} textAnchor="middle" fontSize={radius * 1.15} fontWeight={800} fill="#fff" stroke="#00000055" strokeWidth={0.8}>
        {positive ? '+' : '−'}
      </text>
      {label ? (
        <text y={radius + 16} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/* ── metre bridge ───────────────────────────────────────────────────────── */

/** The 1 m constantan wire with its metre scale and the jockey at `jockeyCm`. */
export function MetreBridgeWire({
  x = 0,
  y = 0,
  length,
  jockeyCm,
  live,
  showScale = true
}: Placed & { length: number; jockeyCm: number; live?: boolean; showScale?: boolean }) {
  const f = Math.max(0, Math.min(100, jockeyCm)) / 100;
  return (
    <g className="metre-bridge">
      {/* Boxwood board with a metre rule, copper end strips and binding posts. */}
      <rect x={x - 22} y={y - 17} width={length + 44} height={62} rx={5} fill="url(#lab-wood)" stroke="#2b1a0c" />
      <rect x={x - 6} y={y + 2} width={length + 12} height={16} rx={2} fill="#f0e2bd" opacity={0.92} />
      {[0, 1].map((k) => (
        <g key={k}>
          <rect x={k === 0 ? x - 20 : x + length + 4} y={y - 12} width={16} height={36} rx={2} fill="url(#lab-copper)" stroke="#5a3210" />
          <circle cx={k === 0 ? x - 12 : x + length + 12} cy={y - 4} r={4.5} fill="url(#lab-brass)" stroke="#6f5320" />
        </g>
      ))}
      <line x1={x} y1={y} x2={x + length} y2={y} stroke="#b8b8b8" strokeWidth={3.2} />
      <line x1={x} y1={y - 1} x2={x + length} y2={y - 1} stroke="#fff" strokeWidth={0.8} opacity={0.6} />
      {showScale
        ? Array.from({ length: 21 }, (_, i) => {
            const px = x + (i / 20) * length;
            const major = i % 5 === 0;
            return (
              <g key={i}>
                <line x1={px} y1={y + 4} x2={px} y2={y + (major ? 14 : 9)} stroke="#2b1a0c" strokeWidth={major ? 1.4 : 0.8} />
                {major ? (
                  <text x={px} y={y + 41} textAnchor="middle" style={{ fontSize: 11.5 }} fill="#f3e6c4" fontWeight={700}>
                    {i * 5}
                  </text>
                ) : null}
              </g>
            );
          })
        : null}
      <g transform={`translate(${x + f * length} ${y})`}>
        <rect x={-6} y={-30} width={12} height={20} rx={2.5} fill="url(#lab-brass)" stroke="#6f5320" />
        <path d="M -3 -10 L 3 -10 L 0 0 Z" fill="#d9dee5" stroke="#6f7886" strokeWidth={0.6} />
        <circle cx={0} cy={-34} r={3.5} fill={live ? '#25d0ee' : '#8497ad'} />
      </g>
    </g>
  );
}

/* ── semiconductor ──────────────────────────────────────────────────────── */

/** A junction diode symbol; it glows only when it is actually conducting. */
export function DiodeSvg({
  forward,
  current = 0,
  live
}: {
  forward: boolean;
  current?: number;
  live?: boolean;
}) {
  const conducting = live !== undefined ? live : Math.abs(current) > 1e-9;
  return (
    <g className="diode" transform={forward ? undefined : 'scale(-1 1)'}>
      <line x1={-30} y1={0} x2={-18} y2={0} className={liveClass(conducting)} />
      <line x1={18} y1={0} x2={30} y2={0} className={liveClass(conducting)} />
      {/* The component itself: a glass-bodied silicon diode, silver band at the cathode. */}
      <ellipse cx={0} cy={13} rx={17} ry={3} fill="#000" opacity={0.4} filter="url(#lab-soft)" />
      <rect x={-18} y={-9} width={36} height={18} rx={7} fill={conducting ? '#1d5a3a' : '#2a2320'} stroke="#07090d" />
      <rect x={-15} y={-7} width={30} height={5} rx={2.5} fill="#fff" opacity={0.28} />
      <rect x={10} y={-9} width={6} height={18} fill="url(#lab-metal-h)" stroke="#07090d" />
      <path d="M -9 -6 L 6 0 L -9 6 Z" fill={conducting ? '#7dffb0' : '#8497ad'} style={conducting ? { filter: 'drop-shadow(0 0 4px #45d68b)' } : undefined} />
    </g>
  );
}

/** Wraps stage content that must sit above the bench board. */
export function Instrument({ children }: { children: ReactNode }) {
  return <g className="instrument">{children}</g>;
}


/** A bench laser: anodised cylinder on a stand, brass end cap, glowing aperture in the beam colour. */
export function LaserHead({ x = 0, y = 0, colour = '#ff5a5a', label }: Placed & { colour?: string; label?: string }) {
  return (
    <g className="laser-head">
      <ellipse cx={x + 30} cy={y + 52} rx={40} ry={6} fill="#000" opacity={0.5} filter="url(#lab-soft)" />
      <rect x={x + 14} y={y + 16} width={10} height={36} fill="url(#lab-metal-h)" stroke="#07090d" />
      <rect x={x + 2} y={y + 48} width={50} height={8} rx={3} fill="url(#lab-ebonite)" stroke="#07090d" />
      <rect x={x} y={y - 16} width={54} height={32} rx={7} fill="url(#lab-metal)" stroke="#07090d" />
      <rect x={x + 4} y={y - 13} width={46} height={5} rx={2.5} fill="#fff" opacity={0.3} />
      <rect x={x} y={y - 16} width={10} height={32} rx={4} fill="url(#lab-brass)" stroke="#6f5320" />
      <rect x={x + 50} y={y - 7} width={6} height={14} rx={2} fill="#10161f" stroke="#07090d" />
      <circle cx={x + 56} cy={y} r={4} fill={colour} style={{ filter: `drop-shadow(0 0 8px ${colour})` }} />
      {label ? (
        <text x={x + 27} y={y + 74} textAnchor="middle" style={{ fontSize: 13 }} fill="#a9bbcf">{label}</text>
      ) : null}
    </g>
  );
}
