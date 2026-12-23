import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { Lead, MeterFace } from '@/components/instruments/Instruments';
import { FLOW_DISCLOSURE } from '@/lab/motion';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { col, num, ro } from './_shared';
import { DragX, Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './motional-emf.meta';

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
  accent: '#7af0dc',
  controls: [
    {
      kind: 'slider',
      key: 'v',
      label: 'Speed v',
      symbol: 'v',
      unit: 'm/s',
      min: -5,
      max: 5,
      step: 0.1,
      initial: 2,
      precision: 1,
      hint: 'Positive moves the rod to the right, so the loop grows',
      stage: { x: 90, y: 424, length: 0 }
    },
    {
      kind: 'slider',
      key: 'b',
      label: 'Magnetic field B',
      symbol: 'B',
      unit: 'T',
      min: 0.1,
      max: 1,
      step: 0.05,
      initial: 0.5,
      precision: 2,
      hint: 'Directed out of the page',
      stage: { x: 710, y: 424, length: 0 }
    },
    {
      kind: 'slider',
      key: 'l',
      label: 'Length of the rod l',
      symbol: 'l',
      unit: 'cm',
      min: 10,
      max: 30,
      step: 1,
      initial: 20,
      precision: 0,
      hint: 'Also the spacing of the rails'
    },
    {
      kind: 'slider',
      key: 'r',
      label: 'Resistance of the circuit R',
      symbol: 'R',
      unit: 'Ω',
      min: 0.5,
      max: 5,
      step: 0.1,
      initial: 2,
      precision: 1
    },
    {
      kind: 'slider',
      key: 'x',
      label: 'Position of the rod',
      symbol: 'x',
      unit: 'cm',
      min: 20,
      max: 60,
      step: 0.5,
      initial: 40,
      precision: 1,
      hint: 'Distance from the resistor; the area of the loop is l × x',
      stage: { x: 220, y: 424, length: 240 }
    }
  ],
  defaults: { v: 2, b: 0.5, l: 20, r: 2, x: 40 }
};

const education: EducationPack = {
  theory: [
    'A conductor of length l moving with velocity v at right angles to a magnetic field B has an emf ε = Blv between its ends. The free charges in the rod are carried along with it, and the magnetic force qvB drives them to one end until the electric force from the pile-up balances it. If the rod slides on rails that are joined through a resistor, this emf drives a current I = Blv/R round the loop.',
    'The same result follows from Faraday’s law. The flux through the loop is Φ = B l x, and as the rod moves, x changes at the rate v, so |ε| = dΦ/dt = Blv. Lenz’s law gives the direction: the induced current opposes the growth of flux, so for B out of the page and a growing loop it flows clockwise.',
    'The current-carrying rod sits in the field and feels a force F = BIl = B²l²v/R directed against the motion. To keep the rod moving at constant speed an external agent must push with exactly this force, so the mechanical power Fv is the electrical power εI = ε²/R dissipated in the resistor: induction transforms mechanical energy into electrical energy.'
  ],
  formulas: [
    { tex: '\\varepsilon = B\\, l\\, v', caption: 'Motional emf of a rod of length l moving at speed v across the field.' },
    { tex: 'I = \\frac{B l v}{R}, \\qquad F = B I l = \\frac{B^{2} l^{2} v}{R}', caption: 'Current and magnetic braking force.' },
    { tex: 'P = F v = \\varepsilon I = \\frac{B^{2} l^{2} v^{2}}{R}', caption: 'Mechanical power in equals electrical power out.' },
    { tex: '\\Phi = B\\, l\\, x, \\qquad |\\varepsilon| = \\frac{d\\Phi}{dt}', caption: 'The same emf from Faraday’s law.' }
  ],
  variables: [
    { symbol: '\\varepsilon', name: 'Motional emf', unit: 'V', note: 'Sign shows the sense of the current' },
    { symbol: 'B', name: 'Magnetic field', unit: 'T', note: 'Perpendicular to the loop' },
    { symbol: 'l', name: 'Length of the rod', unit: 'm', note: 'Equal to the spacing of the rails' },
    { symbol: 'v', name: 'Speed of the rod', unit: 'm s⁻¹', note: 'Perpendicular to the rod and to B' },
    { symbol: 'R', name: 'Resistance of the circuit', unit: 'Ω', note: 'Rod, rails and load together' }
  ],
  procedure: [
    'Set B = 0.5 T, l = 20 cm and R = 2 Ω; note the emf and the current at v = 2 m/s.',
    'Record the emf at v = 1, 2, 3, 4 and 5 m/s and check that ε/v stays constant.',
    'Double B and then the length l, and confirm that the emf doubles in each case.',
    'Change R and note that the current changes but the emf does not.',
    'Reverse the speed and watch the current reverse.',
    'Read the force and power, and confirm that F·v equals ε·I.'
  ],
  precautions: [
    'The rod must move at right angles to the rails and to the field.',
    'Keep the contact between the rod and the rails clean so the circuit resistance is steady.',
    'Do not let the rod run off the end of the rails.',
    'Keep the field uniform over the whole area of the loop.'
  ],
  sourcesOfError: [
    'Contact resistance between the rod and the rails.',
    'Friction, which the external force must overcome as well as the magnetic force.',
    'Non-uniformity of the field near the edges of the magnet.'
  ],
  tips: [
    'The emf does not depend on R; the current and the force do.',
    'Halving R doubles the braking force: the lower the resistance, the harder it is to pull the rod.'
  ],
  viva: [
    { q: 'What is the emf induced in a rod of length l moving at speed v across a field B?', a: 'ε = Blv, when v, B and the rod are mutually perpendicular.' },
    { q: 'In which direction does the induced current flow, and why?', a: 'In the direction that opposes the change of flux (Lenz’s law); for a growing loop it produces a field opposing B inside the loop.' },
    { q: 'Why must a force be applied to keep the rod moving at constant speed?', a: 'The induced current in the field feels a force BIl opposing the motion; the applied force balances it.' },
    { q: 'Where does the electrical energy come from?', a: 'From the work done by the external force against the magnetic force: F·v = εI.' },
    { q: 'How would the emf change if the rod moved parallel to the field?', a: 'It would be zero: the rod cuts no field lines, and the flux through the loop does not change.' }
  ],
  resultTemplate:
    'The emf was proportional to B, l and v and independent of R, the current followed I = ε/R, and the mechanical power Fv equalled the electrical power εI.'
};

