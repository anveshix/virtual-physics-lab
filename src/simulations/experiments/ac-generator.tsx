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
    { kind: 'slider', key: 'n', label: 'Turns N', symbol: 'N', unit: '', min: 20, max: 400, step: 10, initial: 100, precision: 0, hint: 'Turns of wire on the armature' },
    { kind: 'slider', key: 'b', label: 'Magnetic field B', symbol: 'B', unit: 'T', min: 0.05, max: 1, step: 0.05, initial: 0.3, precision: 2 },
    { kind: 'slider', key: 'a', label: 'Area of the coil A', symbol: 'A', unit: 'cm²', min: 50, max: 400, step: 10, initial: 200, precision: 0 }
  ],
  defaults: { theta: 60, f: 50, n: 100, b: 0.3, a: 200 }
};

const education: EducationPack = {
  theory: [
    'An AC generator turns mechanical work into electrical energy by rotating a coil in a uniform magnetic field. When the normal to the coil makes an angle θ = ωt with the field, the flux through one turn is Φ = BA cos ωt. By Faraday’s law the emf of N turns is ε = −N dΦ/dt = NBAω sin ωt: a sine wave of frequency f = ω/2π, whose peak is ε₀ = NBAω.',
    'The emf is zero when the coil lies perpendicular to the field (θ = 0°, 180°): the flux is greatest, but it is not changing. It is greatest when the coil lies along the field (θ = 90°, 270°): the flux is zero, but it is changing fastest, since the sides of the coil cut the field at right angles. The emf reverses each half turn, so the current in an external circuit alternates.',
    'The peak emf grows with N, B, A and the speed of rotation. The rms value ε₀/√2 is what a meter reads and what heats a resistor as much as a steady voltage of that value would. Slip rings and carbon brushes carry the current out of the rotating coil. In a power station the same principle works with steam or water turbines turning the armature.'
  ],
  formulas: [
    { tex: '\\Phi = N B A\\cos\\omega t', caption: 'Flux linked with the coil (N turns).' },
    { tex: '\\varepsilon = -\\frac{d\\Phi}{dt} = N B A \\omega \\sin\\omega t = \\varepsilon_0\\sin\\omega t', caption: 'Alternating emf of the generator.' },
    { tex: '\\varepsilon_0 = N B A \\omega = 2\\pi f\\, N B A, \\qquad \\varepsilon_{rms} = \\frac{\\varepsilon_0}{\\sqrt{2}}', caption: 'Peak and root-mean-square values.' }
  ],
  variables: [
    { symbol: '\\varepsilon_0', name: 'Peak emf', unit: 'V', note: 'Maximum of the sine wave' },
    { symbol: '\\omega', name: 'Angular speed', unit: 'rad s⁻¹', note: '2πf' },
    { symbol: 'N', name: 'Number of turns', unit: '—', note: 'Of the armature coil' },
    { symbol: 'A', name: 'Area of the coil', unit: 'm²', note: '1 cm² = 10⁻⁴ m²' },
    { symbol: '\\theta', name: 'Angle between the normal to the coil and B', unit: 'rad', note: 'θ = ωt' }
  ],
  procedure: [
    'Turn the angle through 0°, 30°, 60°, … 360° and record the emf at each.',
    'Check that the emf is zero when the coil is face-on (0°, 180°) and greatest when it is edge-on (90°, 270°).',
    'Read the peak emf and compare it with NBAω.',
    'Double the frequency, then the number of turns, then the field; the peak doubles each time.',
    'Check that the rms value is 0.707 times the peak.'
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
    { q: 'What is the rms value of the emf?', a: 'ε₀/√2 ≈ 0.707 ε₀; a steady voltage of this value would heat a resistor equally.' }
  ],
  resultTemplate:
    'The emf varied as sin θ, was zero when the coil faced the field and largest when it lay along it, and its peak equalled NBAω.'
};

/* ------------------------------------------------------------------- model */

interface Gen {
  theta: number;
  n: number;
  b: number;
  a: number;
  f: number;
  omega: number;
  peak: number;
  emf: number;
  flux: number;
}

