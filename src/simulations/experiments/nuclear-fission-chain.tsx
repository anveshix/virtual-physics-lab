import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './nuclear-fission-chain.meta';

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
  accent: '#ff7a59',
  controls: [
    { kind: 'slider', key: 'nu', label: 'Neutrons per fission ν', symbol: 'ν', unit: '', min: 2, max: 3, step: 0.05, initial: 2.5, precision: 2, stage: { x: 160, y: 424, length: 0 } },
    { kind: 'slider', key: 'p', label: 'Fraction causing fission', symbol: 'p', unit: '', min: 0.2, max: 0.8, step: 0.02, initial: 0.6, precision: 2, stage: { x: 400, y: 424, length: 0 } },
    { kind: 'slider', key: 'g', label: 'Generation n', symbol: 'n', unit: '', min: 0, max: 40, step: 1, initial: 5, precision: 0, stage: { x: 640, y: 424, length: 0 } }
  ],
  defaults: { nu: 2.5, p: 0.6, g: 5 }
};

const education: EducationPack = {
  theory: [
    'When a slow neutron strikes a uranium-235 nucleus it splits into two medium nuclei and releases, on average, 2 to 3 new neutrons and about 200 MeV of energy. If these neutrons go on to split other nuclei, a chain reaction results. The multiplication factor k is the average number of neutrons from one fission that cause another fission.',
    'The number of neutrons in generation n is N = N₀kⁿ. If k < 1 the reaction is subcritical and dies away; if k = 1 it is critical and steady, which is what a reactor needs; if k > 1 it is supercritical and the power grows exponentially, as in an uncontrolled nuclear bomb. Only a fraction p of the neutrons released goes on to cause fission, because the others escape or are absorbed, so k = νp.',
    'A power reactor is held at k = 1 by two devices. The moderator (heavy water, graphite or ordinary water) slows the fast fission neutrons so that they are far more likely to split uranium-235, raising p. Control rods of cadmium or boron absorb neutrons, lowering p; they are pushed in to reduce the power and pulled out to raise it. The heat released is carried away by a coolant to raise steam.'
  ],
  formulas: [
    { tex: 'k = \\nu\\,p', caption: 'Multiplication factor: neutrons per fission times the fraction that cause another fission.' },
    { tex: 'N_n = N_0\\,k^{\\,n}', caption: 'Neutrons in the nth generation.' },
    { tex: 'F_n = N_0\\sum_{j=0}^{n}k^{\\,j}', caption: 'Total number of fissions up to the nth generation.' },
    { tex: 'E = 200\\ \\mathrm{MeV}\\times F_n', caption: 'Energy released, about 200 MeV per fission.' }
  ],
  variables: [
    { symbol: 'k', name: 'Multiplication factor', unit: '—', note: '< 1 subcritical, 1 critical, > 1 supercritical' },
    { symbol: '\\nu', name: 'Neutrons released per fission', unit: '—', note: 'About 2.5 for U-235' },
    { symbol: 'p', name: 'Fraction of neutrons causing fission', unit: '—' },
    { symbol: 'N_n', name: 'Neutrons in generation n', unit: '—' },
    { symbol: 'E', name: 'Energy released', unit: 'MeV' }
  ],
  procedure: [
    'Set ν = 2.5 and p = 0.40 so that k = 1; observe that the number of neutrons stays constant.',
    'Lower p (as if inserting control rods) and note that the chain dies away.',
    'Raise p (as if adding moderator) until k is above 1 and note the exponential growth.',
    'Increase the generation number and read the neutrons and the total fissions.',
    'Note the energy released after 10, 20 and 30 generations with k slightly above 1.',
    'Explain how the control rods are used to bring a reactor back to k = 1.'
  ],
  precautions: [
    'This is a model; a real reactor has delayed neutrons that make control much slower and safer.',
    'Real reactors need shielding, a coolant and an emergency shutdown system.',
    'Fissile material must never be brought together in a critical mass outside a reactor.'
  ],
  sourcesOfError: [
    'The model uses averages; in a real core k varies from place to place.',
    'Neutrons are lost by leaking from the surface of a small core.',
    'Absorption by the fission products and by the structure is not shown separately.'
  ],
  tips: [
    'A reactor works because delayed neutrons let it be held at k = 1 within a few tenths of a percent.',
    'The graph plots log₁₀ N so that a constant k gives a straight line of slope log₁₀ k.'
  ],
  viva: [
    { q: 'What is a chain reaction?', a: 'A reaction in which the neutrons released by fission cause further fissions, which release more neutrons.' },
    { q: 'What is the multiplication factor?', a: 'The average number of neutrons from one fission that cause another fission; k = 1 is a steady (critical) reaction.' },
    { q: 'What is the function of the moderator?', a: 'It slows the fast neutrons by collisions so that they are more likely to cause fission of uranium-235.' },
    { q: 'What do control rods do?', a: 'They absorb neutrons, reducing k, and so control the rate of the reaction.' },
    { q: 'How much energy is released in one fission of U-235?', a: 'About 200 MeV of energy is released.' }
  ],
  resultTemplate:
    'The reaction died away for k < 1, stayed constant for k = 1 and grew exponentially for k > 1; a reactor is held at k = 1 using a moderator and control rods.'
};

