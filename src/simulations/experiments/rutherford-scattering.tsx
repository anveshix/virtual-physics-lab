import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './rutherford-scattering.meta';

export { meta };

/** k·e² = 1.44 MeV·fm; alpha (Z = 2) on gold (Z = 79). */
const KE2 = 1.44;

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
  accent: '#ff9ba8',
  controls: [
    { kind: 'slider', key: 'e', label: 'Alpha energy E', symbol: 'E', unit: 'MeV', min: 2, max: 10, step: 0.1, initial: 5, precision: 1, stage: { x: 160, y: 424, length: 0 } },
    { kind: 'slider', key: 'b', label: 'Impact parameter b', symbol: 'b', unit: 'fm', min: 1, max: 100, step: 1, initial: 20, precision: 0, scale: 'log', stage: { x: 400, y: 424, length: 0 } },
    { kind: 'slider', key: 'th', label: 'Gold nucleus Z', symbol: 'Z', unit: '', min: 13, max: 92, step: 1, initial: 79, precision: 0, hint: 'Atomic number of the target nucleus (gold is 79)', stage: { x: 640, y: 424, length: 0 } }
  ],
  defaults: { e: 5, b: 20, th: 79 }
};

const education: EducationPack = {
  theory: [
    'Rutherford assumed that the positive charge of an atom is concentrated in a tiny nucleus, and that an alpha particle is deflected by the repulsive Coulomb force of that nucleus. An alpha particle that passes at a large distance is deflected very little; one that passes close to the nucleus is deflected through a large angle, and one aimed straight at it is turned back.',
    'The distance of closest approach to the nucleus is found from energy conservation. For a head-on collision all the kinetic energy E is converted to electrostatic energy, so r₀ = 2kZe²/E (with the alpha particle charge 2e): r₀ ≈ 227.5/E fm when E is in MeV. For a glancing collision with impact parameter b, the closest distance is larger.',
    'The scattering angle is related to the impact parameter by b = (kZ₁Z₂e²/2E) cot(θ/2). Rutherford’s scattering formula gives the number of particles scattered into an angle θ proportional to 1/sin⁴(θ/2). Measurements with gold foil agreed with this law at large angles, which showed that the nucleus is about 10⁻¹⁴ m across.'
  ],
  formulas: [
    { tex: 'r_0 = \\frac{k\\,Z_1Z_2e^{2}}{E}', caption: 'Distance of closest approach for a head-on collision (E = kinetic energy).' },
    { tex: 'b = \\frac{kZ_1Z_2e^{2}}{2E}\\cot\\frac{\\theta}{2}', caption: 'Impact parameter for a scattering angle θ.' },
    { tex: 'k e^{2} = 1.44\\ \\mathrm{MeV\\,fm}, \\qquad Z_1 = 2,\\ Z_2 = 79', caption: 'Constants for alpha particles on gold.' },
    { tex: 'N(\\theta) \\propto \\frac{1}{\\sin^{4}(\\theta/2)}', caption: 'Rutherford scattering law for the number scattered into angle θ.' }
  ],
  variables: [
    { symbol: 'E', name: 'Kinetic energy of the alpha particle', unit: 'MeV' },
    { symbol: 'b', name: 'Impact parameter', unit: 'fm' },
    { symbol: 'θ', name: 'Scattering angle', unit: '°' },
    { symbol: 'r₀', name: 'Distance of closest approach (head-on)', unit: 'fm' },
    { symbol: 'Z', name: 'Atomic number of the target nucleus', unit: '—' }
  ],
  procedure: [
    'Set the alpha energy E and the target atomic number Z = 79 for gold.',
    'Set b to a small value and read the scattering angle θ and the closest distance.',
    'Increase b in steps and record θ at each value; plot b against cot(θ/2).',
    'Confirm the graph is a straight line through the origin.',
    'Calculate r₀ for the head-on collision and compare the order of magnitude with the nuclear radius (a few fm).',
    'Repeat at a higher alpha energy and see how the angle for a given b changes.'
  ],
  precautions: [
    'Carry out the experiment in a vacuum so that the alpha particles are not scattered by air.',
    'Use a very thin gold foil so that each alpha particle is scattered at most once.',
    'Handle the alpha source only with tongs and shielding.'
  ],
  sourcesOfError: [
    'Multiple scattering in a foil that is too thick.',
    'Uncertainty in the angle measured by the detector.',
    'Finite size of the detector, which measures a range of angles.'
  ],
  tips: [
    'The angle depends on b and E only through the product bE: halving E has the same effect as doubling b.',
    'At θ = 180° the alpha particle is turned back; this needs b = 0 and only occurs for a head-on collision.'
  ],
  viva: [
    { q: 'What is the impact parameter?', a: 'The perpendicular distance between the centre of the nucleus and the initial line of motion of the alpha particle.' },
    { q: 'What is the distance of closest approach?', a: 'The smallest distance between the alpha particle and the nucleus during the collision; for a head-on collision r₀ = 2kZe²/E.' },
    { q: 'Why did Rutherford use alpha particles?', a: 'They are heavy and fast, so their paths are only slightly changed by the electrons and they probe the nucleus.' },
    { q: 'What does the 1/sin⁴(θ/2) law show?', a: 'That the nucleus is very small and that the force between it and the alpha particle is Coulomb repulsion.' },
    { q: 'What does the experiment tell us about the atom?', a: 'The positive charge and most of the mass are concentrated in a tiny nucleus at the centre.' }
  ],
  resultTemplate:
    'The scattering angle decreased as the impact parameter increased, with b cot(θ/2) constant for a given alpha energy, and the closest approach was of the order of a few tens of fm.'
};

