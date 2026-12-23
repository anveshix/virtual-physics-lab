import type { EducationPack, ExperimentDefinition, ParamValues } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs } from '@/components/shell/Viewport';
import { BatteryCell, Switch } from '@/components/instruments/Instruments';
import { forceOnWire } from '@/physics-engine/magnetism';
import { CONSTANTS } from '@/physics-engine/constants';
import { degToRad } from '@/physics-engine/units';
import { formatQuantity, spokenQuantity, formatNumber } from '@/utils/format';
import { num, ro } from './_shared';
import { StageSwitch, type StageApi } from '@/components/controls/StageKit';

import { meta } from './force-on-wire.meta';

export { meta };

const definition: ExperimentDefinition = {
  id: meta.id, slug: meta.slug, title: meta.title, shortTitle: meta.shortTitle, aim: meta.aim,
  unit: meta.unit, chapter: meta.chapter, kind: meta.kind, difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle, accent: '#45d68b',
  controls: [
    { kind: 'slider', key: 'current', label: 'Current in the wire', symbol: 'I', unit: 'A', min: 0, max: 10, step: 0.1, initial: 3, precision: 1 },
    { kind: 'slider', key: 'b', label: 'Magnetic field', symbol: 'B', unit: 'T', min: 0, max: 1.5, step: 0.01, initial: 0.4, precision: 2 },
    { kind: 'slider', key: 'length', label: 'Length of wire in the field', symbol: 'L', unit: 'cm', min: 1, max: 30, step: 0.5, initial: 10, precision: 1 },
    { kind: 'slider', key: 'angle', label: 'Angle between wire and field', symbol: '\\theta', unit: '°', min: 0, max: 180, step: 1, initial: 90 },
    { kind: 'toggle', key: 'reverse', label: 'Reverse the current', initial: false, hint: 'Flips the direction of the force' }
  ],
  defaults: { current: 3, b: 0.4, length: 10, angle: 90, reverse: false }
};

const education: EducationPack = {
  theory: [
    'A conductor carrying current contains moving charges. Each charge experiences the magnetic part of the Lorentz force, and the sum of these forces appears as a force on the wire itself.',
    'The magnitude of the force is F = BIL sin θ, where θ is the angle between the wire and the field. The force is greatest when the wire is perpendicular to the field and zero when it is parallel.',
    'The direction is given by Fleming\u2019s left-hand rule: the first finger points along the field, the second along the current, and the thumb then shows the direction of the force. Reversing either the current or the field reverses the force.'
  ],
  formulas: [
    { tex: '\\vec{F} = I \\vec{L} \\times \\vec{B}', caption: 'Vector form.' },
    { tex: 'F = BIL \\sin\\theta', caption: 'Magnitude.' },
    { tex: 'F = qvB\\sin\\theta', caption: 'Force on the individual charge carriers.' }
  ],
  variables: [
    { symbol: 'F', name: 'Force on the wire', unit: 'N' },
    { symbol: 'B', name: 'Magnetic flux density', unit: 'T' },
    { symbol: 'I', name: 'Current', unit: 'A' },
    { symbol: 'L', name: 'Length of wire in the field', unit: 'm' },
    { symbol: '\\theta', name: 'Angle between wire and field', unit: '°' }
  ],
  procedure: [
    'Set the field strength and the length of wire inside the field.',
    'Increase the current and note how the force grows in proportion.',
    'Rotate the wire and observe that the force varies as sin θ, becoming zero when the wire is parallel to the field.',
    'Reverse the current and confirm that the force reverses direction.'
  ],
  precautions: ['The wire heats up at high current, which changes its resistance.', 'The field of the magnet is not perfectly uniform, so the effective length differs slightly from the geometric length.', 'Keep the leads away from the field so that only the test conductor is acted on.'],
  tips: ['Set θ = 30° and check that the force is exactly half of the value at θ = 90°.'],
  viva: [
    { q: 'State Fleming\u2019s left-hand rule.', a: 'With the thumb, first finger and second finger of the left hand mutually perpendicular, the first finger gives the field, the second the current and the thumb the force.' },
    { q: 'When is the force zero?', a: 'When the wire is parallel or antiparallel to the field, because sin θ is then zero.' },
    { q: 'Why does the wire experience a force at all?', a: 'Because the moving charge carriers inside it each experience the magnetic Lorentz force.' },
    { q: 'What is this effect used for?', a: 'Electric motors, moving-coil meters and loudspeakers.' },
    { q: 'Does the force depend on the sign of the charge carriers?', a: 'No. Reversing the carrier sign also reverses their drift direction, so the force on the wire is unchanged.' }
  ],
  resultTemplate: 'The force on the conductor is F = BIL sin θ and varies linearly with current and as sin θ with orientation.'
};

