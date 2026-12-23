import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './ac-generator.meta';

export { meta };

const D2R = Math.PI / 180;

const definition: ExperimentDefinition = {
  id: meta.id,
  slug: meta.slug,
  title: meta.title,
  shortTitle: meta.shortTitle,
  aim: meta.aim,
  unit: meta.unit,
  chapter: meta.chapter,
  kind: meta.kind,
  difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle,
  accent: '#ff9ed6',
  controls: [
    {
      kind: 'slider',
      key: 'theta',
      label: 'Angle θ',
      symbol: '\\theta',
      unit: '°',
      min: 0,
      max: 360,
      step: 1,
      initial: 60,
      precision: 0,
      hint: 'Angle between the normal to the coil and the field; θ = ωt',
      stage: { x: 90, y: 424, length: 0 }
    },
    {
      kind: 'slider',
      key: 'f',
      label: 'Frequency',
      symbol: 'f',
      unit: 'Hz',
      min: 5,
      max: 100,
      step: 1,
      initial: 50,
      precision: 0,
      hint: 'Turns per second of the coil',
      stage: { x: 710, y: 424, length: 0 }
    },
    {
      kind: 'segmented', key: 'mode', label: 'Output', initial: 'ac', options: [
        { value: 'ac', label: 'AC — slip rings' },
        { value: 'dc', label: 'DC — split ring' }
      ]
    },
    { kind: 'slider', key: 'n', label: 'Turns N', symbol: 'N', unit: '', min: 20, max: 400, step: 10, initial: 100, precision: 0, hint: 'Turns of wire on the armature' },
    { kind: 'slider', key: 'b', label: 'Magnetic field B', symbol: 'B', unit: 'T', min: 0.05, max: 1, step: 0.05, initial: 0.3, precision: 2 },
    { kind: 'slider', key: 'a', label: 'Area of the coil A', symbol: 'A', unit: 'cm²', min: 50, max: 400, step: 10, initial: 200, precision: 0 }
  ],
  defaults: { theta: 60, f: 50, mode: 'ac', n: 100, b: 0.3, a: 200 }
};