/* ------------------------------------------------------------------- model */

interface Ch {
  nu: number;
  p: number;
  g: number;
  k: number;
  n: number;
  fis: number;
  e: number;
  state: string;
}

function ch(params: ParamValues): Ch {
  const nu = num(params, 'nu', 2.5);
  const p = num(params, 'p', 0.6);
  const g = Math.round(num(params, 'g', 5));
  const k = nu * p;
  const n = Math.pow(k, g);
  let fis = 0;
  for (let j = 0; j <= g; j += 1) fis += Math.pow(k, j);
  const state = k < 0.995 ? 'subcritical' : k > 1.005 ? 'supercritical' : 'critical';
  return { nu, p, g, k, n, fis, e: fis * 200, state };
}

function compute(params: ParamValues): ModelOutput {
  const d = ch(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('nu', 'Neutrons per fission', d.nu, 2, 3),
    validateRange('p', 'Fraction causing fission', d.p, 0.2, 0.8),
    validateRange('g', 'Generation', d.g, 0, 40)
  );
  if (d.k > 1.2 && d.g > 20) {
    issues.push({ field: 'g', severity: 'warning', message: 'A chain this far above k = 1 would run away in a fraction of a second — a real reactor never allows it.' });
  }
  const mk = (kk: number) => Array.from({ length: 41 }, (_, j) => ({ x: j, y: j * Math.log10(kk) }));
  return {
    issues,
    readouts: [
      ro('k', 'Multiplication factor k', d.k, '', 3, { sub: d.state }),
      ro('n', 'Neutrons in generation n', d.n, '', 4),
      ro('f', 'Total fissions so far', d.fis, '', 4),
      ro('e', 'Energy released', d.e, 'MeV', 4),
      ro('l', 'log₁₀ N', Math.log10(Math.max(d.n, 1e-30)), '', 3)
    ],
    graph: {
      title: 'Neutron population against generation',
      xLabel: 'generation n',
      yLabel: 'log₁₀ N',
      series: [
        { key: 'k', label: `k = ${d.k.toFixed(2)}`, color: '#ff7a59', points: mk(d.k) },
        { key: 'crit', label: 'k = 1 (critical)', color: '#8497ad', points: mk(1), dashed: true }
      ],
      markers: [{ x: d.g, y: Math.log10(Math.max(d.n, 1e-30)), label: `n = ${d.g}`, color: '#45d68b' }],
      live: { x: d.g, y: Math.log10(Math.max(d.n, 1e-30)) }
    },
    description: `Each fission releases ${d.nu.toFixed(2)} neutrons and ${(d.p * 100).toFixed(0)} percent of them cause another fission, so the multiplication factor is ${d.k.toFixed(2)} and the reaction is ${d.state}. After ${d.g} generations there are ${d.n.toPrecision(3)} neutrons and ${d.fis.toPrecision(3)} fissions have occurred.`,
    result: `k = νp = ${d.nu.toFixed(2)} × ${d.p.toFixed(2)} = ${d.k.toFixed(3)} (${d.state}). After n = ${d.g}: N = ${d.n.toPrecision(4)}, fissions = ${d.fis.toPrecision(4)}, energy ≈ ${d.e.toExponential(3)} MeV.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;

function Stage({ params, set, control }: StageApi) {
  const d = ch(params);
  const cols = [0, 1, 2, 3, 4, 5];
  const colour = d.state === 'critical' ? '#45d68b' : d.state === 'supercritical' ? '#ff7a59' : '#7fe0ff';
  const gx = (k: number) => 60 + (k / 2.4) * 340;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      {cols.map((g) => {
        const val = Math.pow(d.k, g);
        const n = Math.min(7, Math.round(val));
        const x = 92 + g * 124;
        return (
          <g key={g}>
            {g > 0 && <line x1={x - 104} y1={168} x2={x - 22} y2={168} stroke="#4b5f76" strokeWidth={1.6} markerEnd="url(#ray-head-cool)" />}
            {Array.from({ length: n }, (_, i) => (
              <circle key={i} cx={x} cy={168 + (i - (n - 1) / 2) * 17} r={6.5} fill={g === 0 ? '#9fe6ff' : colour} stroke="#101a28" />
            ))}
            <text x={x} y={106} textAnchor="middle" style={{ fontSize: 12 }} fill="#9fb3c8">gen {g}</text>
            <text x={x} y={242} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{val >= 100 ? val.toFixed(0) : val.toFixed(2)}</text>
          </g>
        );
      })}

      <text x={60} y={278} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Multiplication factor k = νp</text>
      <rect x={60} y={292} width={340} height={14} rx={7} fill="#1b2a3b" stroke="#33465c" />
      <rect x={60} y={292} width={gx(1) - 60} height={14} rx={7} fill="#7fe0ff" fillOpacity={0.35} />
      <rect x={gx(1)} y={292} width={gx(2.4) - gx(1)} height={14} fill="#ff7a59" fillOpacity={0.3} />
      <line x1={gx(1)} y1={286} x2={gx(1)} y2={312} stroke="#45d68b" strokeWidth={2} />
      <circle cx={gx(d.k)} cy={299} r={8} fill={colour} stroke="#fff" strokeWidth={1.5} />
      <text x={gx(1)} y={326} textAnchor="middle" style={{ fontSize: 12 }} fill="#45d68b">k = 1</text>
      <text x={60} y={326} style={{ fontSize: 12 }} fill="#9fe6ff">subcritical</text>
      <text x={400} y={326} textAnchor="end" style={{ fontSize: 12 }} fill="#ffb09a">supercritical</text>

      <text x={450} y={296} style={{ fontSize: 13 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{d.nu.toFixed(2)} × {d.p.toFixed(2)} = {d.k.toFixed(3)}</text>
      <text x={450} y={320} style={{ fontSize: 13 }} fontWeight={700} fill={colour} fontFamily="ui-monospace, monospace">{d.state}</text>
      <text x={450} y={344} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">fissions up to n = {d.g}: {d.fis.toPrecision(3)}</text>
      <text x={450} y={364} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">energy ≈ {d.e.toExponential(2)} MeV</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        k = {d.k.toFixed(2)} · {d.state}
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        N after {d.g} generations = {d.n < 1e5 ? d.n.toFixed(2) : d.n.toExponential(2)}
      </text>

      <Knob spec={control('nu', 'slider')} params={params} onChange={(kk, v) => set(kk, v)} x={160} y={424} radius={16} label="Neutrons per fission ν" />
      <Knob spec={control('p', 'slider')} params={params} onChange={(kk, v) => set(kk, v)} x={400} y={424} radius={16} label="Fraction causing fission" />
      <Knob spec={control('g', 'slider')} params={params} onChange={(kk, v) => set(kk, v)} x={640} y={424} radius={16} label="Generation n" />
    </svg>
  );
}

export default function NuclearFissionChainExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = ch(params);
        return (
          <>
            <ViewPill label="k" value={d.k.toFixed(2)} unit="" />
            <ViewPill label="state" value={d.state} unit="" />
          </>
        );
      }}
      notebook={({ params: p }) => {
        const d = ch(p);
        return {
          title: 'Observation table — fission chain reaction',
          graph: { x: 'g', y: 'logn', fit: true },
          columns: [col('k', 'k', '', 3), col('g', 'n', '', 0), col('logn', 'log₁₀ N', '', 3, true)],
          capture: () => ({ k: d.k, g: d.g, logn: 0 }),
          derive: (row) => ({ ...row, logn: Math.pow(Number(row.k), Number(row.g)) > 0 ? Math.log10(Math.pow(Number(row.k), Number(row.g))) : 0 }),
          comparison: { label: 'Multiplication factor k', unit: '', experimental: d.k, theoretical: 1, precision: 3 },
          captureHint: 'Record N for several generations at one k; log₁₀ N against n is a straight line of slope log₁₀ k.'
        };
      }}
    />
  );
}

export { definition, education };
