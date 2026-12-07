import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './eddy-currents.meta';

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
  accent: '#7fe0ff',
  controls: [
    { kind: 'slider', key: 'sig', label: 'Conductivity σ', symbol: 'σ', unit: '×10⁷ S/m', min: 0.1, max: 6, step: 0.1, initial: 5.96, precision: 2, stage: { x: 160, y: 424, length: 0 } },
    { kind: 'slider', key: 'b', label: 'Magnetic field B', symbol: 'B', unit: 'T', min: 0.05, max: 0.5, step: 0.01, initial: 0.2, precision: 2, stage: { x: 400, y: 424, length: 0 } },
    { kind: 'slider', key: 'v', label: 'Initial speed v₀', symbol: 'v₀', unit: 'm/s', min: 0.2, max: 5, step: 0.1, initial: 2, precision: 1, stage: { x: 640, y: 424, length: 0 } },
    { kind: 'slider', key: 't', label: 'Plate thickness t', symbol: 't', unit: 'mm', min: 0.5, max: 5, step: 0.1, initial: 1, precision: 1, hint: 'Thickness of the plate that lies in the field' },
    { kind: 'slider', key: 'a', label: 'Area in field', symbol: 'a', unit: 'cm²', min: 1, max: 20, step: 0.5, initial: 10, precision: 1, hint: 'Area of the plate that passes through the field' },
    { kind: 'slider', key: 'm', label: 'Mass m', symbol: 'm', unit: 'g', min: 50, max: 500, step: 10, initial: 200, precision: 0, hint: 'Mass of the moving plate' }
  ],
  defaults: { sig: 5.96, b: 0.2, v: 2, t: 1, a: 10, m: 200 }
};

const education: EducationPack = {
  theory: [
    'When a conductor moves through a magnetic field, the free electrons in it experience a magnetic force and are pushed around the conductor. The electrons so displaced set up a potential difference, and where the conductor is large the charges drive closed loops of current inside it. These loops are called eddy currents, or Foucault currents.',
    'By Lenz’s law the eddy currents oppose the motion that produces them. The force on each eddy current element is the force on a current in a magnetic field, so the total retarding force is F = σB²v·V, where σ is the conductivity, v the speed, and V = a·t the volume of the conductor in the field. The force is proportional to the speed, so the plate slows exponentially rather than uniformly.',
    'The energy removed by the braking appears as Joule heat in the conductor. This is why eddy currents are used in electromagnetic brakes of trains and in the damping of moving coil meters, and why transformer cores are laminated: thin insulated sheets break up the paths along which large eddy currents would flow and heat the core.'
  ],
  formulas: [
    { tex: 'F = \\sigma B^{2} v\\,a\\,t', caption: 'Retarding force on a plate moving through a field (volume a·t in the field).' },
    { tex: 'm\\frac{dv}{dt} = -\\sigma B^{2} a t\\, v \\quad\\Rightarrow\\quad v = v_0 e^{-t/\\tau}', caption: 'Equation of motion and exponential slowing.' },
    { tex: '\\tau = \\frac{m}{\\sigma B^{2} a\\,t}', caption: 'Damping time constant.' },
    { tex: 'x_{stop} = v_0\\,\\tau = \\frac{m v_0}{\\sigma B^{2} a\\,t}', caption: 'Distance travelled before the plate effectively stops.' }
  ],
  variables: [
    { symbol: 'σ', name: 'Conductivity of the metal', unit: 'S/m', note: 'Copper ≈ 5.96 × 10⁷' },
    { symbol: 'B', name: 'Magnetic flux density', unit: 'T' },
    { symbol: 'v', name: 'Speed of the plate', unit: 'm/s' },
    { symbol: 'τ', name: 'Damping time constant', unit: 's' },
    { symbol: 'F', name: 'Retarding eddy-current force', unit: 'N' }
  ],
  procedure: [
    'Set up a copper plate swinging through the gap of a strong magnet, or use an aluminium sheet on a trolley.',
    'Measure the plate thickness and the area that lies between the poles; find the field B with a Gauss meter.',
    'Release the plate from a fixed position and record its speed or position against time with a light gate or motion sensor.',
    'Plot ln v against t; the slope gives −1/τ, from which compare τ with m/(σB²at).',
    'Repeat with a slotted plate (fewer eddy paths) and note how much weaker the braking is.',
    'Repeat with an insulating plate of the same shape and show that there is no braking.'
  ],
  precautions: [
    'Keep magnets away from electronic instruments and magnetic storage.',
    'Use strong magnets with care; they can pinch fingers and attract iron tools.',
    'Use a guide so that the plate moves in a straight line through the field.'
  ],
  sourcesOfError: [
    'Non-uniform field across the plate, which makes the braking vary with position.',
    'Air resistance, which adds to the braking at higher speeds.',
    'Uncertainty in the conductivity, which varies with temperature and purity.'
  ],
  tips: [
    'Halving the conductivity doubles the stopping distance: the braking depends linearly on σ.',
    'Slotting the plate cuts the eddy paths and reduces the braking; this is why brake discs have holes.'
  ],
  viva: [
    { q: 'What are eddy currents?', a: 'Closed circulating currents induced in a conductor when the magnetic flux through it changes or when it moves through a field.' },
    { q: 'Why do eddy currents oppose the motion?', a: 'By Lenz’s law, the induced currents produce a force that opposes the change that causes them.' },
    { q: 'Why are transformer cores laminated?', a: 'The thin insulated sheets reduce the size of the eddy current loops and so reduce the heating.' },
    { q: 'How does the retarding force depend on the speed?', a: 'It is proportional to the speed, F = σB²v·(volume), so the motion decays exponentially.' },
    { q: 'Give one use of eddy currents.', a: 'Electromagnetic braking of trains, induction heating and the damping of moving-coil meters.' }
  ],
  resultTemplate:
    'The speed of the conducting plate decayed exponentially; the damping time agreed with m/(σB²at), showing that the eddy-current force is proportional to σ, B², v and the volume in the field.'
};