function compute(params: ParamValues): ModelOutput {
  const current = num(params, 'current', 3);
  const b = num(params, 'b', 0.4);
  const length = num(params, 'length', 10) / 100;
  const angle = num(params, 'angle', 90);
  const reverse = Boolean(params.reverse);
  const force = forceOnWire(b, current, length, angle);
  const drift = current / (CONSTANTS.E_CHARGE * 8.5e28 * 1e-6);
  const points: { x: number; y: number }[] = [];
  for (let a = 0; a <= 180; a += 2) points.push({ x: a, y: forceOnWire(b, current, length, a) * 1000 });
  // Free electrons inside the length of wire that is in the field (n = 8.5e28 m⁻³ for copper).
  const carriers = 8.5e28 * 1e-6 * (length / 100);

  return {
    readouts: [
      ro('f', 'Force on the wire', force, 'N', 5, { tone: reverse ? 'neg' : 'normal' }),
      ro('fmax', 'Maximum force (θ = 90°)', forceOnWire(b, current, length, 90), 'N', 5),
      ro('b', 'Field', b, 'T', 3),
      ro('i', 'Current', reverse ? -current : current, 'A', 2),
      ro('l', 'Length in field', length, 'm', 3),
      ro('sin', 'sin θ', Math.abs(Math.sin(degToRad(angle))), '\u2014', 3),
      ro('vd', 'Drift speed of electrons', drift, 'm/s', 6, { sub: `${(drift * 1000).toFixed(3)} mm/s` }),
      ro('q', 'Free electrons in the wire', carriers, '', 0, { text: formatNumber(carriers, 3), sub: 'n = 8.5 × 10²⁸ m⁻³, A = 1 mm²' })
    ],
    graph: {
      title: 'Force against the angle between wire and field',
      xLabel: 'θ (°)', yLabel: 'F (mN)',
      series: [{ key: 'f', label: 'F', color: '#45d68b', points }]
    },
    live: { x: angle, y: force * 1000 },
    description: `A ${length * 100} cm wire carrying ${current.toFixed(1)} ampere at ${angle.toFixed(0)}° to a ${b.toFixed(2)} tesla field experiences a force of ${spokenQuantity(force, 'newton', 3)}${reverse ? ' in the reversed direction' : ''}.`,
    result: `F = BIL sin \u03b8 = ${b.toFixed(2)} \u00d7 ${current.toFixed(1)} \u00d7 ${length.toFixed(3)} \u00d7 ${Math.abs(Math.sin(degToRad(angle))).toFixed(3)} = ${formatQuantity(force, 'N', 4)}, directed ${reverse ? 'opposite to' : 'along'} Fleming\u2019s left-hand thumb.`
  };
}

