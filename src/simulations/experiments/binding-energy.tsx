import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './binding-energy.meta';

export { meta };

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
  accent: '#ffb347',
  controls: [
    { kind: 'slider', key: 'a', label: 'Mass number A', symbol: 'A', unit: '', min: 24, max: 240, step: 1, initial: 56, precision: 0, stage: { x: 400, y: 424, length: 0 } }
  ],
  defaults: { a: 56 }
};

const education: EducationPack = {
  theory: [
    'The mass of a nucleus is always less than the sum of the masses of its separate protons and neutrons. This mass defect Δm = Zm_p + (A − Z)m_n − m_nucleus appears as the binding energy B = Δm c², the energy needed to pull the nucleus completely apart. With 1 u = 931.5 MeV/c², a mass defect of 1 u corresponds to 931.5 MeV.',
    'The binding energy per nucleon B/A measures how tightly each nucleon is held. The curve of B/A against the mass number A rises steeply for the lightest nuclei, reaches a broad maximum of about 8.8 MeV near A = 56 (iron and nickel), and then falls slowly to about 7.6 MeV for uranium. The nuclei near the top are the most stable.',
    'This shape is the source of nuclear energy. If two light nuclei fuse into a heavier one, or one heavy nucleus splits into two medium ones, the products sit higher on the curve, are more tightly bound, and the difference is released as energy — about 200 MeV per fission of uranium-235, and several MeV per fusion. The curve here is the semi-empirical mass formula; real nuclei lie close to it.'
  ],
  formulas: [
    { tex: '\\Delta m = Zm_p + (A-Z)m_n - m_N, \\qquad B = \\Delta m\\,c^{2}', caption: 'Mass defect and binding energy.' },
    { tex: '1\\,\\mathrm{u} = 931.5\\ \\mathrm{MeV}/c^{2}', caption: 'Energy equivalent of the atomic mass unit.' },
    { tex: 'Q_{fusion} = B(2A) - 2B(A), \\qquad Q_{fission} = 2B(A/2) - B(A)', caption: 'Energy released when two nuclei fuse, or one splits into two equal halves.' },
    { tex: 'B = a_VA - a_SA^{2/3} - a_C\\frac{Z^2}{A^{1/3}} - a_A\\frac{(A-2Z)^2}{A}', caption: 'Semi-empirical mass formula: volume, surface, Coulomb and asymmetry terms.' }
  ],
  variables: [
    { symbol: 'A, Z', name: 'Mass number and atomic number', unit: '—' },
    { symbol: 'B', name: 'Binding energy', unit: 'MeV' },
    { symbol: 'B/A', name: 'Binding energy per nucleon', unit: 'MeV', note: 'About 8 MeV for most nuclei' },
    { symbol: '\\Delta m', name: 'Mass defect', unit: 'u' },
    { symbol: 'Q', name: 'Energy released in a reaction', unit: 'MeV' }
  ],
  procedure: [
    'Choose a nucleus by setting its mass number A; note its Z and binding energy B.',
    'Record B/A for light, medium and heavy nuclei (for example A = 24, 56, 120, 238).',
    'Plot B/A against A and find the mass number of the maximum.',
    'For a light nucleus read the energy released when two such nuclei fuse.',
    'For a heavy nucleus read the energy released when it splits into two equal halves.',
    'State which regions of the curve allow fusion and which allow fission.'
  ],
  precautions: [
    'Do not use the formula for nuclei lighter than about A = 12; the real curve has peaks at ⁴He, ¹²C and ¹⁶O.',
    'Use the same energy unit (MeV) throughout.',
    'Remember that this is a model, accurate to about 1 % for medium and heavy nuclei.'
  ],
  sourcesOfError: [
    'The smooth formula ignores shell effects and the pairing of nucleons.',
    'Masses are read from a model, not measured with a mass spectrometer.',
    'Splitting into two equal halves is only one of many possible fission modes.'
  ],
  tips: [
    'The flat top of the curve means that for medium nuclei adding or removing a few nucleons changes B/A very little.',
    'Fusion wins for A below about 56 and fission for A above it, because each moves nuclei towards the peak.'
  ],
  viva: [
    { q: 'What is binding energy?', a: 'The energy needed to separate a nucleus into its free protons and neutrons; it equals the mass defect times c².' },
    { q: 'At about what mass number is B/A greatest?', a: 'Near A = 56 (iron), where B/A is about 8.8 MeV per nucleon.' },
    { q: 'Why does fission of a heavy nucleus release energy?', a: 'The fragments have a higher binding energy per nucleon than the parent, so the extra binding energy is released.' },
    { q: 'Why does fusion of light nuclei release energy?', a: 'The product is more tightly bound per nucleon, because B/A rises with A for light nuclei.' },
    { q: 'How much energy corresponds to a mass of 1 u?', a: 'It is equivalent to 931.5 MeV.' }
  ],
  resultTemplate:
    'The binding energy per nucleon rose to a maximum of about 8.8 MeV near A = 56 and fell for heavier nuclei, so energy is released by fusing light nuclei and by splitting heavy ones.'
};

