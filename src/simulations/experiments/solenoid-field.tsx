import type { EducationPack, ExperimentDefinition, ParamValues } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { ViewPill, SvgDefs } from '@/components/shell/Viewport';
import { SolenoidSvg } from '@/components/instruments/Instruments';
import { idealSolenoidField } from '@/physics-engine/magnetism';
import { CONSTANTS } from '@/physics-engine/constants';
import { mergeIssues, validatePositive, validateRange } from '@/physics-engine/validation';
import { formatQuantity, quantityParts } from '@/utils/format';
import { col, num, ro, singleSeriesGraph } from './_shared';
import { DragX, Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './solenoid-field.meta';

export { meta };

/**
 * Cores the solenoid can be wound around. μr is the relative permeability and
 * B_sat the flux density at which the material saturates; above that the field
 * stops rising with the current, which is why the linear μ₀μr nI cannot be
 * trusted for a ferromagnetic core.
 */
const CORES = [
  { value: 'air', label: 'Air (no core)', mu: 1, bSat: Number.POSITIVE_INFINITY, color: 'transparent', edge: 'transparent' },
  { value: 'aluminium', label: 'Aluminium', mu: 1.00002, bSat: Number.POSITIVE_INFINITY, color: '#cbd6d1', edge: '#85958e' },
  { value: 'ferrite', label: 'Ferrite', mu: 2000, bSat: 0.4, color: '#333c38', edge: '#121d18' },
  { value: 'steel', label: 'Silicon steel', mu: 4000, bSat: 1.6, color: '#6f8179', edge: '#35423c' },
  { value: 'iron', label: 'Annealed iron', mu: 5000, bSat: 1.8, color: '#a0b0a9', edge: '#515f58' },
  { value: 'permalloy', label: 'Permalloy', mu: 80000, bSat: 1.0, color: '#b3a892', edge: '#635a48' }
];
const coreOf = (key: string) => CORES.find((c) => c.value === key) ?? (CORES[0] as (typeof CORES)[number]);

/** μr shown without a forest of trailing zeros: 1, 1.00002, 5,000. */
const muText = (mu: number): string =>
  mu >= 1000 ? mu.toLocaleString('en-US') : mu === 1 ? '1' : mu.toFixed(5).replace(/0+$/, '').replace(/\.$/, '');

/**
 * The field the core actually produces: μr times the air field while the
 * material is linear, flattening towards B_sat as the domains line up.
 */
function withCore(bAir: number, mu: number, bSat: number): number {
  if (!Number.isFinite(bSat)) return bAir * mu;
  return bSat * Math.tanh((bAir * mu) / bSat);
}

const definition: ExperimentDefinition = {
  id: meta.id, slug: meta.slug, title: meta.title, shortTitle: meta.shortTitle, aim: meta.aim,
  unit: meta.unit, chapter: meta.chapter, kind: meta.kind, difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle, accent: '#7dd3fc',
  controls: [
    { kind: 'slider', key: 'current', label: 'Current in the winding', symbol: 'I', unit: 'A', min: 0, max: 5, step: 0.05, initial: 2, precision: 2, onStage: true },
    { kind: 'slider', key: 'turns', label: 'Total number of turns', symbol: 'N', unit: '', min: 100, max: 2000, step: 10, initial: 800, precision: 0, onStage: true },
    { kind: 'slider', key: 'length', label: 'Length of the solenoid', symbol: 'L', unit: 'cm', min: 10, max: 60, step: 0.5, initial: 30, precision: 1, onStage: true },
    { kind: 'slider', key: 'radius', label: 'Radius of the solenoid', symbol: 'a', unit: 'cm', min: 1, max: 8, step: 0.1, initial: 2.5, precision: 1, onStage: true },
    { kind: 'slider', key: 'probe', label: 'Probe position from the centre', symbol: 'x', unit: 'cm', min: -45, max: 45, step: 0.5, initial: 0, precision: 1, onStage: true },
    { kind: 'select', key: 'core', label: 'Core material', initial: 'air', options: CORES.map((c) => ({ value: c.value, label: c.label })) }
  ],
  defaults: { current: 2, turns: 800, length: 30, radius: 2.5, probe: 0, core: 'air' }
};

const education: EducationPack = {
  theory: [
    'A solenoid is a long coil of closely wound turns. Inside a long solenoid the fields of neighbouring turns add along the axis and cancel across it, so the field is uniform, directed along the axis, and given by B = µ₀nI where n is the number of turns per unit length.',
    'The result does not depend on the radius of the solenoid at all, nor on where inside it the probe sits — provided the solenoid is long compared with its radius. That is what makes a solenoid the standard laboratory source of a uniform magnetic field.',
    'A real solenoid has ends, and the ideal formula fails there. Summing the contributions of all the turns using the Biot–Savart law gives the exact axial field, from which the field exactly at the mouth of a long solenoid comes out at half the value inside — the field falls to 50% at the end and towards zero outside.',
    'Comparing the exact axial profile with the ideal µ₀nI shows how good the "long solenoid" approximation really is: for a solenoid ten times longer than its radius the central field is within about half a percent of the ideal value.',
    'Winding the same coil on a ferromagnetic core multiplies the field by the relative permeability μr of the material — several thousand for soft iron, and far more for permalloy. The core does not create field: its domains line up with the field of the winding and add their own magnetisation to it. The gain is not unlimited. Once every domain is aligned the material is saturated, and from there on B stays almost constant however much the current is raised; the linear formula B = μ₀μrnI is valid only well below that point. Paramagnetic materials such as aluminium have μr so close to 1 that the core makes no measurable difference.'
  ],
  formulas: [
    { tex: 'B = \\mu_0 n I', caption: 'Ideal field inside a long solenoid, n = N/L.' },
    { tex: 'B = \\frac{\\mu_0 n I}{2}\\left(\\cos\\theta_1 - \\cos\\theta_2\\right)', caption: 'Exact axial field of a finite solenoid.' },
    { tex: 'B_{end} = \\frac{\\mu_0 n I}{2}', caption: 'The field at the mouth is half the field at the centre.' },
    { tex: 'n = \\frac{N}{L}', caption: 'Turns per unit length.' },
    { tex: 'B = \\mu_0\\mu_r n I \\qquad (\\text{until the core saturates})', caption: 'Field inside a solenoid with a core of relative permeability μr.' }
  ],
  variables: [
    { symbol: 'B', name: 'Magnetic flux density', unit: 'T' },
    { symbol: 'I', name: 'Current in the winding', unit: 'A' },
    { symbol: 'N', name: 'Total number of turns', unit: '—' },
    { symbol: 'L', name: 'Length of the solenoid', unit: 'm' },
    { symbol: 'n', name: 'Turns per unit length', unit: 'm⁻¹' },
    { symbol: 'a', name: 'Radius of the solenoid', unit: 'm' },
    { symbol: 'x', name: 'Position of the probe from the centre', unit: 'm' },
    { symbol: '\\mu_r', name: 'Relative permeability of the core', unit: '—', note: '1 for air, several thousand for iron' }
  ],
  procedure: [
    'Connect the solenoid in series with an ammeter, a rheostat and the supply.',
    'Place the Hall probe at the centre of the solenoid, aligned along its axis.',
    'Set a convenient current and note the field at the centre.',
    'Move the probe in steps along the axis and note the field at each position, including outside the ends.',
    'Plot B against x and mark the two ends of the solenoid on the graph.',
    'Repeat for several currents and confirm that the central field is proportional to I.',
    'Compute µ₀nI and compare it with the measured central field.',
    'Slide a core of different material into the same solenoid and record how the central field multiplies; then raise the current until the core saturates and watch the reading stop growing.'
  ],
  precautions: [
    'Keep the probe aligned with the axis; a tilted probe reads B cos θ, not B.',
    'Do not exceed the current rating of the winding — the wire heats quickly.',
    'Keep iron and other magnetic material well away from the solenoid unless it is the core being studied.',
    'Remember that a ferromagnetic core saturates; past that point the field no longer follows the current.',
    'Allow for the earth’s field, about 5 × 10⁻⁵ T, when the solenoid field is small.'
  ],
  sourcesOfError: [
    'The turns are not perfectly uniform along the winding.',
    'The Hall probe has a finite size, so it averages the field over a small region.',
    'The earth’s magnetic field adds to or subtracts from the reading.',
    'Heating of the winding changes its resistance and hence the current.'
  ],
  tips: [
    'Move the probe to exactly one end and check that the field is half its central value.',
    'Change the radius and watch the central field stay put — B = µ₀nI has no radius in it.'
  ],
  viva: [
    { q: 'Does the field inside a long solenoid depend on its radius?', a: 'No. B = µ₀nI involves only the turns per unit length and the current.' },
    { q: 'What is the field just outside a long solenoid?', a: 'Very nearly zero; the return flux spreads over a large area outside.' },
    { q: 'Why is the field at the end half that at the centre?', a: 'At the mouth only half the winding contributes on each side, so the sum over the turns gives half the value.' },
    { q: 'How would an iron core change the field?', a: 'It multiplies it by the relative permeability of the iron, which can be several thousand.' },
    { q: 'Why does the field stop growing once a core is saturated?', a: 'Saturation means every domain is already aligned with the field, so the material can add no further magnetisation; B then increases only as slowly as it would in air.' },
    { q: 'Why does an aluminium core barely change the field?', a: 'Aluminium is paramagnetic with μr ≈ 1.00002, so the multiplication is far too small to measure.' },
    { q: 'What does µ₀ stand for?', a: 'The permeability of free space, 4π × 10⁻⁷ T m/A.' }
  ],
  resultTemplate:
    'The axial field is uniform over the central region and falls to half its value at each end; the measured central field agrees with B = µ₀nI.'
};

/**
 * Exact on-axis field of a finite solenoid at distance x from its centre,
 * obtained by summing the turns:  B = ½µ₀nI (cosθ₁ − cosθ₂).
 */
function axialField(current: number, turns: number, lengthM: number, radiusM: number, xM: number): number {
  if (lengthM <= 0) return 0;
  const n = turns / lengthM;
  const half = lengthM / 2;
  const z1 = half - xM;
  const z2 = -half - xM;
  const c1 = z1 / Math.hypot(z1, radiusM);
  const c2 = z2 / Math.hypot(z2, radiusM);
  return 0.5 * CONSTANTS.MU_0 * n * current * (c1 - c2);
}

function model(params: ParamValues) {
  const current = num(params, 'current', 2);
  const turns = num(params, 'turns', 800);
  const lengthCm = num(params, 'length', 30);
  const radiusCm = num(params, 'radius', 2.5);
  const probeCm = num(params, 'probe', 0);
  const core = coreOf(String(params.core ?? 'air'));

  const lengthM = lengthCm / 100;
  const radiusM = radiusCm / 100;
  const n = lengthM > 0 ? turns / lengthM : 0;
  const idealAir = idealSolenoidField(current, n);
  const ideal = withCore(idealAir, core.mu, core.bSat);
  const exactAir = axialField(current, turns, lengthM, radiusM, probeCm / 100);
  const exact = withCore(exactAir, core.mu, core.bSat);
  const centreAir = axialField(current, turns, lengthM, radiusM, 0);
  const centre = withCore(centreAir, core.mu, core.bSat);
  const inside = Math.abs(probeCm) <= lengthCm / 2;
  // The core is "saturated" once the linear field is more than twice B_sat;
  // tanh is within 4% of its limit there, so the field has stopped growing.
  const saturated = Number.isFinite(core.bSat) && (centreAir * core.mu) / core.bSat > 2;

  return {
    current, turns, lengthCm, radiusCm, probeCm, lengthM, radiusM, n,
    ideal, exact, centre, inside, core, saturated,
    idealAir, centreAir
  };
}

function compute(params: ParamValues): ModelOutput {
  const m = model(params);

  const issues = mergeIssues(
    validatePositive('turns', 'Number of turns', m.turns),
    validatePositive('length', 'Length of the solenoid', m.lengthCm),
    validateRange('current', 'Current in the winding', m.current, 0, 5)
  );
  if (m.lengthCm < 6 * m.radiusCm) {
    issues.push({
      field: 'length',
      severity: 'warning',
      message: `The solenoid is only ${(m.lengthCm / m.radiusCm).toFixed(1)} radii long, so it is not a "long" solenoid and B = µ₀nI is a poor approximation.`
    });
  }

  const points: { x: number; y: number }[] = [];
  for (let x = -45; x <= 45; x += 0.5) {
    points.push({ x, y: withCore(axialField(m.current, m.turns, m.lengthM, m.radiusM, x / 100), m.core.mu, m.core.bSat) * 1000 });
  }

  const deviation = m.ideal === 0 ? 0 : ((m.centre - m.ideal) / m.ideal) * 100;

  return {
    readouts: [
      ro('core', 'Core material', m.core.mu, '', 0, {
        text: m.core.label,
        sub: `μr = ${muText(m.core.mu)}`
      }),
      ro('sat', 'Core state', m.saturated ? 1 : 0, '', 0, {
        text: m.saturated ? 'SATURATED' : 'LINEAR',
        tone: m.saturated ? 'alert' : 'normal'
      }),
      ro('b', 'Field at the probe B', m.exact, 'T', 3, { sub: m.inside ? 'inside the winding' : 'outside the ends' }),
      ro('ideal', 'Ideal µ₀μr n I', m.ideal, 'T', 3),
      ro('centre', 'Field at the centre', m.centre, 'T', 3, { sub: `${deviation.toFixed(2)} % from ideal` }),
      ro('n', 'Turns per metre n', m.n, 'm⁻¹', 1),
      ro('ratio', 'B / B_centre', m.centre === 0 ? 0 : m.exact / m.centre, '—', 3, { tone: Math.abs(m.probeCm) > m.lengthCm / 2 ? 'dim' : 'normal' }),
      ro('aspect', 'Length / radius', m.radiusCm > 0 ? m.lengthCm / m.radiusCm : 0, '—', 1, { tone: m.lengthCm < 6 * m.radiusCm ? 'alert' : 'normal' })
    ],
    graph: singleSeriesGraph({
      title: 'Axial magnetic field along the solenoid',
      xLabel: 'x from the centre (cm)',
      yLabel: 'B (mT)',
      seriesLabel: 'exact axial field',
      color: '#7dd3fc',
      points,
      live: { x: m.probeCm, y: m.exact * 1000 },
      guides: [
        { axis: 'y', value: m.ideal * 1000, label: m.core.value === 'air' ? 'µ₀nI' : 'µ₀µrnI', color: '#ffc65c' },
        { axis: 'x', value: -m.lengthCm / 2, label: 'end', color: '#9db5a6' },
        { axis: 'x', value: m.lengthCm / 2, label: 'end', color: '#9db5a6' }
      ]
    }),
    issues,
    description: `A solenoid ${m.lengthCm.toFixed(1)} centimetre long and ${m.radiusCm.toFixed(1)} centimetre in radius carries ${m.current.toFixed(2)} ampere through ${m.turns.toFixed(0)} turns, ${m.core.value === 'air' ? 'with an air core' : `wound on a core of ${m.core.label.toLowerCase()}`}. The probe sits ${m.probeCm.toFixed(1)} centimetre from the centre, ${m.inside ? 'inside' : 'outside'} the winding.`,
    result: `With n = N/L = ${m.n.toFixed(1)} turns per metre the ideal field is µ₀µr n I = ${formatQuantity(m.ideal, 'T', 3)}. The exact sum over the turns gives ${formatQuantity(m.centre, 'T', 3)} at the centre — ${deviation.toFixed(2)}% away — and ${formatQuantity(m.exact, 'T', 3)} at the probe.${m.saturated ? ` The core is saturated, so raising the current no longer raises the field.` : ''}`
  };
}

function Stage({ params, set, control }: StageApi) {
  const m = model(params);
  const scale = 640 / 90; // pixels per centimetre across the ±45 cm sweep
  const centreX = 410;
  const axisY = 236;
  const TABLE = 322;
  const halfPx = (m.lengthCm / 2) * scale;
  const probeX = centreX + m.probeCm * scale;
  const radiusPx = Math.max(m.radiusCm * scale, 6);
  const live = m.current > 0.01;

  return (
    <svg viewBox="0 0 820 470" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <rect x={0} y={0} width={820} height={470} fill="var(--board)" />
      <rect x={0} y={TABLE} width={820} height={160} fill="url(#lab-bench)" />
      <rect x={0} y={TABLE} width={820} height={3} fill="#889f94" opacity={0.6} />
      {/* Wooden cradles carrying the former. */}
      {[-1, 1].map((sd) => (
        <g key={`st${sd}`}>
          <ellipse cx={centreX + sd * (halfPx - 20)} cy={TABLE + 8} rx={30} ry={5} fill="#000" opacity={0.5} filter="url(#lab-soft)" />
          <path d={`M${centreX + sd * (halfPx - 20) - 26} ${TABLE + 3} L${centreX + sd * (halfPx - 20) - 14} ${axisY + radiusPx + 4} L${centreX + sd * (halfPx - 20) + 14} ${axisY + radiusPx + 4} L${centreX + sd * (halfPx - 20) + 26} ${TABLE + 3} Z`} fill="url(#lab-wood)" stroke="#2b1a0c" />
        </g>
      ))}
      <text x={410} y={38} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={600} fill="#eef4f1">
        Solenoid · N = {m.turns.toFixed(0)} · L = {m.lengthCm.toFixed(1)} cm · I = {m.current.toFixed(2)} A · core: {m.core.label.toLowerCase()}
      </text>

      <line x1={40} y1={axisY} x2={780} y2={axisY} className="dim-line" />
      {/* The core: a slug of the chosen material sitting inside the winding, its ends
          showing just past the coil. Air draws nothing. */}
      {m.core.value !== 'air' ? (
        <g className="solenoid-core">
          <rect
            x={centreX - halfPx - 7}
            y={axisY - radiusPx * 0.58}
            width={halfPx * 2 + 14}
            height={radiusPx * 1.16}
            rx={radiusPx * 0.24}
            fill={m.core.color}
            stroke={m.core.edge}
            strokeWidth={1.4}
          />
          {/* Sheen along the top, shadow along the bottom: the rod reads as a cylinder. */}
          <rect
            x={centreX - halfPx + 6}
            y={axisY - radiusPx * 0.46}
            width={halfPx * 2 - 12}
            height={radiusPx * 0.2}
            rx={radiusPx * 0.1}
            fill="#fff"
            opacity={0.34}
          />
          <rect
            x={centreX - halfPx + 6}
            y={axisY + radiusPx * 0.26}
            width={halfPx * 2 - 12}
            height={radiusPx * 0.18}
            rx={radiusPx * 0.09}
            fill="#000"
            opacity={0.22}
          />
          {/* The flat end faces of the slug, seen a little off axis. */}
          {[-1, 1].map((sd) => (
            <ellipse
              key={`ce${sd}`}
              cx={centreX + sd * (halfPx + 7)}
              cy={axisY}
              rx={3.4}
              ry={radiusPx * 0.58}
              fill={m.core.edge}
            />
          ))}
        </g>
      ) : null}
      <SolenoidSvg
        x={centreX - halfPx}
        y={axisY}
        length={halfPx * 2}
        radius={radiusPx}
        turns={Math.round(m.lengthCm / 1.6)}
        live={live}
      />

      {/* Return lines: the field closes outside the winding and is much weaker there. */}
      {live
        ? [1, 2].flatMap((k) => [-1, 1].map((sd) => (
            <path
              key={`ret${k}${sd}`}
              d={`M${centreX + halfPx + 8} ${axisY + sd * 4} C${centreX + halfPx + 70 * k} ${axisY + sd * 62 * k} ${centreX - halfPx - 70 * k} ${axisY + sd * 62 * k} ${centreX - halfPx - 8} ${axisY + sd * 4}`}
              fill="none" stroke="#7dd3fc" strokeWidth={1.2} strokeDasharray="4 4" opacity={0.4 / k + 0.15}
            />
          )))
        : null}

      {/* Field lines inside the winding, spaced by the strength of the field. */}
      {live
        ? [-0.55, -0.25, 0, 0.25, 0.55].map((f) => (
            <line
              key={f}
              x1={centreX - halfPx + 6}
              y1={axisY + f * radiusPx * 1.5}
              x2={centreX + halfPx - 6}
              y2={axisY + f * radiusPx * 1.5}
              stroke="#7dd3fc"
              strokeWidth={1.2}
              opacity={0.25 + 0.55 * Math.min(1, m.centre / 0.02)}
              markerEnd="url(#ray-head-cool)"
            />
          ))
        : null}

      {/* Hall probe. */}
      <g transform={`translate(${probeX} ${axisY})`}>
        <line x1={0} y1={-radiusPx - 46} x2={0} y2={0} stroke="#ffc65c" strokeWidth={1.6} />
        <rect x={-11} y={-radiusPx - 62} width={22} height={18} rx={3} fill="#1c372a" stroke="#ffc65c" strokeWidth={1.2} />
        <circle r={3.4} fill="#ffc65c" className="stage-pin" />
        <text y={-radiusPx - 68} textAnchor="middle" style={{ fontSize: 12 }} fill="#ffc65c">
          Hall probe
        </text>
      </g>
      <text x={probeX} y={TABLE + 34} textAnchor="middle" style={{ fontSize: 13 }} fill="#ffc65c" fontFamily="ui-monospace, monospace">
        x = {m.probeCm.toFixed(1)} cm · B = {formatQuantity(m.exact, 'T', 3)}
      </text>

      {/* End markers. */}
      {[-1, 1].map((s) => (
        <line key={s} x1={centreX + s * halfPx} y1={axisY - radiusPx - 12} x2={centreX + s * halfPx} y2={axisY + radiusPx + 12} stroke="#9db5a6" strokeWidth={1} strokeDasharray="3 3" />
      ))}

      <text x={410} y={452} textAnchor="middle" style={{ fontSize: 13 }} fill="#cfe0d5">
        B = µ₀µr n I = {formatQuantity(m.ideal, 'T', 3)} · exact centre {formatQuantity(m.centre, 'T', 3)} · n = {m.n.toFixed(0)} m⁻¹ · μr = {muText(m.core.mu)}
      </text>

      <Knob spec={control('current', 'slider')} params={params} onChange={set} x={110} y={92} radius={19} label="Current in the winding — turn the dial" />
      <Knob spec={control('turns', 'slider')} params={params} onChange={set} x={240} y={92} radius={19} label="Number of turns — turn the dial" />
      <Knob spec={control('length', 'slider')} params={params} onChange={set} x={580} y={92} radius={19} label="Length of the solenoid — turn the dial" />
      <Knob spec={control('radius', 'slider')} params={params} onChange={set} x={710} y={92} radius={19} label="Radius of the solenoid — turn the dial" />
      {/* The probe is the control: drag it along the axis. */}
      <DragX
        spec={control('probe', 'slider')}
        params={params}
        onChange={set}
        x={centreX - 45 * scale}
        y={TABLE + 62}
        length={90 * scale}
        mapping={{ toValue: (dx) => dx / scale, invert: (x) => centreX + x * scale }}
        label="Hall probe — drag it along the axis of the solenoid"
      />
    </svg>
  );
}

export default function SolenoidFieldExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const m = model(params);
        return (
          <>
            <ViewPill label="B" {...quantityParts(m.exact, 'T', 3)} />
            <ViewPill label="n" value={m.n.toFixed(0)} unit="m⁻¹" />
          </>
        );
      }}
      notebook={({ params: p }) => {
        const m = model(p);
        return {
          title: 'Observation table — axial field against probe position',
          columns: [
            col('i', 'I', 'A', 2),
            col('x', 'x', 'cm', 1),
            col('mu', 'μr', '—'),
            col('b', 'B', 'mT', 4),
            col('ratio', 'B/B₀', '—', 3, true)
          ],
          capture: () => ({ i: m.current, x: m.probeCm, mu: muText(m.core.mu), b: m.exact * 1000, ratio: 0 }),
          derive: (row) => ({ ...row, ratio: m.centre === 0 ? Number.NaN : Number(row.b) / (m.centre * 1000) }),
          comparison: {
            label: 'central field',
            unit: 'mT',
            experimental: m.centre * 1000,
            theoretical: m.ideal * 1000,
            precision: 4
          },
          captureHint: 'Step the probe along the axis and record the field at each position.'
        };
      }}
    />
  );
}

export { definition, education };