function Stage({ params, set, control }: StageApi) {
  const current = num(params, 'current', 3);
  const b = num(params, 'b', 0.4);
  const length = num(params, 'length', 10) / 100;
  const angle = num(params, 'angle', 90);
  const reverse = Boolean(params.reverse);
  const force = forceOnWire(b, current, length, angle);
  const half = Math.min(length * 100 * 4, 125); // 8 px per cm of wire, kept inside the panel
  const rad = degToRad(angle);
  const dx = half * Math.cos(rad);
  const dy = half * Math.sin(rad);
  const arrow = 45 + Math.min(force * 260, 60);
  const dir = reverse ? -1 : 1;
  const cx = 400;
  const cy = 200;
  const green = reverse ? '#ff7a90' : '#45d68b';

  return (
    <svg viewBox="0 0 800 460" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <rect x={0} y={0} width={800} height={460} fill="var(--board)" />
      <rect x={0} y={352} width={800} height={110} fill="url(#lab-bench)" />
      <rect x={0} y={352} width={800} height={3} fill="#889f94" opacity={0.6} />
      <rect x={120} y={60} width={560} height={280} rx={10} fill="#0b1c14" stroke="#1b3b2c" />
      {/* Pole pieces: iron blocks on a yoke, the facing surfaces tinted by polarity. */}
      <ellipse cx={400} cy={348} rx={350} ry={9} fill="#000" opacity={0.5} filter="url(#lab-soft)" />
      <rect x={50} y={84} width={72} height={232} rx={6} fill="url(#lab-metal-h)" stroke="#070d0a" />
      <rect x={678} y={84} width={72} height={232} rx={6} fill="url(#lab-metal-h)" stroke="#070d0a" />
      <rect x={92} y={92} width={26} height={216} rx={3} fill="url(#lab-north)" />
      <rect x={682} y={92} width={26} height={216} rx={3} fill="url(#lab-south)" />
      <text x={105} y={208} textAnchor="middle" style={{ fontSize: 30 }} fontWeight={800} fill="#fff" stroke="#2a0b10" strokeWidth={2} paintOrder="stroke">N</text>
      <text x={695} y={208} textAnchor="middle" style={{ fontSize: 30 }} fontWeight={800} fill="#fff" stroke="#0b3220" strokeWidth={2} paintOrder="stroke">S</text>
      {Array.from({ length: 7 }, (_, i) => (
        <line key={i} x1={128} y1={92 + i * 36} x2={672} y2={92 + i * 36} stroke="#7dd3fc" strokeWidth={1.5} markerEnd="url(#ray-head-cool)" opacity={0.5} />
      ))}
      {/* Key: the three vectors Fleming's left-hand rule relates. */}
      <g fontSize={14} fontWeight={600}>
        <text x={140} y={84} fill="#7dd3fc">B  (N → S)  {b.toFixed(2)} T</text>
        <text x={330} y={84} fill={green}>I  {(reverse ? -current : current).toFixed(1)} A</text>
        <text x={430} y={84} fill="#ff7a90">F  ⟂ to both</text>
        <text x={560} y={84} fill="#d6e3dd">θ = {angle.toFixed(0)}° · L = {(length * 100).toFixed(0)} cm</text>
      </g>
      {/* The wire, with leads down to the supply. */}
      <line x1={cx - dx} y1={cy - dy} x2={300} y2={345} stroke="#798c83" strokeWidth={1.6} />
      <line x1={cx + dx} y1={cy + dy} x2={500} y2={345} stroke="#798c83" strokeWidth={1.6} />
      <line x1={cx - dx} y1={cy - dy} x2={cx + dx} y2={cy + dy} stroke="#7a4417" strokeWidth={10} strokeLinecap="round" />
      <line x1={cx - dx} y1={cy - dy} x2={cx + dx} y2={cy + dy} stroke="#e29a52" strokeWidth={7} strokeLinecap="round" />
      <line x1={cx - dx} y1={cy - dy - 2} x2={cx + dx} y2={cy + dy - 2} stroke="#ffe0b8" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
      <circle cx={cx - dx} cy={cy - dy} r={6} fill="url(#lab-brass)" stroke="#6f5320" />
      <circle cx={cx + dx} cy={cy + dy} r={6} fill="url(#lab-brass)" stroke="#6f5320" />
      {current > 0 ? (
        <g>
          <line
            x1={reverse ? cx + dx * 0.7 : cx - dx * 0.7} y1={reverse ? cy + dy * 0.7 : cy - dy * 0.7}
            x2={reverse ? cx - dx * 0.7 : cx + dx * 0.7} y2={reverse ? cy - dy * 0.7 : cy + dy * 0.7}
            stroke={green} strokeWidth={2.4} strokeDasharray="7 5" markerEnd="url(#ray-head-warm)"
          />
        </g>
      ) : null}
      {force > 1e-9 ? (
        <g transform={`translate(${cx} ${cy})`}>
          {/* Out of (or into) the page, drawn obliquely as in a textbook figure. */}
          <line x1={0} y1={0} x2={-0.7 * dir * arrow} y2={0.7 * dir * arrow} stroke="#ff7a90" strokeWidth={4} markerEnd="url(#ray-head-warm)" />
          <text x={-0.7 * dir * arrow + (dir > 0 ? -10 : 10)} y={0.7 * dir * arrow + (dir > 0 ? 18 : -8)} textAnchor={dir > 0 ? 'end' : 'start'} stroke="#0b1c14" strokeWidth={3} paintOrder="stroke" fontSize={13} fontWeight={600} fill="#ff97a4" fontFamily="ui-monospace, monospace">
            F = {formatQuantity(force, 'N', 3)} {dir > 0 ? '(out of page)' : '(into page)'}
          </text>
        </g>
      ) : (
        <text x={cx} y={260} textAnchor="middle" style={{ fontSize: 13 }} fill="#c3d6ca">no force — wire parallel to the field</text>
      )}
      <g transform="translate(0 395)">
        <polyline points="300,-50 300,0 320,0" fill="none" className={current > 0 ? 'lead lead-live' : 'lead'} />
        <BatteryCell x={350} y={0} emf={current} live={current > 0} />
        <line x1={380} y1={0} x2={444} y2={0} className={current > 0 ? 'lead lead-live' : 'lead'} />
        <Switch x={470} y={0} closed={current > 0} live={current > 0} label="K" />
        <polyline points="496,0 500,0 500,-50" fill="none" className={current > 0 ? 'lead lead-live' : 'lead'} />
      </g>
      <text x={400} y={452} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#cbdad2">
        Fleming’s left-hand rule · F = BIL sin θ
      </text>
      {/* The commutator switch that reverses the current through the wire. */}
      <StageSwitch
        spec={control('reverse', 'toggle')} states={{ on: 'REVERSED', off: 'NORMAL' }}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={640}
        y={395}
        label="Reverse the current"
      />
        </svg>
  );
}