const education: EducationPack = {
  theory: [
    'An AC generator turns mechanical work into electrical energy by rotating a coil in a uniform magnetic field. When the normal to the coil makes an angle θ = ωt with the field, the flux through one turn is Φ = BA cos ωt. By Faraday’s law the emf of N turns is ε = −N dΦ/dt = NBAω sin ωt: a sine wave of frequency f = ω/2π, whose peak is ε₀ = NBAω.',
    'The emf is zero when the coil lies perpendicular to the field (θ = 0°, 180°): the flux is greatest, but it is not changing. It is greatest when the coil lies along the field (θ = 90°, 270°): the flux is zero, but it is changing fastest, since the sides of the coil cut the field at right angles. The emf reverses each half turn, so the current in an external circuit alternates.',
    'The peak emf grows with N, B, A and the speed of rotation. The rms value ε₀/√2 is what a meter reads and what heats a resistor as much as a steady voltage of that value would. Slip rings and carbon brushes carry the current out of the rotating coil. In a power station the same principle works with steam or water turbines turning the armature.',
    'Replace the two slip rings by a single split ring — one ring cut into two halves, each soldered to an end of the coil — and the machine becomes a DC generator. The coil emf still reverses every half turn, but as the coil turns the brushes, which do not move, pass from one half of the ring to the other at exactly that moment. The connections to the outside circuit are therefore swapped in step with the emf, and the current in the external circuit keeps the same direction. The output is a pulsating direct emf, ε = NBAω|sin ωt|, whose average value is 2ε₀/π; a steady voltage needs several coils or a smoothing capacitor.'
  ],
  formulas: [
    { tex: '\\Phi = N B A\\cos\\omega t', caption: 'Flux linked with the coil (N turns).' },
    { tex: '\\varepsilon = -\\frac{d\\Phi}{dt} = N B A \\omega \\sin\\omega t = \\varepsilon_0\\sin\\omega t', caption: 'Alternating emf of the generator.' },
    { tex: '\\varepsilon_0 = N B A \\omega = 2\\pi f\\, N B A, \\qquad \\varepsilon_{rms} = \\frac{\\varepsilon_0}{\\sqrt{2}}', caption: 'Peak and root-mean-square values.' },
    { tex: '\\varepsilon_{dc} = N B A\\,\\omega\\,|\\sin\\omega t|, \\qquad \\overline{\\varepsilon_{dc}} = \\frac{2}{\\pi}\\varepsilon_0', caption: 'Pulsating output of a split-ring (DC) generator and its average.' }
  ],
  variables: [
    { symbol: '\\varepsilon_0', name: 'Peak emf', unit: 'V', note: 'Maximum of the sine wave' },
    { symbol: '\\omega', name: 'Angular speed', unit: 'rad s⁻¹', note: '2πf' },
    { symbol: 'N', name: 'Number of turns', unit: '—', note: 'Of the armature coil' },
    { symbol: 'A', name: 'Area of the coil', unit: 'm²', note: '1 cm² = 10⁻⁴ m²' },
    { symbol: '\\theta', name: 'Angle between the normal to the coil and B', unit: 'rad', note: 'θ = ωt' },
    { symbol: '\\varepsilon_{dc}', name: 'Average emf of a DC generator', unit: 'V', note: '2ε₀/π' }
  ],
  procedure: [
    'Turn the angle through 0°, 30°, 60°, … 360° and record the emf at each.',
    'Check that the emf is zero when the coil is face-on (0°, 180°) and greatest when it is edge-on (90°, 270°).',
    'Read the peak emf and compare it with NBAω.',
    'Double the frequency, then the number of turns, then the field; the peak doubles each time.',
    'Check that the rms value is 0.707 times the peak.',
    'Switch the output to DC: the negative half-cycles fold upwards, the trace never crosses zero, and the average 2ε₀/π appears among the readouts.'
  ],
  precautions: [
    'The field must be uniform over the whole area swept by the coil.',
    'Keep the brushes clean and well pressed on the slip rings so that the contact resistance is small.',
    'Measure the angle from the position where the flux is greatest.'
  ],
  sourcesOfError: [
    'A non-uniform field near the edges of the pole pieces.',
    'The resistance and inductance of the coil, which reduce the terminal voltage below the emf when current is drawn.',
    'Irregular speed of rotation.'
  ],
  tips: [
    'Watch the dot move on the sine curve as the coil turns: the emf follows the rate at which the flux curve falls.',
    'The flux curve is a cosine and the emf curve a sine: they are a quarter of a cycle out of step.'
  ],
  viva: [
    { q: 'Write the emf of an AC generator.', a: 'ε = NBAω sin ωt, with peak ε₀ = NBAω and frequency f = ω/2π.' },
    { q: 'Why is the emf zero when the coil is perpendicular to the field?', a: 'Then the flux is greatest, but its rate of change is zero, because the sides of the coil move along the field and cut no lines.' },
    { q: 'How many times does the emf reverse in one rotation?', a: 'Twice: once every half turn.' },
    { q: 'What do slip rings do?', a: 'They keep a continuous contact with the rotating coil, so the current is taken out without a commutator — the output remains alternating.' },
    { q: 'What does a split-ring commutator do?', a: 'It swaps the connections to the external circuit every half turn, at the same moment as the coil emf reverses, so the output current keeps one direction: pulsating DC rather than AC.' },
    { q: 'Why is the output of a DC generator not steady?', a: 'Because a single coil gives ε = NBAω|sin ωt|, which falls to zero twice a turn. Its average is 2ε₀/π, and a practical machine uses many coils or a capacitor to smooth it.' },
    { q: 'What is the rms value of the emf?', a: 'ε₀/√2 ≈ 0.707 ε₀; a steady voltage of this value would heat a resistor equally.' }
  ],
  resultTemplate:
    'The emf varied as sin θ, was zero when the coil faced the field and largest when it lay along it, and its peak equalled NBAω.'
};

/* ------------------------------------------------------------------- model */

type Mode = 'ac' | 'dc';

interface Gen {
  theta: number;
  n: number;
  b: number;
  a: number;
  f: number;
  omega: number;
  peak: number;
  /** Emf of the coil itself, before the commutator. */
  raw: number;
  /** What the brushes deliver: alternating, or pulsating if the ring is split. */
  emf: number;
  /** Mean value of the output over a cycle — zero for AC, 2ε₀/π for DC. */
  average: number;
  flux: number;
  mode: Mode;
}

function gen(params: ParamValues, thetaOverride?: number, fOverride?: number): Gen {
  const theta = thetaOverride ?? num(params, 'theta', 60);
  const f = fOverride ?? num(params, 'f', 50);
  const n = num(params, 'n', 100);
  const b = num(params, 'b', 0.3);
  const a = num(params, 'a', 200) * 1e-4;
  const mode: Mode = String(params.mode ?? 'ac') === 'dc' ? 'dc' : 'ac';
  const omega = 2 * Math.PI * f;
  const peak = n * b * a * omega;
  // Snap the float noise at the zeros of the sine: sin(180°) is not exactly 0,
  // and a reading of -46.2 fV reads as a blunder rather than as zero.
  const raw = peak * Math.sin(theta * D2R);
  const flux = n * b * a * Math.cos(theta * D2R);
  // A split-ring commutator swaps the brushes every half turn, so the coil's
  // alternating emf reaches the external circuit as a pulsating direct emf.
  const emf = mode === 'dc' ? Math.abs(raw) : raw;
  return {
    theta,
    n,
    b,
    a,
    f,
    omega,
    peak,
    raw,
    emf: Math.abs(emf) < peak * 1e-9 ? 0 : emf,
    average: mode === 'dc' ? (2 * peak) / Math.PI : 0,
    flux: Math.abs(flux) < Math.abs(peak) * 1e-9 ? 0 : flux,
    mode
  };
}

