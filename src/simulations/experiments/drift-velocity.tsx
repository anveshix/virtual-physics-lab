import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './drift-velocity.meta';

export { meta };

const E_CHARGE = 1.602e-19;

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
  accent: '#ffd257',
  controls: [
    { kind: 'slider', key: 'i', label: 'Current I', symbol: 'I', unit: 'A', min: 0.5, max: 10, step: 0.1, initial: 2, precision: 1, stage: { x: 160, y: 424, length: 0 } },
    { kind: 'slider', key: 'd', label: 'Wire diameter d', symbol: 'd', unit: 'mm', min: 0.5, max: 3, step: 0.1, initial: 1, precision: 1, stage: { x: 400, y: 424, length: 0 } },
    { kind: 'slider', key: 'n', label: 'Electron density n', symbol: 'n', unit: '×10²⁸ m⁻³', min: 1, max: 10, step: 0.1, initial: 8.5, precision: 1, stage: { x: 640, y: 424, length: 0 } }
  ],
  defaults: { i: 2, d: 1, n: 8.5 }
};

const education: EducationPack = {
  theory: [
    'A metal contains a very large number of free electrons that move randomly at high speed (about 10⁵ m/s at room temperature). With no applied field their random motions cancel and there is no net current. When a potential difference is applied, each electron also drifts slowly in the direction opposite to the field, at a drift velocity v_d of only a fraction of a millimetre per second.',
    'Consider a wire of cross-section A carrying a current I. In time t the electrons that pass a cross-section are those in a length v_d t, so the charge passed is n A v_d t e. Hence I = n e A v_d, and v_d = I/(n e A). The electron density n is fixed by the metal, so for a given current the drift velocity falls as the wire gets thicker.',
    'The drift velocity is very small compared with the random thermal speed, yet the current appears almost instantly along the whole wire. This is because the electric field, which travels at nearly the speed of light, sets all electrons moving together; the individual electrons themselves drift very slowly.'
  ],
  formulas: [
    { tex: 'I = n e A v_d', caption: 'Current in terms of the number density n, charge e, cross-section A and drift velocity v_d.' },
    { tex: 'v_d = \\frac{I}{n e A}, \\qquad A = \\frac{\\pi d^{2}}{4}', caption: 'Drift velocity for a wire of diameter d.' },
    { tex: 'J = \\frac{I}{A} = n e v_d', caption: 'Current density.' },
    { tex: 't = \\frac{L}{v_d}', caption: 'Time for an electron to drift a length L.' }
  ],
  variables: [
    { symbol: 'n', name: 'Number density of free electrons', unit: 'm⁻³', note: 'About 8.5 × 10²⁸ for copper' },
    { symbol: 'v_d', name: 'Drift velocity', unit: 'm/s' },
    { symbol: 'A', name: 'Cross-sectional area', unit: 'm²' },
    { symbol: 'e', name: 'Electron charge', unit: 'C', note: '1.6 × 10⁻¹⁹' },
    { symbol: 'J', name: 'Current density', unit: 'A/m²' }
  ],
  procedure: [
    'Measure the diameter of the copper wire with a micrometer screw gauge and compute the area A.',
    'Pass a known current I through the wire, measured with an ammeter.',
    'Calculate v_d = I/(neA) using n = 8.5 × 10²⁸ m⁻³ for copper.',
    'Repeat for several currents and plot I against v_d; check that the graph is a straight line through the origin.',
    'Repeat with a wire of different diameter and confirm that v_d changes as 1/d² for the same current.',
    'Compare v_d with the thermal speed of electrons (about 10⁵ m/s).'
  ],
  precautions: [
    'Keep the current small enough that the wire does not heat noticeably; heating changes the resistance.',
    'Measure the diameter at several places along the wire and average.',
    'Switch the supply off between readings.'
  ],
  sourcesOfError: [
    'Uncertainty in the diameter, which enters squared.',
    'Heating of the wire, which raises its resistance and changes the current for a given voltage.',
    'The value of n is an estimate from the metal’s valency and density.'
  ],
  tips: [
    'Multiplying the current by 2 doubles v_d; doubling the diameter divides it by 4.',
    'Even at 10 A, v_d in copper is below 1 mm/s; the signal still travels at close to the speed of light.'
  ],
  viva: [
    { q: 'What is drift velocity?', a: 'The average velocity of the free electrons in a conductor in the direction opposite to the applied electric field.' },
    { q: 'Why is there no current in the absence of a field?', a: 'The random thermal motions of electrons cancel, so the net displacement and hence the net current is zero.' },
    { q: 'How does drift velocity depend on the area?', a: 'It is inversely proportional to the area, v_d = I/(neA), for a fixed current.' },
    { q: 'Why is the drift velocity so small?', a: 'The electron density is very large, so a given current needs only a slow average motion of the electrons.' },
    { q: 'Why does a bulb light almost instantly when the switch is closed?', a: 'The electric field is set up almost instantly along the wire and every electron starts to move at once.' }
  ],
  resultTemplate:
    'The drift velocity was proportional to the current and inversely proportional to the cross-sectional area, as predicted by I = neAv_d.'
};

/* ------------------------------------------------------------------- model */

interface Dv {
  i: number;
  d: number;
  n: number;
  a: number;
  vd: number;
  j: number;
  t1m: number;
}

function dv(params: ParamValues, dOverride?: number): Dv {
  const i = num(params, 'i', 2);
  const d = (dOverride ?? num(params, 'd', 1)) * 1e-3;
  const n = num(params, 'n', 8.5) * 1e28;
  const a = (Math.PI * d * d) / 4;
  const vd = i / (n * E_CHARGE * a);
  return { i, d, n, a, vd, j: i / a, t1m: 1 / vd };
}