export default function ForceOnWireExperiment() {
  return (
    <PhysicsExperiment
      definition={definition} education={education} compute={compute}
      renderStage={(api) => <Stage {...api} />}
      notebook={({ params: p }) => {
        const current = num(p, 'current', 3);
        const b = num(p, 'b', 0.4);
        const length = num(p, 'length', 10) / 100;
        const angle = num(p, 'angle', 90);
        return {
          title: 'Observation table — force on a current-carrying wire',
          graph: { x: 'i', y: 'f', slope: 'BL sin θ' },
          columns: [
            { key: 'i', label: 'I', unit: 'A', precision: 2 },
            { key: 'b', label: 'B', unit: 'T', precision: 3 },
            { key: 'l', label: 'L', unit: 'm', precision: 3 },
            { key: 'a', label: 'θ', unit: '°', precision: 0 },
            { key: 'f', label: 'F', unit: 'mN', precision: 3, derived: true }
          ],
          capture: () => ({ i: current, b, l: length, a: angle, f: 0 }),
          derive: (row) => ({ ...row, f: forceOnWire(Number(row.b), Number(row.i), Number(row.l), Number(row.a)) * 1000 })
        };
      }}
    />
  );
}

/**
 * Exported for the NCERT alignment audit, which reads the write-up and the
 * control list without mounting the apparatus.
 */
export { definition, education };
