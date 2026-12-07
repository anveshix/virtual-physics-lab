import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { SolenoidSvg, MeterFace } from '@/components/instruments/Instruments';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './mutual-inductance.meta';

export { meta };

const MU0 = 4 * Math.PI * 1e-7;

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
  accent: '#7fe0ff',
  controls: [
    { kind: 'slider', key: 'n1', label: 'Primary turns N₁', symbol: 'N₁', unit: 'turns', min: 100, max: 1000, step: 10, initial: 400, precision: 0, stage: { x: 110, y: 424, length: 0 } },
    { kind: 'slider', key: 'n2', label: 'Secondary turns N₂', symbol: 'N₂', unit: 'turns', min: 100, max: 1000, step: 10, initial: 200, precision: 0, stage: { x: 290, y: 424, length: 0 } },
    { kind: 'slider', key: 'a', label: 'Core area A', symbol: 'A', unit: 'cm²', min: 1, max: 20, step: 0.5, initial: 10, precision: 1, stage: { x: 470, y: 424, length: 0 } },
    { kind: 'slider', key: 'l', label: 'Length l', symbol: 'l', unit: 'cm', min: 5, max: 50, step: 0.5, initial: 20, precision: 1, stage: { x: 650, y: 424, length: 0 } },
    { kind: 'slider', key: 'f', label: 'Frequency f', symbol: 'f', unit: 'Hz', min: 10, max: 200, step: 1, initial: 50, precision: 0 },
    { kind: 'slider', key: 'i0', label: 'Peak primary current I₀', symbol: 'I₀', unit: 'A', min: 0.5, max: 5, step: 0.1, initial: 2, precision: 1 }
  ],
  defaults: { n1: 400, n2: 200, a: 10, l: 20, f: 50, i0: 2 }
};

const education: EducationPack = {
  theory: [
    'When the current in one coil changes, the magnetic flux through a neighbouring coil changes too, and an emf is induced in that neighbour. This is mutual induction. The flux linked with the secondary is proportional to the primary current, Φ₂ = MI₁, where M is the mutual inductance of the pair.',
    'For two long coils wound on a common core of cross-section A and length l, the field inside the primary is B = μ₀N₁I₁/l and almost all of it links the N₂ turns of the secondary. So M = μ₀N₁N₂A/l. M depends only on the geometry and the medium; it is the same whichever coil is the driver, and it is measured in henry.',
    'By Faraday’s law the emf induced in the secondary is ε₂ = −M dI₁/dt. If the primary current is sinusoidal, I₁ = I₀ sin ωt, the emf is ε₂ = −MωI₀ cos ωt. Its peak is MωI₀ and it is 90° out of phase with the primary current: it is largest when the primary current is changing fastest, that is when the current passes through zero.'
  ],
  formulas: [
    { tex: 'M = \\frac{\\mu_0 N_1 N_2 A}{l}', caption: 'Mutual inductance of two coils on a common long core.' },
    { tex: '\\varepsilon_2 = -M\\frac{dI_1}{dt}', caption: 'Emf induced in the secondary by a changing primary current.' },
    { tex: '\\varepsilon_{0} = M\\omega I_0, \\qquad \\omega = 2\\pi f', caption: 'Peak secondary emf for a sinusoidal primary current.' },
    { tex: 'M_{12} = M_{21} = M', caption: 'Reciprocity: the mutual inductance is the same for both coils.' }
  ],
  variables: [
    { symbol: 'M', name: 'Mutual inductance', unit: 'H (mH here)' },
    { symbol: 'N₁, N₂', name: 'Turns of primary and secondary', unit: '—' },
    { symbol: 'A', name: 'Cross-sectional area of the core', unit: 'm²' },
    { symbol: 'l', name: 'Length of the core', unit: 'm' },
    { symbol: 'ε₂', name: 'Induced emf in the secondary', unit: 'V' }
  ],
  procedure: [
    'Wind two coils on a common core and measure N₁, N₂, the area A and the length l.',
    'Calculate M = μ₀N₁N₂A/l.',
    'Connect the primary to an ac source and measure the peak primary current I₀ with an ammeter.',
    'Measure the peak secondary emf ε₀ on an oscilloscope or ac voltmeter at a known frequency.',
    'Calculate M = ε₀/(ωI₀) from the measurement and compare with the value from step 2.',
    'Use an oscilloscope to show that the two traces are 90° out of phase.'
  ],
  precautions: [
    'Do not exceed the rated current of the primary coil.',
    'Keep the secondary open or on a high-impedance meter when measuring the emf.',
    'Keep the coils fixed; moving them changes M.'
  ],
  sourcesOfError: [
    'The field is not uniform near the ends of a finite coil, so the formula overestimates M.',
    'Flux leakage: not all the primary flux links the secondary.',
    'Stray capacitance and resistance in the leads at high frequency.'
  ],
  tips: [
    'M is the same whichever coil is driven; this is reciprocity and can be checked by swapping the coils.',
    'Doubling the frequency doubles the induced emf for the same primary current.'
  ],
  viva: [
    { q: 'What is mutual inductance?', a: 'The property of two coils by which a change of current in one induces an emf in the other: M = ε₂/(dI₁/dt).' },
    { q: 'On what does M depend?', a: 'The number of turns of each coil, the area and length of the core, and the permeability of the medium through which the flux passes.' },
    { q: 'What is the unit of M?', a: 'The henry (H); in practice mutual inductances are given in millihenry.' },
    { q: 'Why is the emf 90° out of phase with the current?', a: 'The emf is proportional to dI/dt, which is 90° out of phase with I for a sinusoidal current.' },
    { q: 'What is the principle of a transformer?', a: 'Mutual induction between the primary and secondary coils on a common iron core.' }
  ],
  resultTemplate:
    'The calculated mutual inductance M = μ₀N₁N₂A/l agreed with the value from the peak emf M = ε₀/(ωI₀), and the emf was 90° out of phase with the primary current.'
};