function gen(params: ParamValues, thetaOverride?: number, fOverride?: number): Gen {
  const theta = thetaOverride ?? num(params, 'theta', 60);
  const f = fOverride ?? num(params, 'f', 50);
  const n = num(params, 'n', 100);
  const b = num(params, 'b', 0.3);
  const a = num(params, 'a', 200) * 1e-4;
  const omega = 2 * Math.PI * f;
  const peak = n * b * a * omega;
  return {
    theta,
    n,
    b,
    a,
    f,
    omega,
    peak,
    emf: peak * Math.sin(theta * D2R),
    flux: n * b * a * Math.cos(theta * D2R)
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
      ro('emf', 'Emf ε at this angle', g.emf, 'V', 3, { tone: g.emf < 0 ? 'neg' : Math.abs(g.emf) < 1e-9 ? 'dim' : 'normal' }),
      ro('peak', 'Peak emf ε₀ = NBAω', g.peak, 'V', 3),
      ro('rms', 'rms emf', g.peak / Math.SQRT2, 'V', 3),
      ro('flux', 'Flux linked NΦ', g.flux * 1e3, 'mWb', 3),
      ro('t', 'Period T', 1000 / g.f, 'ms', 3)
    ],
    graph: {
      title: 'Alternating emf of the generator',
      xLabel: 'θ = ωt (°)',
      yLabel: 'ε (V)',
      series: [
        { key: 'f', label: `f = ${g.f.toFixed(0)} Hz`, color: '#ff9ed6', points: wave(g.f) },
        { key: 'f2', label: `f = ${Math.min(2 * g.f, 200).toFixed(0)} Hz`, color: '#8497ad', points: wave(Math.min(2 * g.f, 200)), dashed: true }
      ],
      markers: [{ x: g.theta, y: g.emf, label: `${g.emf.toFixed(1)} V`, color: '#ffc65c' }],
      live: { x: g.theta, y: g.emf }
    },
    description: `A ${g.n.toFixed(0)}-turn coil of area ${(g.a * 1e4).toFixed(0)} square centimetres rotating at ${g.f.toFixed(0)} hertz in a field of ${g.b.toFixed(2)} tesla produces a peak emf of ${spokenQuantity(g.peak, 'volt', 3)}. At ${g.theta.toFixed(0)} degrees the emf is ${spokenQuantity(g.emf, 'volt', 3)}.`,
    result: `ε₀ = NBAω = ${formatQuantity(g.peak, 'V', 3)}, ε_rms = ${formatQuantity(g.peak / Math.SQRT2, 'V', 3)}; at θ = ${g.theta.toFixed(0)}° the emf is ${formatQuantity(g.emf, 'V', 3)} and the flux linked is ${formatQuantity(g.flux, 'Wb', 3)}.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const CX = 400;
const CY = 158;
const HALF = 74;

function Stage({ params, set, control }: StageApi) {
  const g = gen(params);
  const th = g.theta * D2R;
  // coil seen edge-on; its normal makes θ with the field (→). The sides are at ±HALF along the plane.
  const ex = -Math.sin(th) * HALF;
  const ey = -Math.cos(th) * HALF;
  const e1 = { x: CX + ex, y: CY + ey };
  const e2 = { x: CX - ex, y: CY - ey };
  const sign = Math.sign(g.emf);
  const norm = { x: CX + Math.cos(th) * 52, y: CY - Math.sin(th) * 52 };

  // the waveform scope
  const sc = { x: 120, y: 270, w: 560, h: 96 };
  const sx = (t: number) => sc.x + (t / 360) * sc.w;
  const sy = (e: number) => sc.y + sc.h / 2 - (e / Math.max(g.peak, 1e-9)) * (sc.h / 2 - 12);
  const path = Array.from({ length: 73 }, (_, i) => {
    const t = i * 5;
    return `${sx(t).toFixed(1)} ${sy(g.peak * Math.sin(t * D2R)).toFixed(1)}`;
  }).join(' L ');
  const fluxPath = Array.from({ length: 73 }, (_, i) => {
    const t = i * 5;
    return `${sx(t).toFixed(1)} ${sy(g.peak * Math.cos(t * D2R)).toFixed(1)}`;
  }).join(' L ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <defs>
        <radialGradient id="acg-crt" cx="0.5" cy="0.5" r="0.8">
          <stop offset="0" stopColor="#0a2318" />
          <stop offset="1" stopColor="#020a07" />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill="#0a1019" />

      {/* pole pieces of the permanent magnet */}
      <rect x={120} y={80} width={118} height={152} rx={8} fill="url(#lab-north)" stroke="#5a0e1a" strokeWidth={1.4} />
      <rect x={562} y={80} width={118} height={152} rx={8} fill="url(#lab-south)" stroke="#0e2a5c" strokeWidth={1.4} />
      <rect x={126} y={86} width={106} height={12} rx={5} fill="#fff" opacity={0.2} />
      <rect x={568} y={86} width={106} height={12} rx={5} fill="#fff" opacity={0.2} />
      <text x={179} y={168} textAnchor="middle" style={{ fontSize: 34 }} fontWeight={800} fill="#fff" opacity={0.92}>N</text>
      <text x={621} y={168} textAnchor="middle" style={{ fontSize: 34 }} fontWeight={800} fill="#fff" opacity={0.92}>S</text>
      {[100, 130, 158, 186, 214].map((y) => (
        <line key={y} x1={240} y1={y} x2={560} y2={y} stroke="#ffd257" strokeOpacity={0.55} strokeWidth={1.3} strokeDasharray="7 6" markerEnd="url(#ray-head-warm)" />
      ))}
      <text x={400} y={80} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={650} fill="#ffe9c4">B = {g.b.toFixed(2)} T →</text>

      {/* the rotating coil, seen end-on, on its axle */}
      <circle cx={CX} cy={CY} r={HALF + 6} fill="none" stroke="#33465c" strokeDasharray="3 5" />
      <line x1={e1.x} y1={e1.y} x2={e2.x} y2={e2.y} stroke="url(#lab-copper)" strokeWidth={7} strokeLinecap="round" />
      <line x1={e1.x} y1={e1.y} x2={e2.x} y2={e2.y} stroke="#ffe3bd" strokeOpacity={0.5} strokeWidth={1.4} />
      {[e1, e2].map((e, i) => (
        <g key={i}>
          <circle cx={e.x} cy={e.y} r={11} fill="#101a28" stroke="#9fb0c2" />
          {Math.abs(sign) < 0.001 ? (
            <circle cx={e.x} cy={e.y} r={2} fill="#5d7690" />
          ) : sign * (i === 0 ? 1 : -1) > 0 ? (
            <g>
              <circle cx={e.x} cy={e.y} r={4.5} fill="none" stroke="#ffc65c" strokeWidth={1.6} />
              <circle cx={e.x} cy={e.y} r={1.8} fill="#ffc65c" />
            </g>
          ) : (
            <g stroke="#ffc65c" strokeWidth={1.8}>
              <line x1={e.x - 4} y1={e.y - 4} x2={e.x + 4} y2={e.y + 4} />
              <line x1={e.x - 4} y1={e.y + 4} x2={e.x + 4} y2={e.y - 4} />
            </g>
          )}
        </g>
      ))}
      <circle cx={CX} cy={CY} r={8} fill="url(#lab-brass)" stroke="#6f5320" />
      <line x1={CX} y1={CY} x2={norm.x} y2={norm.y} stroke="#25d0ee" strokeWidth={2.4} markerEnd="url(#ray-head-cool)" />
      <text x={CX + Math.cos(th) * 70} y={CY - Math.sin(th) * 70 + 4} textAnchor="middle" paintOrder="stroke" stroke="#0a1019" strokeWidth={4} style={{ fontSize: 12.5 }} fontWeight={700} fill="#7fe0ff">n</text>
      <path d={`M ${CX + 34} ${CY} A 34 34 0 ${g.theta > 180 ? 1 : 0} 0 ${(CX + Math.cos(th) * 34).toFixed(1)} ${(CY - Math.sin(th) * 34).toFixed(1)}`} fill="none" stroke="#ffd991" strokeWidth={1.4} opacity={g.theta > 1 && g.theta < 359 ? 1 : 0} />

      {/* the waveform on a scope screen with the live point */}
      <rect x={sc.x - 14} y={sc.y - 14} width={sc.w + 28} height={sc.h + 28} rx={12} fill="url(#lab-ebonite)" stroke="#07090d" />
      <rect x={sc.x} y={sc.y} width={sc.w} height={sc.h} rx={6} fill="url(#acg-crt)" stroke="#0f3b2a" />
      {[90, 180, 270].map((t) => (
        <line key={t} x1={sx(t)} y1={sc.y} x2={sx(t)} y2={sc.y + sc.h} stroke="#1c6a49" strokeOpacity={0.5} />
      ))}
      <line x1={sc.x} y1={sc.y + sc.h / 2} x2={sc.x + sc.w} y2={sc.y + sc.h / 2} stroke="#2fb67f" strokeOpacity={0.7} />
      <path d={`M ${fluxPath}`} fill="none" stroke="#8fb4ff" strokeOpacity={0.5} strokeWidth={1.4} strokeDasharray="4 4" />
      <path d={`M ${path}`} fill="none" stroke="#5dffb0" strokeWidth={2.2} style={{ filter: 'drop-shadow(0 0 3px #45d68b)' }} />
      <line x1={sx(g.theta)} y1={sc.y + sc.h / 2} x2={sx(g.theta)} y2={sy(g.emf)} stroke="#ffc65c" strokeOpacity={0.7} strokeDasharray="3 3" />
      <circle cx={sx(g.theta)} cy={sy(g.emf)} r={5.5} fill="#fff" style={{ filter: 'drop-shadow(0 0 6px #b8ffe0)' }} />
      {[0, 90, 180, 270, 360].map((t) => (
        <text key={t} x={sx(t)} y={sc.y + sc.h - 6} textAnchor={t === 0 ? 'start' : t === 360 ? 'end' : 'middle'} paintOrder="stroke" stroke="#020a07" strokeWidth={3} style={{ fontSize: 11.5 }} fill="#7d93aa" fontFamily="ui-monospace, monospace">{t}°</text>
      ))}
      <text x={sc.x + 8} y={sc.y + 16} paintOrder="stroke" stroke="#020a07" strokeWidth={3} style={{ fontSize: 11.5 }} fill="#5dffb0" fontFamily="ui-monospace, monospace">ε (solid) · flux (dashed)</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        ε = NBAω sin θ = {formatQuantity(g.emf, 'V', 3)}
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        peak ε₀ = {formatQuantity(g.peak, 'V', 3)} · rms = {formatQuantity(g.peak / Math.SQRT2, 'V', 3)} · θ = {g.theta.toFixed(0)}°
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
            return Math.abs(s) < 0.2 ? Number.NaN : Number(r.emf) / s;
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