/* ------------------------------------------------------------------- model */

interface Rod {
  v: number;
  b: number;
  l: number;
  r: number;
  x: number;
  emf: number;
  i: number;
  force: number;
  power: number;
  flux: number;
}

function rod(params: ParamValues, vOverride?: number, bOverride?: number): Rod {
  const v = vOverride ?? num(params, 'v', 2);
  const b = bOverride ?? num(params, 'b', 0.5);
  const l = num(params, 'l', 20) / 100;
  const r = num(params, 'r', 2);
  const x = num(params, 'x', 40) / 100;
  const emf = b * l * v;
  const i = emf / r;
  return { v, b, l, r, x, emf, i, force: b * Math.abs(i) * l, power: emf * i, flux: b * l * x };
}

function compute(params: ParamValues): ModelOutput {
  const d = rod(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('v', 'Speed', d.v, -5, 5),
    validateRange('b', 'Field', d.b, 0.1, 1),
    validateRange('l', 'Length', d.l * 100, 10, 30),
    validateRange('r', 'Resistance', d.r, 0.5, 5),
    validateRange('x', 'Position', d.x * 100, 20, 60)
  );
  const line = (b: number) => {
    const pts: { x: number; y: number }[] = [];
    for (let v = -5; v <= 5.0001; v += 0.25) pts.push({ x: v, y: rod(params, v, b).emf });
    return pts;
  };
  return {
    issues,
    readouts: [
      ro('emf', 'Motional emf ε = Blv', d.emf, 'V', 3, { tone: d.emf === 0 ? 'dim' : 'normal' }),
      ro('i', 'Current I', d.i, 'A', 3, { sub: d.i === 0 ? 'none' : d.i > 0 ? 'clockwise' : 'anticlockwise' }),
      ro('f', 'Magnetic force F', d.force, 'N', 3, { sub: 'opposes the motion' }),
      ro('p', 'Power ε I', d.power, 'W', 3),
      ro('phi', 'Flux Φ = Blx', d.flux * 1e3, 'mWb', 3)
    ],
    graph: {
      title: 'Motional emf against speed',
      xLabel: 'v (m/s)',
      yLabel: 'ε (V)',
      series: [
        { key: 'b', label: `B = ${d.b.toFixed(2)} T`, color: '#7af0dc', points: line(d.b) },
        { key: 'b2', label: `B = ${(2 * d.b).toFixed(2)} T`, color: '#bcd0c3', points: line(2 * d.b), dashed: true }
      ],
      markers: [{ x: d.v, y: d.emf, label: `${d.emf.toFixed(3)} V`, color: '#ffc65c' }],
      live: { x: d.v, y: d.emf }
    },
    description: `A rod ${(d.l * 100).toFixed(0)} centimetres long moves at ${d.v.toFixed(1)} metres per second across a field of ${d.b.toFixed(2)} tesla. The induced emf is ${spokenQuantity(d.emf, 'volt', 3)}, which drives ${spokenQuantity(Math.abs(d.i), 'ampere', 3)} through ${d.r.toFixed(1)} ohm. The magnetic force on the rod is ${spokenQuantity(d.force, 'newton', 3)}, against its motion.`,
    result: `ε = Blv = ${d.b.toFixed(2)} × ${d.l.toFixed(2)} × ${d.v.toFixed(1)} = ${formatQuantity(d.emf, 'V', 3)}; I = ε/R = ${formatQuantity(d.i, 'A', 3)}; the opposing force is ${formatQuantity(d.force, 'N', 3)} and the power ${formatQuantity(d.power, 'W', 3)}.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const PX = 6;
const RAIL_X0 = 210;
const Y1 = 140;
const XL = 100; // the resistor's side

function Stage({ params, set, control }: StageApi) {
  const d = rod(params);
  const lPx = d.l * 100 * PX;
  const y2 = Y1 + lPx;
  const xRod = XL + d.x * 100 * PX;
  const live = Math.abs(d.i) > 1e-9;
  const loop = `M ${XL} ${Y1} H ${xRod} V ${y2} H ${XL} Z`;
  const deflection = Math.max(-1, Math.min(1, d.i / 0.6));
  const dots: { x: number; y: number }[] = [];
  for (let gx = 80; gx <= 720; gx += 44) for (let gy = 112; gy <= 336; gy += 44) dots.push({ x: gx, y: gy });
  const fieldAlpha = 0.25 + 0.6 * ((d.b - 0.1) / 0.9);
  const dir = Math.sign(d.v) || 1;
  const arrow = Math.min(80, 16 + Math.abs(d.v) * 12);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <rect x={0} y={0} width={W} height={H} fill="var(--board)" />
      {/* the bench top with the field region */}
      <rect x={50} y={88} width={700} height={268} rx={12} fill="url(#lab-bench)" stroke="#070d0a" strokeWidth={1.6} />
      <rect x={53} y={91} width={694} height={262} rx={10} fill="none" stroke="#889f94" strokeOpacity={0.4} />
      {dots.map((p, i) => (
        <g key={i} opacity={fieldAlpha}>
          <circle cx={p.x} cy={p.y} r={5.4} fill="none" stroke="#7fd4ff" strokeWidth={1.3} />
          <circle cx={p.x} cy={p.y} r={1.9} fill="#7fd4ff" />
        </g>
      ))}
      <text x={730} y={342} textAnchor="end" style={{ fontSize: 12.5 }} fontWeight={650} fill="#9fdcff">B = {d.b.toFixed(2)} T ⊙ out of the page</text>

      {/* the rails and the closing wire; the rod slides on them */}
      <rect x={RAIL_X0} y={Y1 - 4} width={290} height={8} rx={2} fill="url(#lab-metal-h)" stroke="#414f48" />
      <rect x={RAIL_X0} y={y2 - 4} width={290} height={8} rx={2} fill="url(#lab-metal-h)" stroke="#414f48" />
      <Lead d={loop} live={live} flow={live ? d.i * 3 : undefined} width={2.6} />

      {/* resistor on the left wire */}
      <g transform={`translate(${XL} ${(Y1 + y2) / 2})`}>
        <rect x={-9} y={-22} width={18} height={44} rx={5} fill="#d9c59a" stroke="#6f5320" />
        {[-12, -3, 6].map((yy, i) => (
          <rect key={i} x={-9} y={yy} width={18} height={4} fill={['#8b4a1f', '#3a2f26', '#b08a1f'][i]} />
        ))}
        <text x={16} y={5} textAnchor="start" paintOrder="stroke" stroke="var(--board)" strokeWidth={4} style={{ fontSize: 13 }} fontWeight={700} fill="#d0dfd8">R = {d.r.toFixed(1)} Ω</text>
      </g>
      {/* ammeter in the top lead */}
      <MeterFace x={160} y={Y1} deflection={deflection} symbol="A" scale={0.5} zeroCentre value={`${d.i.toFixed(2)} A`} />

      {/* the sliding rod with ebonite end-caps */}
      <rect x={xRod - 4} y={Y1 - 14} width={8} height={lPx + 28} rx={3} fill="url(#lab-brass)" stroke="#6f5320" />
      <rect x={xRod - 7} y={Y1 - 22} width={14} height={14} rx={4} fill="url(#lab-ebonite)" stroke="#070d0a" />
      <rect x={xRod - 7} y={y2 + 8} width={14} height={14} rx={4} fill="url(#lab-ebonite)" stroke="#070d0a" />
      <text x={xRod + 12} y={Y1 + lPx / 2 + 4} style={{ fontSize: 12.5 }} fontWeight={650} fill="#ffd991" paintOrder="stroke" stroke="var(--board)" strokeWidth={4}>l = {(d.l * 100).toFixed(0)} cm</text>

      {/* velocity (on the rod) and the opposing force */}
      {d.v !== 0 ? (
        <>
          <line x1={xRod + dir * 18} y1={Y1 - 36} x2={xRod + dir * (18 + arrow)} y2={Y1 - 36} stroke="#ffd257" strokeWidth={3.4} markerEnd="url(#ray-head-warm)" />
          <text x={xRod + dir * (18 + arrow / 2)} y={Y1 - 46} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={700} fill="#ffe9c4">v = {Math.abs(d.v).toFixed(1)} m/s</text>
          {Math.abs(d.force) > 1e-6 ? (
            <>
              <line x1={xRod - dir * 18} y1={y2 + 38} x2={xRod - dir * (18 + Math.min(70, 14 + d.force * 3000))} y2={y2 + 38} stroke="#7fe0ff" strokeWidth={3.4} markerEnd="url(#ray-head-cool)" />
              <text x={xRod - dir * 40} y={y2 + 58} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={700} fill="#c9f3ff">F = {formatQuantity(d.force, 'N', 2)}</text>
            </>
          ) : null}
        </>
      ) : null}

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eef4f1">
        ε = Blv = {formatQuantity(d.emf, 'V', 3)} · I = {formatQuantity(d.i, 'A', 3)}
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
        Φ = Blx = {(d.flux * 1e3).toFixed(1)} mWb · P = εI = {formatQuantity(d.power, 'W', 3)}
      </text>
      <text x={16} y={474} style={{ fontSize: 12.5 }} fill="#c3d6ca">{FLOW_DISCLOSURE}</text>

      <DragX
        spec={control('x', 'slider')}
        params={params}
        onChange={(k, v) => set(k, v)}
        x={220}
        y={424}
        length={240}
        mapping={{ toValue: (dx) => dx / PX, invert: (xc) => XL + xc * PX }}
        label="Position x of the rod"
      />
      <Knob spec={control('v', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={90} y={424} radius={18} label="Speed of the rod" />
      <Knob spec={control('b', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={710} y={424} radius={18} label="Magnetic field B" />
    </svg>
  );
}

export default function MotionalEmfExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = rod(params);
        return (
          <>
            <ViewPill label="ε" value={d.emf.toFixed(3)} unit="V" />
            <ViewPill label="I" value={d.i.toFixed(3)} unit="A" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = rod(p);
        const kOf = (row: Record<string, number | string>) => (Math.abs(Number(row.v)) < 1e-9 ? Number.NaN : Number(row.emf) / Number(row.v));
        const ks = rows.map(kOf).filter((v) => Number.isFinite(v));
        const mean = ks.length ? ks.reduce((a, b) => a + b, 0) / ks.length : Number.NaN;
        return {
          title: 'Observation table — emf of a sliding rod',
          graph: { x: 'v', y: 'emf', fit: true, slope: 'B l' },
          columns: [
            col('v', 'v', 'm s⁻¹', 2),
            col('emf', 'ε', 'V', 4),
            col('k', 'ε / v', 'V s m⁻¹', 4, true)
          ],
          capture: () => ({ v: d.v, emf: d.emf, k: 0 }),
          derive: (row) => ({ ...row, k: kOf(row) }),
          comparison: { label: 'Bl', unit: 'T m', experimental: mean, theoretical: d.b * d.l, precision: 4 },
          extraFoot: [{ label: 'Energy', value: 'The power in the resistor equals F × v, the rate at which work is done on the rod.' }],
          captureHint: 'Change the speed between readings, keeping B and l fixed.'
        };
      }}
    />
  );
}

export { definition, education };