/* ------------------------------------------------------------------- model */

const AV = 15.75;
const AS = 17.8;
const AC = 0.711;
const AA = 23.7;

/** Smooth semi-empirical binding energy (MeV) of the most stable isobar of mass number A. */
function bind(a: number): number {
  const z = a / (1.98 + 0.0155 * Math.pow(a, 2 / 3));
  return AV * a - AS * Math.pow(a, 2 / 3) - (AC * z * z) / Math.cbrt(a) - (AA * (a - 2 * z) ** 2) / a;
}
const zOf = (a: number) => a / (1.98 + 0.0155 * Math.pow(a, 2 / 3));

interface Be {
  a: number;
  z: number;
  b: number;
  bea: number;
  qFus: number;
  qFis: number;
}

function be(params: ParamValues): Be {
  const a = num(params, 'a', 56);
  const b = bind(a);
  return { a, z: zOf(a), b, bea: b / a, qFus: bind(2 * a) - 2 * b, qFis: 2 * bind(a / 2) - b };
}

const REAL: { a: number; v: number; n: string }[] = [
  { a: 2, v: 1.112, n: '²H' },
  { a: 4, v: 7.074, n: '⁴He' },
  { a: 12, v: 7.68, n: '¹²C' },
  { a: 16, v: 7.976, n: '¹⁶O' },
  { a: 56, v: 8.79, n: '⁵⁶Fe' },
  { a: 120, v: 8.51, n: '¹²⁰Sn' },
  { a: 208, v: 7.867, n: '²⁰⁸Pb' },
  { a: 235, v: 7.591, n: '²³⁵U' }
];