function compute(params: ParamValues): ModelOutput {
  const g = gen(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('theta', 'Angle', g.theta, 0, 360),
    validateRange('f', 'Frequency', g.f, 5, 100),
    validateRange('n', 'Turns', g.n, 20, 400),
    validateRange('b', 'Field', g.b, 0.05, 1),
    validateRange('a', 'Area', g.a * 1e4, 50, 400)
  );
  const wave = (f: number) => {
    const pts: { x: number; y: number }[] = [];
    for (let t = 0; t <= 360.0001; t += 5) pts.push({ x: t, y: gen(params, t, f).emf });
    return pts;
  };
  return {
    issues,
    readouts: [
      ro('emf', g.mode === 'dc' ? 'Terminal emf ε (pulsating)' : 'Emf ε at this angle', g.emf, 'V', 3, {
        tone: g.emf < 0 ? 'neg' : Math.abs(g.emf) < 1e-9 ? 'dim' : 'normal'
      }),
      ...(g.mode === 'dc' ? [ro('avg', 'DC value 2ε₀/π', g.average, 'V', 3)] : []),
      ro('peak', 'Peak emf ε₀ = NBAω', g.peak, 'V', 3),
      ro('rms', 'rms emf', g.peak / Math.SQRT2, 'V', 3),
      ro('flux', 'Flux linked NΦ', g.flux * 1e3, 'mWb', 3),
      ro('t', 'Period T', 1000 / g.f, 'ms', 3)
    ],
    graph: {
      title: g.mode === 'dc' ? 'Pulsating emf of the DC generator' : 'Alternating emf of the generator',
      xLabel: 'θ = ωt (°)',
      yLabel: 'ε (V)',
      series: [
        { key: 'f', label: `f = ${g.f.toFixed(0)} Hz`, color: '#ff9ed6', points: wave(g.f) },
        { key: 'f2', label: `f = ${Math.min(2 * g.f, 200).toFixed(0)} Hz`, color: '#bcd0c3', points: wave(Math.min(2 * g.f, 200)), dashed: true }
      ],
      markers: [{ x: g.theta, y: g.emf, label: `${g.emf.toFixed(1)} V`, color: '#ffc65c' }],
      live: { x: g.theta, y: g.emf }
    },
    description: `A ${g.n.toFixed(0)}-turn coil of area ${(g.a * 1e4).toFixed(0)} square centimetres rotating at ${g.f.toFixed(0)} hertz in a field of ${g.b.toFixed(2)} tesla produces a peak emf of ${spokenQuantity(g.peak, 'volt', 3)}. At ${g.theta.toFixed(0)} degrees the emf is ${spokenQuantity(g.emf, 'volt', 3)}.`,
    result: `ε₀ = NBAω = ${formatQuantity(g.peak, 'V', 3)}, ε_rms = ${formatQuantity(g.peak / Math.SQRT2, 'V', 3)}; at θ = ${g.theta.toFixed(0)}° the emf is ${formatQuantity(g.emf, 'V', 3)} and the flux linked is ${formatQuantity(g.flux, 'Wb', 3)}${g.mode === 'dc' ? `. The split ring rectifies the coil's alternating emf, so the output never reverses and averages ${formatQuantity(g.average, 'V', 3)}` : ''}.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const CX = 400;
const CY = 128;

/**
 * The coil turns about an axis that points out of the page. That axis is drawn
 * obliquely — down and to the right — so the coil reads as a rectangle in
 * perspective rather than as a line, and the shaft that carries the slip rings
 * can run along it to the brushes.
 */
const AXLE = { x: 0.55, y: 0.45 };
const AXLE_LEN = Math.hypot(AXLE.x, AXLE.y);
const AXLE_U = { x: AXLE.x / AXLE_LEN, y: AXLE.y / AXLE_LEN };
/** Across the shaft, in the page: the long axis of a slip ring seen in perspective. */
const RING_AXIS = { x: -AXLE_U.y, y: AXLE_U.x };
const RING_TILT = (Math.atan2(RING_AXIS.y, RING_AXIS.x) * 180) / Math.PI;

/** Where the two slip rings sit along the shaft, and how far the brushes hang below them. */
const RING_AT = [104, 150];
const BRUSH_DROP = 13;
const BRUSH_OUT = 38;

/**
 * The split ring of a DC generator: one ring cut into two halves. It is drawn
 * in the same oblique perspective as the slip rings, so its two cuts fall at
 * the top and bottom of the ellipse and the halves are the left and right ones.
 */
const RING_RX = 18;
const RING_RY = 7;
const SPLIT_GAP = 0.22;
/** Parametric angle of the topmost point of that ellipse. */
const RING_TOP = Math.atan2(AXLE_U.y * RING_RY, RING_AXIS.y * RING_RX);

const ringPoint = (c: { x: number; y: number }, u: number) => ({
  x: c.x + RING_AXIS.x * RING_RX * Math.cos(u) + AXLE_U.x * RING_RY * Math.sin(u),
  y: c.y + RING_AXIS.y * RING_RX * Math.cos(u) + AXLE_U.y * RING_RY * Math.sin(u)
});

/** One half of the split ring, traced along the ellipse from u0 to u1. */
const ringArc = (c: { x: number; y: number }, u0: number, u1: number): string => {
  const N = 26;
  const pts: string[] = [];
  for (let i = 0; i <= N; i++) {
    const p = ringPoint(c, u0 + ((u1 - u0) * i) / N);
    pts.push(`${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  }
  return pts.join(' ');
};

function Stage({ params, set, control }: StageApi) {
  const g = gen(params);
  const th = g.theta * D2R;

  // The coil's plane holds the rotation axis and this direction; its normal is
  // at θ to the field, which is what makes the flux BA cos θ.
  const side = { x: -Math.sin(th), y: -Math.cos(th) };
  const normal = { x: Math.cos(th), y: -Math.sin(th) };
  // Drawn across the face, so the rectangle keeps its shape as it turns instead
  // of closing to a line when its plane happens to line up with the axle.
  const depth = { x: -side.y, y: side.x };

  // Area sets the face of the coil; the number of turns sets how densely it is
  // wound. Both are drawn, so moving either slider changes what is on the bench.
  // The exponent is a little under 1/2 so that the largest coil still fits
  // inside the pole gap instead of poking through the yoke.
  const areaScale = Math.pow(Math.max(g.a, 1e-9) / 0.02, 0.4);
  const halfH = 40 * areaScale;
  const halfD = 33 * areaScale;
  const turns = Math.max(1, Math.min(10, 1 + Math.round((g.n - 20) / 34)));
  const pitch = 2.2;

  const along = (t: number) => ({ x: CX + AXLE_U.x * t, y: CY + AXLE_U.y * t });
  const rings = RING_AT.map(along);
  const dc = g.mode === 'dc';
  const ringMid = along(160);
  const brushL = { x: ringPoint(ringMid, 0).x + RING_AXIS.x * 9, y: ringPoint(ringMid, 0).y + RING_AXIS.y * 9 };
  const brushR = { x: ringPoint(ringMid, Math.PI).x - RING_AXIS.x * 9, y: ringPoint(ringMid, Math.PI).y - RING_AXIS.y * 9 };
  const shaftEnd = along(176);
  const sideMid = (a: number) => ({ x: CX + side.x * halfH * a, y: CY + side.y * halfH * a });
  const sign = Math.abs(g.emf) < g.peak * 1e-6 ? 0 : Math.sign(g.emf);

  // The turns are stacked along the axle, each a rectangle seen in perspective.
  const turnPath = (k: number) => {
    const off = (k - (turns - 1) / 2) * pitch;
    const c = { x: CX + depth.x * off, y: CY + depth.y * off };
    const corner = (a: number, b: number) =>
      `${(c.x + side.x * halfH * a + depth.x * halfD * b).toFixed(1)} ${(c.y + side.y * halfH * a + depth.y * halfD * b).toFixed(1)}`;
    return `M ${corner(1, 1)} L ${corner(-1, 1)} L ${corner(-1, -1)} L ${corner(1, -1)} Z`;
  };

  // The field between the pole pieces: more lines, closer together, for a stronger B.
  const fieldLines = 3 + Math.round(((g.b - 0.05) / 0.95) * 6);
  const fieldTop = 88;
  const fieldBot = 184;
  const fieldY = Array.from({ length: fieldLines }, (_, i) => fieldTop + ((fieldBot - fieldTop) * i) / (fieldLines - 1));

  // the waveform scope
  const sc = { x: 72, y: 298, w: 656, h: 70 };
  const sx = (t: number) => sc.x + (t / 360) * sc.w;
  const sy = (e: number) => sc.y + sc.h / 2 - (e / Math.max(g.peak, 1e-9)) * (sc.h / 2 - 10);
  const wave = (phase: number, rectify = false) =>
    Array.from({ length: 73 }, (_, i) => {
      const t = i * 5;
      const v = g.peak * Math.sin(t * D2R + phase);
      return `${sx(t).toFixed(1)} ${sy(rectify ? Math.abs(v) : v).toFixed(1)}`;
    }).join(' L ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <defs>
        <radialGradient id="acg-crt" cx="0.5" cy="0.5" r="0.8">
          <stop offset="0" stopColor="#0a2318" />
          <stop offset="1" stopColor="#020a07" />
        </radialGradient>
        <linearGradient id="acg-iron" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#54665e" />
          <stop offset="0.18" stopColor="#3c4c45" />
          <stop offset="0.55" stopColor="#1a3528" />
          <stop offset="1" stopColor="#0d2017" />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill="var(--board)" />

      {/* pole pieces of the permanent magnet, joined by the iron yoke below */}
      <rect x={96} y={196} width={618} height={18} rx={7} fill="url(#acg-iron)" stroke="#06120c" strokeWidth={1.2} />
      <rect x={104} y={199} width={602} height={3} rx={1.5} fill="#9ab2a7" opacity={0.35} />
      <rect x={100} y={66} width={110} height={130} rx={8} fill="url(#lab-north)" stroke="#5a0e1a" strokeWidth={1.4} />
      <rect x={590} y={66} width={110} height={130} rx={8} fill="url(#lab-south)" stroke="#0e2a5c" strokeWidth={1.4} />
      <rect x={106} y={72} width={98} height={11} rx={5} fill="#fff" opacity={0.2} />
      <rect x={596} y={72} width={98} height={11} rx={5} fill="#fff" opacity={0.2} />
      <text x={155} y={140} textAnchor="middle" style={{ fontSize: 32 }} fontWeight={800} fill="#fff" opacity={0.92}>N</text>
      <text x={645} y={140} textAnchor="middle" style={{ fontSize: 32 }} fontWeight={800} fill="#fff" opacity={0.92}>S</text>

      {/* the field, drawn between the poles — its density follows B */}
      {fieldY.map((y) => (
        <line key={y} x1={212} y1={y} x2={588} y2={y} stroke="#ffd257" strokeOpacity={0.3 + g.b * 0.45} strokeWidth={1.1 + g.b * 0.7} strokeDasharray="7 6" markerEnd="url(#ray-head-warm)" />
      ))}
      <text x={212} y={80} style={{ fontSize: 12.5 }} fontWeight={650} fill="#ffe9c4">
        B = {g.b.toFixed(2)} T · {fieldLines} lines
      </text>

      {/* the shaft, running out along the axis towards the viewer */}
      <line x1={CX - AXLE_U.x * 34} y1={CY - AXLE_U.y * 34} x2={shaftEnd.x} y2={shaftEnd.y} stroke="url(#lab-metal-h)" strokeWidth={9} strokeLinecap="round" />
      <line x1={CX - AXLE_U.x * 34} y1={CY - AXLE_U.y * 34} x2={shaftEnd.x} y2={shaftEnd.y} stroke="#fff" strokeOpacity={0.2} strokeWidth={1.4} strokeLinecap="round" />

      {/* the coil's two ends are brought out along the shaft to the rings */}
      {dc ? (
        <>
          <path d={`M ${along(34).x + RING_AXIS.x * 5} ${along(34).y + RING_AXIS.y * 5} L ${ringPoint(ringMid, RING_TOP).x} ${ringPoint(ringMid, RING_TOP).y}`} stroke="#c9793a" strokeWidth={2.2} fill="none" />
          <path d={`M ${along(52).x - RING_AXIS.x * 5} ${along(52).y - RING_AXIS.y * 5} L ${ringPoint(ringMid, RING_TOP + Math.PI).x} ${ringPoint(ringMid, RING_TOP + Math.PI).y}`} stroke="#c9793a" strokeWidth={2.2} fill="none" />
        </>
      ) : (
        <>
          <path d={`M ${along(34).x + RING_AXIS.x * 5} ${along(34).y + RING_AXIS.y * 5} L ${rings[0].x} ${rings[0].y}`} stroke="#c9793a" strokeWidth={2.2} fill="none" />
          <path d={`M ${along(52).x - RING_AXIS.x * 5} ${along(52).y - RING_AXIS.y * 5} L ${rings[1].x} ${rings[1].y}`} stroke="#c9793a" strokeWidth={2.2} fill="none" />
        </>
      )}

      {dc ? (
        /* A split-ring commutator: one ring cut in two, a brush on each half.
           The brushes sit opposite each other across the ring, so each keeps
           its own half and the output never reverses. */
        <g className="split-ring">
          <ellipse cx={ringMid.x} cy={ringMid.y} rx={RING_RX} ry={RING_RY} transform={`rotate(${RING_TILT} ${ringMid.x} ${ringMid.y})`} fill="#14251d" stroke="#0a1610" strokeWidth={1} />
          <path d={ringArc(ringMid, RING_TOP + SPLIT_GAP, RING_TOP + Math.PI - SPLIT_GAP)} fill="none" stroke="#c9a227" strokeWidth={3.2} strokeLinecap="round" />
          <path d={ringArc(ringMid, RING_TOP + Math.PI + SPLIT_GAP, RING_TOP + 2 * Math.PI - SPLIT_GAP)} fill="none" stroke="#c9a227" strokeWidth={3.2} strokeLinecap="round" />
          {[
            { c: brushL, dir: 1 },
            { c: brushR, dir: -1 }
          ].map(({ c, dir }, i) => (
            <g key={i}>
              <rect x={c.x - 7} y={c.y - 6} width={14} height={12} rx={2} fill="#2b3631" stroke="#070d0a" strokeWidth={0.9} />
              <rect x={c.x - 4.5} y={c.y - 6} width={9} height={3} rx={1.5} fill="#616c67" />
              <path
                d={`M ${c.x} ${c.y + 6 * dir} l -3.5 ${2.5 * dir} l 7 ${3.5 * dir} l -7 ${3.5 * dir} l 7 ${3.5 * dir} l -3.5 ${2.5 * dir}`}
                stroke="#a8b9b1"
                strokeWidth={1.1}
                fill="none"
                opacity={0.85}
              />
              <rect x={c.x - 6} y={dir > 0 ? c.y + 18 : c.y - 24} width={12} height={6} rx={2} fill="url(#lab-brass)" stroke="#5e4416" strokeWidth={0.9} />
            </g>
          ))}
        </g>
      ) : (
        /* Two slip rings, each with a carbon brush pressed on it by a spring. */
        rings.map((r, i) => (
          <g key={i} className="slip-ring">
            <ellipse cx={r.x} cy={r.y} rx={16} ry={6} transform={`rotate(${RING_TILT} ${r.x} ${r.y})`} fill="#1a3126" stroke="#c9a227" strokeWidth={3.2} />
            <ellipse cx={r.x} cy={r.y} rx={10.5} ry={3} transform={`rotate(${RING_TILT} ${r.x} ${r.y})`} fill="none" stroke="#8a6d1f" strokeWidth={1} />
            {/* the brush: a carbon block riding on the ring, sprung from a bracket below */}
            <rect x={r.x - 8} y={r.y + BRUSH_DROP - 7} width={16} height={14} rx={2} fill="#2b3631" stroke="#070d0a" strokeWidth={0.9} />
            <rect x={r.x - 5} y={r.y + BRUSH_DROP - 7} width={10} height={3.4} rx={1.5} fill="#616c67" />
            <path
              d={`M ${r.x} ${r.y + BRUSH_DROP + 7} l -4 3 l 8 4 l -8 4 l 8 4 l -4 3`}
              stroke="#a8b9b1"
              strokeWidth={1.1}
              fill="none"
              opacity={0.85}
            />
            <rect x={r.x - 7} y={r.y + BRUSH_OUT - 2} width={14} height={7} rx={2} fill="url(#lab-brass)" stroke="#5e4416" strokeWidth={0.9} />
          </g>
        ))
      )}

      {/* the coil itself, wound with `turns` turns */}
      <g className="armature-coil">
        {Array.from({ length: turns }, (_, k) => (
          <path
            key={k}
            d={turnPath(k)}
            fill={k === 0 ? 'rgba(201,121,58,0.16)' : 'none'}
            stroke="url(#lab-copper)"
            strokeWidth={k === 0 ? 2 : 1.5}
            strokeLinejoin="round"
          />
        ))}
      </g>

      {/* current direction in the two sides of the coil */}
      {[-1, 1].map((a, i) => {
        const m = sideMid(a);
        return (
          <g key={i}>
            <circle cx={m.x} cy={m.y} r={10} fill="#0f291d" stroke="#a8b9b1" strokeWidth={1.2} />
            {Math.abs(sign) < 0.001 ? (
              <circle cx={m.x} cy={m.y} r={2} fill="#6a8377" />
            ) : sign * (i === 0 ? -1 : 1) > 0 ? (
              <g>
                <circle cx={m.x} cy={m.y} r={4.5} fill="none" stroke="#ffc65c" strokeWidth={1.6} />
                <circle cx={m.x} cy={m.y} r={1.8} fill="#ffc65c" />
              </g>
            ) : (
              <g stroke="#ffc65c" strokeWidth={1.8}>
                <line x1={m.x - 4} y1={m.y - 4} x2={m.x + 4} y2={m.y + 4} />
                <line x1={m.x - 4} y1={m.y + 4} x2={m.x + 4} y2={m.y - 4} />
              </g>
            )}
          </g>
        );
      })}

      {/* the normal to the coil, and the angle it makes with the field */}
      <line x1={CX} y1={CY} x2={CX + normal.x * 46} y2={CY + normal.y * 46} stroke="#7af0dc" strokeWidth={2.4} markerEnd="url(#ray-head-cool)" />
      <text x={CX + normal.x * 62} y={CY + normal.y * 62 + 4} textAnchor="middle" paintOrder="stroke" stroke="var(--board)" strokeWidth={4} style={{ fontSize: 12.5 }} fontWeight={700} fill="#7fe0ff">n</text>
      <path d={`M ${CX + 30} ${CY} A 30 30 0 ${g.theta > 180 ? 1 : 0} 0 ${(CX + Math.cos(th) * 30).toFixed(1)} ${(CY - Math.sin(th) * 30).toFixed(1)}`} fill="none" stroke="#ffd991" strokeWidth={1.4} opacity={g.theta > 1 && g.theta < 359 ? 1 : 0} />

      {/* leads from the brush brackets out to the lamp */}
      {dc ? (
        <>
          <path d={`M ${brushL.x} ${brushL.y + 24} C ${brushL.x + 70} ${brushL.y - 4}, 630 246, 703 240`} stroke="#c9793a" strokeWidth={2} fill="none" />
          <path d={`M ${brushR.x} ${brushR.y - 24} C ${brushR.x + 70} ${brushR.y - 2}, 640 200, 703 226`} stroke="#c9793a" strokeWidth={2} fill="none" />
        </>
      ) : (
        <>
          <path d={`M ${rings[0].x} ${rings[0].y + BRUSH_OUT + 5} C ${rings[0].x + 60} ${rings[0].y + BRUSH_OUT - 13}, 640 222, 703 226`} stroke="#c9793a" strokeWidth={2} fill="none" />
          <path d={`M ${rings[1].x} ${rings[1].y + BRUSH_OUT + 5} C ${rings[1].x + 60} ${rings[1].y + BRUSH_OUT - 14}, 640 244, 703 240`} stroke="#c9793a" strokeWidth={2} fill="none" />
        </>
      )}

      {/* the external circuit the generator feeds — the lamp glows with the emf */}
      <g className="acg-load">
        <circle cx={720} cy={232} r={24} fill="#ffd257" opacity={0.05 + 0.2 * Math.min(1, Math.abs(g.emf) / Math.max(g.peak, 1e-9))} style={{ filter: 'blur(6px)' }} />
        <circle cx={720} cy={232} r={16} fill="#132a1f" stroke="#c9a227" strokeWidth={1.6} />
        <path d="M 709 221 L 731 243 M 731 221 L 709 243" stroke="#ffd257" strokeWidth={1.5} strokeLinecap="round" />
        <rect x={712} y={248} width={16} height={7} rx={2} fill="url(#lab-brass)" stroke="#5e4416" strokeWidth={0.8} />
        <text x={720} y={272} textAnchor="middle" style={{ fontSize: 11 }} fill="#dcebe0">lamp</text>
      </g>

      {/* labels for the parts that carry the current out */}
      <g className="acg-labels" style={{ fontSize: 11.5 }} fill="#c3d6ca">
        <text x={452} y={238} textAnchor="end">{dc ? 'split ring' : 'slip rings'}</text>
        <line x1={457} y1={234} x2={(dc ? ringMid.x : rings[0].x) - 17} y2={(dc ? ringMid.y : rings[0].y) + 1} stroke="#9db5a6" strokeWidth={1} />
        <text x={452} y={260} textAnchor="end">carbon brushes</text>
        <line x1={457} y1={256} x2={(dc ? brushL.x : rings[0].x) - 11} y2={(dc ? brushL.y : rings[0].y + BRUSH_DROP) + 4} stroke="#9db5a6" strokeWidth={1} />
      </g>

      {/* the waveform on a scope screen with the live point */}
      <rect x={sc.x - 16} y={sc.y - 14} width={sc.w + 32} height={sc.h + 44} rx={12} fill="url(#lab-ebonite)" stroke="#070d0a" />
      <rect x={sc.x} y={sc.y} width={sc.w} height={sc.h} rx={6} fill="url(#acg-crt)" stroke="#0f3b2a" />
      {[90, 180, 270].map((t) => (
        <line key={t} x1={sx(t)} y1={sc.y} x2={sx(t)} y2={sc.y + sc.h} stroke="#1c6a49" strokeOpacity={0.5} />
      ))}
      <line x1={sc.x} y1={sc.y + sc.h / 2} x2={sc.x + sc.w} y2={sc.y + sc.h / 2} stroke="#2fb67f" strokeOpacity={0.7} />
      <path d={`M ${wave(Math.PI / 2)}`} fill="none" stroke="#8fb4ff" strokeOpacity={0.55} strokeWidth={1.4} strokeDasharray="4 4" />
      <path d={`M ${wave(0, dc)}`} fill="none" stroke="#5dffb0" strokeWidth={2.2} style={{ filter: 'drop-shadow(0 0 3px #45d68b)' }} />
      <line x1={sx(g.theta)} y1={sc.y + sc.h / 2} x2={sx(g.theta)} y2={sy(g.emf)} stroke="#ffc65c" strokeOpacity={0.7} strokeDasharray="3 3" />
      <circle cx={sx(g.theta)} cy={sy(g.emf)} r={5.5} fill="#fff" style={{ filter: 'drop-shadow(0 0 6px #b8ffe0)' }} />
      {[0, 90, 180, 270, 360].map((t) => (
        <g key={t}>
          <line x1={sx(t)} y1={sc.y + sc.h} x2={sx(t)} y2={sc.y + sc.h + 4} stroke="#2fb67f" strokeOpacity={0.6} />
          <text x={sx(t)} y={sc.y + sc.h + 17} textAnchor={t === 0 ? 'start' : t === 360 ? 'end' : 'middle'} style={{ fontSize: 11 }} fill="#889f94" fontFamily="ui-monospace, monospace">{t}°</text>
        </g>
      ))}
      {/* scope readouts, boxed like the ones on a real instrument */}
      <rect x={sc.x + 6} y={sc.y + sc.h - 20} width={118} height={15} rx={4} fill="#020a07" fillOpacity={0.72} stroke="#1c6a49" strokeOpacity={0.8} />
      <line x1={sc.x + 12} y1={sc.y + sc.h - 12.5} x2={sc.x + 28} y2={sc.y + sc.h - 12.5} stroke="#5dffb0" strokeWidth={2} />
      <text x={sc.x + 33} y={sc.y + sc.h - 9} style={{ fontSize: 10.5 }} fill="#5dffb0" fontFamily="ui-monospace, monospace">ε</text>
      <line x1={sc.x + 46} y1={sc.y + sc.h - 12.5} x2={sc.x + 62} y2={sc.y + sc.h - 12.5} stroke="#8fb4ff" strokeWidth={1.4} strokeDasharray="4 3" />
      <text x={sc.x + 67} y={sc.y + sc.h - 9} style={{ fontSize: 10.5 }} fill="#8fb4ff" fontFamily="ui-monospace, monospace">flux</text>
      <rect x={sc.x + sc.w - 152} y={sc.y + 5} width={146} height={15} rx={4} fill="#020a07" fillOpacity={0.72} stroke="#1c6a49" strokeOpacity={0.8} />
      <text x={sc.x + sc.w - 12} y={sc.y + 16} textAnchor="end" style={{ fontSize: 10.5 }} fill="#ffc65c" fontFamily="ui-monospace, monospace">
        θ = {g.theta.toFixed(0)}° · ε = {g.emf === 0 ? '0' : `${g.emf > 0 ? '+' : ''}${g.emf.toFixed(0)}`} V
      </text>

      <text x={400} y={28} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eef4f1">
        ε = NBAω {dc ? '|sin θ|' : 'sin θ'} = {formatQuantity(g.emf, 'V', 3)}
      </text>
      <text x={400} y={50} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
        peak ε₀ = {formatQuantity(g.peak, 'V', 3)} · rms = {formatQuantity(g.peak / Math.SQRT2, 'V', 3)} · θ = {g.theta.toFixed(0)}° · N = {g.n.toFixed(0)} · A = {(g.a * 1e4).toFixed(0)} cm²
      </text>

      <Knob spec={control('theta', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={90} y={424} radius={18} label="Angle of the coil" />
      <Knob spec={control('f', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={710} y={424} radius={18} label="Frequency of rotation" />
    </svg>
  );
}

export default function AcGeneratorExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const g = gen(params);
        return (
          <>
            <ViewPill label="ε" value={g.emf.toFixed(1)} unit="V" />
            <ViewPill label="ε₀" value={g.peak.toFixed(1)} unit="V" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const g = gen(p);
        const sinOf = (row: Record<string, number | string>) => Number(row.emf) / g.peak;
        const peaks = rows
          .map((r) => {
            const s = Math.sin(Number(r.theta) * D2R);
            // |ε/sin θ| recovers the peak in both modes: a DC row is rectified,
            // so its emf is positive even where the sine is negative.
            return Math.abs(s) < 0.2 ? Number.NaN : Math.abs(Number(r.emf) / s);
          })
          .filter((v) => Number.isFinite(v));
        const mean = peaks.length ? peaks.reduce((a, b) => a + b, 0) / peaks.length : Number.NaN;
        return {
          title: 'Observation table — emf of a rotating coil',
          graph: { x: 'theta', y: 'emf', fit: false },
          columns: [
            col('theta', 'θ', '°', 0),
            col('emf', 'ε', 'V', 3),
            col('ratio', 'ε / ε₀', '', 3, true)
          ],
          capture: () => ({ theta: g.theta, emf: g.emf, ratio: 0 }),
          derive: (row) => ({ ...row, ratio: sinOf(row) }),
          comparison: { label: 'Peak emf ε₀', unit: 'V', experimental: mean, theoretical: g.peak, precision: 3 },
          extraFoot: [{ label: 'Phase', value: 'ε is zero at 0° and 180° (flux greatest) and greatest at 90° and 270° (flux zero).' }],
          captureHint: 'Record the emf at angles that are not close to 0° or 180° if you want the peak.'
        };
      }}
    />
  );
}

export { definition, education };