function compute(params: ParamValues): ModelOutput {
  const d = dv(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('i', 'Current', d.i, 0.5, 10),
    validateRange('d', 'Diameter', d.d * 1e3, 0.5, 3),
    validateRange('n', 'Electron density', num(params, 'n', 8.5), 1, 10)
  );
  const curve = (dmm: number) =>
    Array.from({ length: 41 }, (_, k) => {
      const i = 0.5 + (9.5 * k) / 40;
      return { x: i, y: dv({ ...params, i, d: dmm }, dmm * 1e-3).vd * 1e6 };
    });
  return {
    issues,
    readouts: [
      ro('vd', 'Drift velocity v_d', d.vd * 1e6, 'μm/s', 3),
      ro('j', 'Current density J', d.j / 1e6, 'A/mm²', 3),
      ro('a', 'Cross-section A', d.a * 1e6, 'mm²', 3),
      ro('t', 'Time to drift 1 m', d.t1m / 3600, 'h', 3),
      ro('ratio', 'v_d / thermal speed (≈10⁵ m/s)', d.vd / 1e5, '', 3)
    ],
    graph: {
      title: 'Drift velocity against current',
      xLabel: 'I (A)',
      yLabel: 'v_d (μm/s)',
      series: [
        { key: 'd1', label: `d = ${num(params, 'd', 1).toFixed(1)} mm`, color: '#ffd257', points: curve(num(params, 'd', 1)) },
        { key: 'd2', label: `d = ${(2 * num(params, 'd', 1)).toFixed(1)} mm`, color: '#8497ad', points: curve(2 * num(params, 'd', 1)), dashed: true }
      ],
      markers: [{ x: d.i, y: d.vd * 1e6, label: `${(d.vd * 1e6).toFixed(1)} μm/s`, color: '#45d68b' }],
      live: { x: d.i, y: d.vd * 1e6 }
    },
    description: `A current of ${d.i.toFixed(1)} ampere in a wire of diameter ${(d.d * 1e3).toFixed(1)} millimetres gives electrons a drift velocity of ${(d.vd * 1e6).toFixed(1)} micrometres per second, far below their thermal speed of about 10⁵ metres per second.`,
    result: `v_d = I/(neA) = ${d.vd.toExponential(3)} m/s for I = ${d.i.toFixed(2)} A, d = ${(d.d * 1e3).toFixed(2)} mm, n = ${(d.n / 1e28).toFixed(2)} × 10²⁸ m⁻³.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;

function Stage({ params, set, control }: StageApi) {
  const d = dv(params);
  const dots = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 22; c += 1) {
      dots.push(<circle key={`${r}-${c}`} cx={120 + c * 26} cy={160 + r * 14 - 14} r={3.4} fill="#9fe6ff" fillOpacity={0.75} />);
    }
  }
  const dia = 14 + d.d * 1e3 * 6;
  const diaClamped = Math.min(34, dia);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      {/* copper wire */}
      <rect x={110} y={160 - diaClamped / 2} width={580} height={diaClamped} rx={diaClamped / 2} fill="#b87333" fillOpacity={0.55} stroke="#d99a5e" />
      {dots}
      <text x={400} y={112} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c9d7e6">free electrons: random thermal motion, no net drift without a field</text>
      <text x={130} y={200} style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">d = {(d.d * 1e3).toFixed(2)} mm · A = {(d.a * 1e6).toFixed(3)} mm²</text>

      <text x={60} y={276} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Drift velocity compared with thermal speed</text>
      <text x={60} y={300} style={{ fontSize: 12.5 }} fill="#c9d7e6">v_d</text>
      <rect x={120} y={288} width={Math.max(2, Math.min(560, d.vd * 1e3 * 560 / 0.5))} height={14} rx={3} fill="#ffd257" />
      <text x={120} y={318} style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{(d.vd * 1e6).toFixed(1)} μm/s — drawn on a scale of 0.5 mm/s full width</text>
      <text x={60} y={346} style={{ fontSize: 12.5 }} fill="#c9d7e6">Thermal speed ≈ 10⁵ m/s (about 10¹⁰ times larger; not to scale)</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        v_d = {(d.vd * 1e6).toFixed(1)} μm/s · I = {d.i.toFixed(1)} A
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        I = n e A v_d · J = {(d.j / 1e6).toFixed(2)} A/mm²
      </text>

      <Knob spec={control('i', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={160} y={424} radius={16} label="Current I" />
      <Knob spec={control('d', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={400} y={424} radius={16} label="Wire diameter d" />
      <Knob spec={control('n', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={640} y={424} radius={16} label="Electron density n" />
    </svg>
  );
}

export default function DriftVelocityExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = dv(params);
        return (
          <>
            <ViewPill label="v_d" value={(d.vd * 1e6).toFixed(1)} unit="μm/s" />
            <ViewPill label="I" value={d.i.toFixed(1)} unit="A" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = dv(p);
        return {
          title: 'Observation table — drift velocity',
          graph: { x: 'i', y: 'vd', fit: true },
          columns: [col('i', 'I', 'A', 2), col('dmm', 'd', 'mm', 2), col('vd', 'v_d', 'μm/s', 2, true)],
          capture: () => ({ i: d.i, dmm: d.d * 1e3, vd: 0 }),
          derive: (row) => ({ ...row, vd: dv({ i: Number(row.i), d: Number(row.dmm) }, Number(row.dmm) * 1e-3).vd * 1e6 }),
          comparison: { label: 'Drift velocity (last reading)', unit: 'μm/s', experimental: rows.length ? Number(rows[rows.length - 1].vd) : Number.NaN, theoretical: d.vd * 1e6, precision: 1 },
          captureHint: 'Record v_d for several currents at the same diameter; the graph should be a straight line.'
        };
      }}
    />
  );
}

export { definition, education };