function compute(params: ParamValues): ModelOutput {
  const d = be(params);
  const issues: ValidationIssue[] = mergeIssues(validateRange('a', 'Mass number', d.a, 24, 240));
  const fus: { x: number; y: number }[] = [];
  const fis: { x: number; y: number }[] = [];
  for (let a = 24; a <= 240; a += 2) {
    fus.push({ x: a, y: bind(2 * a) - 2 * bind(a) });
    fis.push({ x: a, y: 2 * bind(a / 2) - bind(a) });
  }
  return {
    issues,
    readouts: [
      ro('z', 'Atomic number Z (stable)', d.z, '', 3),
      ro('b', 'Binding energy B', d.b, 'MeV', 4),
      ro('bea', 'Binding energy per nucleon', d.bea, 'MeV', 3),
      ro('dm', 'Mass defect Δm', d.b / 931.5, 'u', 4),
      ro('fus', 'Energy if two such nuclei fuse', d.qFus, 'MeV', 3, { sub: d.qFus > 0 ? 'released' : 'absorbed' }),
      ro('fis', 'Energy if it splits in two', d.qFis, 'MeV', 3, { sub: d.qFis > 0 ? 'released' : 'absorbed' })
    ],
    graph: {
      title: 'Energy released against mass number',
      xLabel: 'A of the nucleus used',
      yLabel: 'Q (MeV)',
      series: [
        { key: 'fus', label: 'fusion 2A', color: '#7fe0ff', points: fus },
        { key: 'fis', label: 'fission A/2 + A/2', color: '#ff9ba8', points: fis }
      ],
      markers: [{ x: d.a, y: d.qFus, label: 'fuse', color: '#7fe0ff' }, { x: d.a, y: d.qFis, label: 'split', color: '#ff9ba8' }],
      live: { x: d.a, y: d.qFis }
    },
    description: `A nucleus of mass number ${d.a.toFixed(0)} has about ${d.z.toFixed(1)} protons and a binding energy of ${d.b.toFixed(0)} mega electron volts, ${d.bea.toFixed(2)} per nucleon. Fusing two of them would ${d.qFus > 0 ? 'release' : 'absorb'} ${Math.abs(d.qFus).toFixed(1)} mega electron volts; splitting one into two equal halves would ${d.qFis > 0 ? 'release' : 'absorb'} ${Math.abs(d.qFis).toFixed(1)}.`,
    result: `A = ${d.a.toFixed(0)}: B = ${d.b.toFixed(1)} MeV, B/A = ${d.bea.toFixed(3)} MeV, Δm = ${(d.b / 931.5).toFixed(4)} u. Fusion of two such nuclei: Q = ${d.qFus.toFixed(1)} MeV; fission into two halves: Q = ${d.qFis.toFixed(1)} MeV.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const X0 = 100;
const X1 = 740;
const YB = 326;
const YT = 112;
const px = (a: number) => X0 + (a / 250) * (X1 - X0);
const py = (v: number) => YB - (v / 12) * (YB - YT);

function Stage({ params, set, control }: StageApi) {
  const d = be(params);
  let path = '';
  for (let a = 12; a <= 250; a += 2) path += `${a === 12 ? 'M' : 'L'} ${px(a).toFixed(1)} ${py(bind(a) / a).toFixed(1)} `;
  const peak = 56;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={280} rx={12} />
      {/* axes */}
      <g stroke="#4b5f76" strokeWidth={1.2}>
        <line x1={X0} y1={YB} x2={X1} y2={YB} />
        <line x1={X0} y1={YT - 6} x2={X0} y2={YB} />
      </g>
      {[0, 2, 4, 6, 8, 10].map((v) => (
        <g key={v}>
          <line x1={X0 - 4} y1={py(v)} x2={X1} y2={py(v)} stroke="#2a394b" strokeDasharray="2 5" />
          <text x={X0 - 10} y={py(v) + 4} textAnchor="end" style={{ fontSize: 12 }} fill="#9fb3c8">{v}</text>
        </g>
      ))}
      {[0, 50, 100, 150, 200, 250].map((a) => (
        <text key={a} x={px(a)} y={YB + 17} textAnchor="middle" style={{ fontSize: 12 }} fill="#9fb3c8">{a}</text>
      ))}
      <text x={X1} y={YB + 33} textAnchor="end" style={{ fontSize: 12.5 }} fill="#c9d7e6">mass number A</text>
      <text x={X0 + 10} y={YT - 8} style={{ fontSize: 12.5 }} fill="#c9d7e6">B/A (MeV per nucleon)</text>
      {/* regions */}
      <rect x={px(12)} y={YT + 4} width={px(56) - px(12)} height={22} rx={4} fill="#7fe0ff" fillOpacity={0.16} />
      <text x={(px(12) + px(56)) / 2} y={YT + 20} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fe6ff">fusion region</text>
      <rect x={px(56)} y={YT + 4} width={px(250) - px(56)} height={22} rx={4} fill="#ff9ba8" fillOpacity={0.14} />
      <text x={(px(56) + px(250)) / 2} y={YT + 20} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffb4bd">fission region</text>
      <path d={path} fill="none" stroke="#ffb347" strokeWidth={2.6} />
      {REAL.map((r) => (
        <circle key={r.a} cx={px(r.a)} cy={py(r.v)} r={3.6} fill="#eaf1f8" stroke="#101a28" />
      ))}
      <text x={px(4) - 4} y={py(7.074) - 14} textAnchor="middle" style={{ fontSize: 12 }} fill="#c9d7e6">⁴He</text>
      <text x={px(peak)} y={py(8.79) - 20} textAnchor="middle" style={{ fontSize: 12 }} fill="#c9d7e6">⁵⁶Fe</text>
      <text x={px(235)} y={py(7.591) - 14} textAnchor="middle" style={{ fontSize: 12 }} fill="#c9d7e6">²³⁵U</text>
      <path d={`M ${px(2)} ${py(1.112)} L ${px(4)} ${py(7.074)} L ${px(12)} ${py(7.68)}`} fill="none" stroke="#ffb347" strokeWidth={1.6} strokeDasharray="4 4" />
      {/* the chosen nucleus */}
      <line x1={px(d.a)} y1={py(d.bea)} x2={px(d.a)} y2={YB} stroke="#45d68b" strokeDasharray="4 3" />
      <circle cx={px(d.a)} cy={py(d.bea)} r={7} fill="#45d68b" stroke="#fff" strokeWidth={1.5} />

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        A = {d.a.toFixed(0)} · B = {d.b.toFixed(0)} MeV · B/A = {d.bea.toFixed(2)} MeV
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        fuse two: {d.qFus >= 0 ? '+' : ''}{d.qFus.toFixed(0)} MeV · split in two: {d.qFis >= 0 ? '+' : ''}{d.qFis.toFixed(0)} MeV
      </text>
      <text x={X1} y={YB - 14} textAnchor="end" style={{ fontSize: 12 }} fill="#9fb3c8">white dots: measured values</text>

      <Knob spec={control('a', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={400} y={424} radius={16} label="Mass number A" />
    </svg>
  );
}

export default function BindingEnergyExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = be(params);
        return (
          <>
            <ViewPill label="A" value={d.a.toFixed(0)} unit="" />
            <ViewPill label="B/A" value={d.bea.toFixed(2)} unit="MeV" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = be(p);
        const best = rows.reduce((m, r) => Math.max(m, Number(r.bea)), 0);
        return {
          title: 'Observation table — binding energy',
          graph: { x: 'a', y: 'bea', fit: false },
          columns: [col('a', 'A', '', 0), col('z', 'Z', '', 1), col('b', 'B', 'MeV', 1), col('bea', 'B/A', 'MeV', 3)],
          capture: () => ({ a: d.a, z: d.z, b: d.b, bea: d.bea }),
          comparison: { label: 'Highest B/A recorded', unit: 'MeV', experimental: best > 0 ? best : Number.NaN, theoretical: bind(56) / 56, precision: 2 },
          captureHint: 'Record several nuclei across the range, including A near 56, to find the maximum of the curve.'
        };
      }}
    />
  );
}

export { definition, education };