/* ------------------------------------------------------------------- model */

interface Rf {
  e: number;
  b: number;
  z: number;
  theta: number;
  r0: number;
  rmin: number;
  ecc: number;
  rel: number;
}

function rf(params: ParamValues, bOverride?: number): Rf {
  const e = num(params, 'e', 5);
  const b = bOverride ?? num(params, 'b', 20);
  const z = num(params, 'th', 79);
  // tan(θ/2) = kZ₁Z₂e² / (2Eb), with Z₁Z₂ = 2Z
  const theta = 2 * Math.atan((KE2 * z) / (b * e)) * (180 / Math.PI);
  const r0 = (KE2 * 2 * z) / e;
  const halfTh = (theta * Math.PI) / 360;
  const ecc = 1 / Math.sin(halfTh);
  const rmin = b * Math.sqrt((ecc - 1) / (ecc + 1));
  return { e, b, z, theta, r0, rmin, ecc, rel: 1 / Math.sin(halfTh) ** 4 };
}

function compute(params: ParamValues): ModelOutput {
  const d = rf(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('e', 'Alpha energy', d.e, 2, 10),
    validateRange('b', 'Impact parameter', d.b, 1, 100),
    validateRange('th', 'Atomic number', d.z, 13, 92)
  );
  const curve = (e: number) =>
    Array.from({ length: 81 }, (_, k) => {
      const b = Math.pow(10, (2 * k) / 80);
      return { x: b, y: rf({ ...params, e }, b).theta };
    });
  return {
    issues,
    readouts: [
      ro('theta', 'Scattering angle θ', d.theta, '°', 3),
      ro('rmin', 'Closest distance (this b)', d.rmin, 'fm', 3),
      ro('r0', 'Head-on closest approach r₀', d.r0, 'fm', 3),
      ro('rel', 'Relative count ∝ 1/sin⁴(θ/2)', d.rel, '', 3)
    ],
    graph: {
      title: 'Scattering angle against impact parameter',
      xLabel: 'b (fm, log scale)',
      yLabel: 'θ (°)',
      series: [
        { key: 'e1', label: `E = ${d.e.toFixed(1)} MeV`, color: '#ff9ba8', points: curve(d.e) },
        { key: 'e2', label: `E = ${(2 * d.e).toFixed(1)} MeV`, color: '#8497ad', points: curve(2 * d.e), dashed: true }
      ],
      markers: [{ x: d.b, y: d.theta, label: `${d.theta.toFixed(1)}°`, color: '#45d68b' }],
      live: { x: d.b, y: d.theta }
    },
    description: `An alpha particle of ${d.e.toFixed(1)} MeV with impact parameter ${d.b.toFixed(0)} femtometres on a nucleus of atomic number ${d.z.toFixed(0)} is scattered through ${d.theta.toFixed(1)} degrees and comes within ${d.rmin.toFixed(1)} femtometres of the nucleus. A head-on collision would approach to ${d.r0.toFixed(1)} femtometres.`,
    result: `θ = ${d.theta.toFixed(2)}°; b cot(θ/2) = ${(d.b / Math.tan((d.theta * Math.PI) / 360)).toFixed(2)} fm; closest distance ${d.rmin.toFixed(2)} fm; r₀ (head-on) = ${d.r0.toFixed(2)} fm.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const NX = 500;
const NY = 168;
const PXF = 2.2;

function Stage({ params, set, control }: StageApi) {
  const d = rf(params);
  const e2 = Math.sqrt(Math.max(d.ecc * d.ecc - 1, 1e-6));
  const l = d.b * PXF * e2;
  const psiInf = Math.acos(-1 / d.ecc);
  const pts: string[] = [];
  for (let k = 0; k <= 160; k += 1) {
    const psi = -psiInf + (2 * psiInf * k) / 160;
    const den = 1 + d.ecc * Math.cos(psi);
    if (den <= 1e-6) continue;
    const r = Math.min(l / den, 400);
    const x = NX + r * Math.cos(psi);
    const y = NY - r * Math.sin(psi);
    const inside = x > 40 && x < 760 && y > 92 && y < 244;
    pts.push(`${pts.length === 0 || !inside ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const counts = [30, 60, 90, 120].map((t) => ({ t, v: 1 / Math.sin((t * Math.PI) / 360) ** 4 }));
  const cmax = counts[0].v;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      <clipPath id="ruth-clip">
        <rect x={40} y={92} width={720} height={152} />
      </clipPath>
      <g clipPath="url(#ruth-clip)">
        <path d={pts.join(' ')} fill="none" stroke="#ff9ba8" strokeWidth={2} strokeDasharray="6 4" />
      </g>
      {/* gold nucleus */}
      <circle cx={NX} cy={NY} r={9} fill="#ffc65c" stroke="#fff3c4" strokeWidth={1.5} />
      <text x={NX - 16} y={NY + 4} textAnchor="end" style={{ fontSize: 12 }} fill="#ffe9c4">Au nucleus (Z = {d.z.toFixed(0)})</text>
      {/* incoming alpha beam: impact parameter shown as a dashed offset line */}
      <line x1={40} y1={NY + d.b * PXF} x2={NX - 20} y2={NY + d.b * PXF} stroke="#9fe6ff" strokeDasharray="3 4" strokeWidth={1.2} />
      <line x1={NX} y1={NY} x2={NX} y2={NY + d.b * PXF} stroke="#9fe6ff" strokeDasharray="2 3" strokeWidth={1} />
      <text x={60} y={NY + d.b * PXF - 6} style={{ fontSize: 12 }} fill="#9fe6ff" fontFamily="ui-monospace, monospace">b = {d.b.toFixed(0)} fm (drawn ×{PXF})</text>
      <text x={60} y={108} style={{ fontSize: 12 }} fill="#c9d7e6">alpha beam → (drawing not to scale)</text>

      <text x={60} y={276} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Relative number scattered into angle θ (∝ 1/sin⁴(θ/2), log bars)</text>
      {counts.map((c, j) => {
        const x = 90 + j * 170;
        const h = (70 * Math.log10(1 + c.v)) / Math.log10(1 + cmax);
        return (
          <g key={c.t}>
            <rect x={x} y={352 - h} width={44} height={h} rx={3} fill={c.t === Math.round(d.theta / 30) * 30 ? '#ff9ba8' : '#33465c'} />
            <text x={x + 22} y={368} textAnchor="middle" style={{ fontSize: 12 }} fill="#c9d7e6">{c.t}°</text>
          </g>
        );
      })}

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        θ = {d.theta.toFixed(1)}° · b = {d.b.toFixed(0)} fm · E = {d.e.toFixed(1)} MeV
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        closest approach {d.rmin.toFixed(1)} fm · head-on r₀ = {d.r0.toFixed(1)} fm
      </text>

      <Knob spec={control('e', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={160} y={424} radius={16} label="Alpha energy E" />
      <Knob spec={control('b', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={400} y={424} radius={16} label="Impact parameter b" />
      <Knob spec={control('th', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={640} y={424} radius={16} label="Gold nucleus Z" />
    </svg>
  );
}

export default function RutherfordScatteringExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = rf(params);
        return (
          <>
            <ViewPill label="θ" value={d.theta.toFixed(1)} unit="°" />
            <ViewPill label="r₀" value={d.r0.toFixed(0)} unit="fm" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = rf(p);
        const bc = rows.map((r) => ({ x: Number(r.bc), y: Number(r.b) })).filter((q) => Number.isFinite(q.x));
        const kConst = bc.length ? bc.reduce((a, q) => a + q.x * q.y, 0) / bc.reduce((a, q) => a + q.x * q.x, 0) : Number.NaN;
        return {
          title: 'Observation table — Rutherford scattering',
          graph: { x: 'bc', y: 'b', fit: true },
          columns: [col('b', 'b', 'fm', 1), col('theta', 'θ', '°', 2), col('bc', 'cot(θ/2)', '', 3, true)],
          capture: () => ({ b: d.b, theta: d.theta, bc: 0 }),
          derive: (row) => ({ ...row, bc: 1 / Math.tan((Number(row.theta) * Math.PI) / 360) }),
          comparison: { label: 'Slope b/cot(θ/2) = kZ₁Z₂e²/2E', unit: 'fm', experimental: kConst, theoretical: (KE2 * 2 * d.z) / (2 * d.e), precision: 1 },
          captureHint: 'Record θ for several impact parameters; a straight line of b against cot(θ/2) through the origin confirms the formula.'
        };
      }}
    />
  );
}

export { definition, education };