/* ------------------------------------------------------------------- model */

const SIG_UNIT = 1e7;

interface Ed {
  sig: number;
  b: number;
  v0: number;
  t: number;
  a: number;
  m: number;
  f0: number;
  tau: number;
  stop: number;
  decel: number;
}

function ed(params: ParamValues, sigOverride?: number): Ed {
  const sig = (sigOverride ?? num(params, 'sig', 5.96)) * SIG_UNIT;
  const b = num(params, 'b', 0.2);
  const v0 = num(params, 'v', 2);
  const t = num(params, 't', 1) * 1e-3;
  const a = num(params, 'a', 10) * 1e-4;
  const m = num(params, 'm', 200) * 1e-3;
  const k = (sig * b * b * a * t) / m;
  const tau = 1 / k;
  return { sig, b, v0, t, a, m, f0: sig * b * b * v0 * a * t, tau, stop: v0 * tau, decel: v0 * k };
}

function compute(params: ParamValues): ModelOutput {
  const d = ed(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('sig', 'Conductivity', num(params, 'sig', 5.96), 0.1, 6),
    validateRange('b', 'Magnetic field', d.b, 0.05, 0.5),
    validateRange('v', 'Initial speed', d.v0, 0.2, 5),
    validateRange('t', 'Thickness', d.t * 1e3, 0.5, 5),
    validateRange('a', 'Area', d.a * 1e4, 1, 20),
    validateRange('m', 'Mass', d.m * 1e3, 50, 500)
  );
  const curve = (sigScale: number) =>
    Array.from({ length: 41 }, (_, k) => {
      const sig = 0.1 + ((6 - 0.1) * k) / 40;
      return { x: sig, y: ed(params, sig * sigScale).tau * 1e3 };
    });
  return {
    issues,
    readouts: [
      ro('tau', 'Damping time τ', d.tau * 1e3, 'ms', 4),
      ro('f0', 'Initial retarding force F₀', d.f0, 'N', 4),
      ro('decel', 'Initial deceleration', d.decel, 'm/s²', 4),
      ro('stop', 'Stopping distance v₀τ', d.stop * 1e3, 'mm', 4),
      ro('k', 'Damping constant 1/τ', 1 / d.tau, 's⁻¹', 4)
    ],
    graph: {
      title: 'Damping time against conductivity',
      xLabel: 'σ (×10⁷ S/m)',
      yLabel: 'τ (ms)',
      series: [
        { key: 'tau', label: 'τ = m/(σB²at)', color: '#7fe0ff', points: curve(1) },
        { key: 'half', label: 'B doubled', color: '#8497ad', points: curve(4), dashed: true }
      ],
      markers: [{ x: num(params, 'sig', 5.96), y: d.tau * 1e3, label: `${(d.tau * 1e3).toFixed(1)} ms`, color: '#45d68b' }],
      live: { x: num(params, 'sig', 5.96), y: d.tau * 1e3 }
    },
    description: `A plate of conductivity ${(d.sig / SIG_UNIT).toFixed(2)} × 10⁷ siemens per metre, ${(d.t * 1e3).toFixed(1)} millimetres thick, with ${(d.a * 1e4).toFixed(1)} square centimetres in a ${d.b.toFixed(2)} tesla field and mass ${(d.m * 1e3).toFixed(0)} grams, starts at ${d.v0.toFixed(1)} metres per second. Its speed falls with time constant ${(d.tau * 1e3).toFixed(1)} milliseconds.`,
    result: `τ = m/(σB²at) = ${(d.tau * 1e3).toFixed(3)} ms; initial F = ${d.f0.toFixed(3)} N; stopping distance v₀τ = ${(d.stop * 1e3).toFixed(3)} mm.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;

function Stage({ params, set, control }: StageApi) {
  const d = ed(params);
  const loops = Math.max(1, Math.min(4, Math.round(d.sig / SIG_UNIT / 1.5)));
  const brakeFrac = Math.min(1, d.f0 / 5);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      {/* magnet poles */}
      <rect x={250} y={100} width={90} height={56} rx={4} fill="#b8423c" />
      <rect x={250} y={204} width={90} height={40} rx={4} fill="#3c6fb8" />
      <rect x={460} y={100} width={90} height={56} rx={4} fill="#3c6fb8" />
      <rect x={460} y={204} width={90} height={40} rx={4} fill="#b8423c" />
      <text x={295} y={130} textAnchor="middle" style={{ fontSize: 12 }} fill="#fff">N</text>
      <text x={505} y={230} textAnchor="middle" style={{ fontSize: 12 }} fill="#fff">N</text>
      {/* field into the page (⊙) in the gap */}
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2].map((c) => (
          <g key={`${r}-${c}`}>
            <circle cx={370 + c * 26} cy={130 + r * 22} r={5} fill="none" stroke="#ffc65c" strokeWidth={1.2} />
            <circle cx={370 + c * 26} cy={130 + r * 22} r={1.6} fill="#ffc65c" />
          </g>
        ))
      )}
      {/* moving plate with eddy loops */}
      <rect x={300} y={160} width={160} height={36} rx={4} fill="#b87333" fillOpacity={0.6} stroke="#d99a5e" />
      {Array.from({ length: loops }, (_, k) => (
        <ellipse key={k} cx={330 + k * 36} cy={178} rx={10} ry={11} fill="none" stroke="#7fe0ff" strokeWidth={1.6} strokeDasharray={k % 2 ? '3 2' : undefined} />
      ))}
      <line x1={470} y1={178} x2={520} y2={178} stroke="#ffd257" strokeWidth={2.5} markerEnd="url(#ray-head-warm)" />
      <text x={530} y={184} style={{ fontSize: 12 }} fill="#ffd991" fontFamily="ui-monospace, monospace">v₀ = {d.v0.toFixed(1)} m/s</text>
            <text x={60} y={124} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">B = {d.b.toFixed(2)} T (⊙)</text>

      <text x={60} y={276} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Braking strength (initial retarding force, full scale 5 N)</text>
      <rect x={60} y={290} width={560} height={14} rx={7} fill="#1b2a3b" stroke="#33465c" />
      <rect x={60} y={290} width={560 * brakeFrac} height={14} rx={7} fill="#7fe0ff" fillOpacity={0.6} />
      <text x={60} y={322} style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">τ = {(d.tau * 1e3).toFixed(1)} ms · x = v₀τ = {(d.stop * 1e3).toFixed(2)} mm</text>
      <text x={60} y={344} style={{ fontSize: 12 }} fill="#9fb3c8">Eddy loops (dashed = opposite sense) oppose the motion. Force ∝ σ, B², v and the volume in the field; it is zero for an insulator.</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        τ = {(d.tau * 1e3).toFixed(1)} ms · F₀ = {d.f0.toFixed(2)} N
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        σ = {(d.sig / SIG_UNIT).toFixed(2)} × 10⁷ S/m · t = {(d.t * 1e3).toFixed(1)} mm · a = {(d.a * 1e4).toFixed(1)} cm²
      </text>

      <Knob spec={control('sig', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={160} y={424} radius={16} label="Conductivity σ" />
      <Knob spec={control('b', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={400} y={424} radius={16} label="Magnetic field B" />
      <Knob spec={control('v', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={640} y={424} radius={16} label="Initial speed v₀" />
    </svg>
  );
}

export default function EddyCurrentsExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = ed(params);
        return (
          <>
            <ViewPill label="τ" value={(d.tau * 1e3).toFixed(2)} unit="ms" />
            <ViewPill label="F₀" value={d.f0.toFixed(2)} unit="N" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = ed(p);
        const vals = rows.map((r) => Number(r.b2x)).filter((x) => Number.isFinite(x));
        const mean = vals.length ? vals.reduce((a, c) => a + c, 0) / vals.length : Number.NaN;
        return {
          title: 'Observation table — eddy-current braking',
          graph: { x: 'b', y: 'x', fit: false },
          columns: [col('b', 'B', 'T', 2), col('x', 'Stopping distance x', 'mm', 2), col('b2x', 'B²x', 'T²·mm', 4, true)],
          capture: () => ({ b: d.b, x: d.stop * 1e3, b2x: 0 }),
          derive: (row) => ({ ...row, b2x: Number(row.b) * Number(row.b) * Number(row.x) }),
          comparison: { label: 'B²x (should be constant = v₀m/(σat))', unit: 'T²·mm', experimental: mean, theoretical: (d.v0 * d.m) / (d.sig * d.a * d.t) * 1e3, precision: 4 },
          captureHint: 'Change B between runs with the same plate and release speed; B²x should stay constant.'
        };
      }}
    />
  );
}

export { definition, education };