/* ------------------------------------------------------------------- model */

interface Mi {
  n1: number;
  n2: number;
  a: number;
  l: number;
  f: number;
  i0: number;
  m: number;
  w: number;
  emf: number;
}

function mi(params: ParamValues): Mi {
  const n1 = num(params, 'n1', 400);
  const n2 = num(params, 'n2', 200);
  const a = num(params, 'a', 10) * 1e-4;
  const l = num(params, 'l', 20) * 1e-2;
  const f = num(params, 'f', 50);
  const i0 = num(params, 'i0', 2);
  const m = (MU0 * n1 * n2 * a) / l;
  const w = 2 * Math.PI * f;
  return { n1, n2, a, l, f, i0, m, w, emf: m * w * i0 };
}

function compute(params: ParamValues): ModelOutput {
  const d = mi(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('n1', 'Primary turns', d.n1, 100, 1000),
    validateRange('n2', 'Secondary turns', d.n2, 100, 1000),
    validateRange('a', 'Core area', d.a * 1e4, 1, 20),
    validateRange('l', 'Length', d.l * 1e2, 5, 50),
    validateRange('f', 'Frequency', d.f, 10, 200),
    validateRange('i0', 'Peak current', d.i0, 0.5, 5)
  );
  if (d.emf > 5) {
    issues.push({ field: 'f', severity: 'warning', message: 'The induced emf is several volts — check the insulation of the secondary.' });
  }
  const T = 2 / d.f;
  const pts = (fn: (t: number) => number) => Array.from({ length: 121 }, (_, k) => ({ x: (T * k) / 120 * 1e3, y: fn((T * k) / 120) }));
  return {
    issues,
    readouts: [
      ro('m', 'Mutual inductance M', d.m * 1e3, 'mH', 4),
      ro('emf', 'Peak secondary emf ε₀', d.emf * 1e3, 'mV', 4),
      ro('w', 'Angular frequency ω', d.w, 'rad/s', 4),
      ro('ratio', 'ε₀ / I₀', d.emf / d.i0 * 1e3, 'mV/A', 4),
      ro('mu', 'Flux per primary ampere', d.m * d.i0 * 1e3, 'mWb', 3)
    ],
    graph: {
      title: 'Primary current and secondary emf (normalised)',
      xLabel: 't (ms)',
      yLabel: 'value / peak',
      series: [
        { key: 'i', label: 'primary current I₁', color: '#ffb347', points: pts((t) => Math.sin(d.w * t)) },
        { key: 'e', label: 'secondary emf ε₂', color: '#7fe0ff', points: pts((t) => -Math.cos(d.w * t)), dashed: true }
      ],
      markers: [],
      live: undefined
    },
    description: `Two coils with ${d.n1.toFixed(0)} and ${d.n2.toFixed(0)} turns on a core of area ${(d.a * 1e4).toFixed(1)} square centimetres and length ${(d.l * 1e2).toFixed(1)} centimetres have a mutual inductance of ${(d.m * 1e3).toFixed(3)} millihenry. A primary current of ${d.i0.toFixed(1)} ampere peak at ${d.f.toFixed(0)} hertz induces a peak emf of ${(d.emf * 1e3).toFixed(1)} millivolts in the secondary.`,
    result: `M = μ₀N₁N₂A/l = ${(d.m * 1e3).toFixed(4)} mH; ε₀ = MωI₀ = ${(d.emf * 1e3).toFixed(3)} mV at ω = ${d.w.toFixed(1)} rad/s.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;

function Stage({ params, set, control }: StageApi) {
  const d = mi(params);
  const turnsDraw = (n: number) => Math.max(5, Math.min(12, Math.round(n / 80)));
  const traceY = 312;
  const amp = 26;
  const trace = (fn: (ph: number) => number) =>
    Array.from({ length: 121 }, (_, k) => {
      const ph = (4 * Math.PI * k) / 120;
      return `${k === 0 ? 'M' : 'L'} ${(60 + (680 * k) / 120).toFixed(1)} ${(traceY - amp * fn(ph)).toFixed(1)}`;
    }).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      {/* primary coil, driven by the ac source */}
      <SolenoidSvg x={190} y={150} length={120} radius={16} turns={turnsDraw(d.n1)} live />
      <text x={250} y={116} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">primary N₁ = {d.n1.toFixed(0)}</text>
      <text x={250} y={200} textAnchor="middle" style={{ fontSize: 12 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">I₀ = {d.i0.toFixed(1)} A at {d.f.toFixed(0)} Hz</text>
      {/* secondary coil, open circuit to a meter */}
      <SolenoidSvg x={480} y={150} length={120} radius={16} turns={turnsDraw(d.n2)} live />
      <text x={540} y={116} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fe6ff" fontFamily="ui-monospace, monospace">secondary N₂ = {d.n2.toFixed(0)}</text>
      <MeterFace x={690} y={170} deflection={Math.min(1, d.emf / 1)} symbol="V" scale={0.4} value={`${(d.emf * 1e3).toFixed(1)} mV`} />
      {/* shared flux path */}
      <path d="M 300 176 Q 400 140 470 176" fill="none" stroke="#ffc65c" strokeDasharray="5 5" strokeWidth={1.6} markerEnd="url(#ray-head-warm)" />
      <text x={400} y={236} textAnchor="middle" style={{ fontSize: 12 }} fill="#ffe9c4">flux linked with both coils</text>
      <text x={60} y={216} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">M = μ₀N₁N₂A/l = {(d.m * 1e3).toFixed(3)} mH</text>

      {/* normalised traces */}
      <text x={60} y={276} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Current and emf: emf is 90° out of phase (normalised)</text>
      <line x1={60} y1={traceY} x2={740} y2={traceY} stroke="#2a394b" />
      <path d={trace((ph) => Math.sin(ph))} fill="none" stroke="#ffb347" strokeWidth={2} />
      <path d={trace((ph) => -Math.cos(ph))} fill="none" stroke="#7fe0ff" strokeWidth={2} strokeDasharray="5 4" />
      <text x={740} y={traceY - amp - 6} textAnchor="end" style={{ fontSize: 12 }} fill="#ffb347">I₁</text>
      <text x={740} y={traceY + amp + 14} textAnchor="end" style={{ fontSize: 12 }} fill="#7fe0ff">ε₂</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        M = {(d.m * 1e3).toFixed(3)} mH · ε₀ = {(d.emf * 1e3).toFixed(1)} mV
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        ε₀ = MωI₀ with ω = {d.w.toFixed(1)} rad/s
      </text>

      <Knob spec={control('n1', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={110} y={424} radius={16} label="Primary turns N₁" />
      <Knob spec={control('n2', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={290} y={424} radius={16} label="Secondary turns N₂" />
      <Knob spec={control('a', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={470} y={424} radius={16} label="Core area A" />
      <Knob spec={control('l', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={650} y={424} radius={16} label="Length l" />
    </svg>
  );
}

export default function MutualInductanceExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = mi(params);
        return (
          <>
            <ViewPill label="M" value={(d.m * 1e3).toFixed(2)} unit="mH" />
            <ViewPill label="ε₀" value={(d.emf * 1e3).toFixed(1)} unit="mV" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = mi(p);
        return {
          title: 'Observation table — mutual inductance',
          graph: { x: 'wi', y: 'e', fit: true },
          columns: [col('i', 'I₀', 'A', 2), col('f', 'f', 'Hz', 0), col('e', 'ε₀', 'mV', 2), col('wi', 'ωI₀', 'A/s', 1, true), col('mm', 'M = ε₀/ωI₀', 'mH', 4, true)],
          capture: () => ({ i: d.i0, f: d.f, e: d.emf * 1e3, wi: 0, mm: 0 }),
          derive: (row) => {
            const wi = 2 * Math.PI * Number(row.f) * Number(row.i);
            return { ...row, wi, mm: Number(row.e) / wi };
          },
          comparison: { label: 'Mutual inductance from ε₀/ωI₀ (last reading)', unit: 'mH', experimental: rows.length ? Number(rows[rows.length - 1].mm) : Number.NaN, theoretical: d.m * 1e3, precision: 3 },
          captureHint: 'Record the peak secondary emf at a known I₀ and f, then compute M = ε₀/(ωI₀).'
        };
      }}
    />
  );
}

export { definition, education };
