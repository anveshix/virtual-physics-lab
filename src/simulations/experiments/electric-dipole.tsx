import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { Ray } from '@/components/instruments/Instruments';
import { CONSTANTS } from '@/physics-engine/constants';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { formatQuantity, spokenQuantity, quantityParts } from '@/utils/format';
import { col, num, ro, str } from './_shared';
import { DragX, Knob, StageSegmented, type StageApi } from '@/components/controls/StageKit';

import { meta } from './electric-dipole.meta';

export { meta };

const K = CONSTANTS.K_E;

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
      key: 'q',
      label: 'Charge ±q',
      symbol: 'q',
      unit: 'nC',
      min: 1,
      max: 20,
      step: 0.5,
      initial: 5,
      precision: 1,
      hint: 'Equal and opposite charges, +q and −q',
      stage: { x: 710, y: 420, length: 0 }
    },
    {
      kind: 'slider',
      key: 'l',
      label: 'Separation 2a of the charges',
      symbol: '2a',
      unit: 'cm',
      min: 2,
      max: 12,
      step: 0.5,
      initial: 8,
      precision: 1,
      hint: 'Dipole moment p = q × 2a'
    },
    {
      kind: 'slider',
      key: 'r',
      label: 'Probe distance r',
      symbol: 'r',
      unit: 'cm',
      min: 8,
      max: 40,
      step: 0.5,
      initial: 25,
      precision: 1,
      hint: 'Keep r much larger than a for the short-dipole result',
      stage: { x: 280, y: 438, length: 240 }
    },
    {
      kind: 'segmented',
      key: 'line',
      label: 'Probe on the',
      initial: 'axial',
      options: [
        { value: 'axial', label: 'Axial' },
        { value: 'equatorial', label: 'Equator' }
      ],
      stage: { x: 190, y: 440, length: 0 }
    },
    {
      kind: 'slider',
      key: 'theta',
      label: 'Angle θ to the field',
      symbol: '\\theta',
      unit: '°',
      min: 0,
      max: 180,
      step: 1,
      initial: 40,
      precision: 0,
      hint: 'The dipole turns until p lines up with E (θ = 0)',
      stage: { x: 90, y: 420, length: 0 }
    },
    {
      kind: 'slider',
      key: 'E',
      label: 'Uniform external field E',
      symbol: 'E',
      unit: 'kN/C',
      min: 1,
      max: 20,
      step: 0.5,
      initial: 5,
      precision: 1,
      hint: 'Set by the voltage across the two large plates'
    }
  ],
  defaults: { q: 5, l: 8, r: 25, line: 'axial', theta: 40, E: 5 }
};

const education: EducationPack = {
  theory: [
    'An electric dipole is a pair of equal and opposite charges +q and −q a small distance 2a apart. Its strength is the dipole moment p = q × 2a, a vector pointing from the negative charge to the positive one.',
    'Far from the dipole the field depends on p and on where you look. On the axial line it points along p and is twice as strong as on the equatorial line at the same distance; on the equatorial line it points opposite to p. Both fall off as 1/r³ — faster than the 1/r² of a single charge, because the two fields partly cancel.',
    'In a uniform field the net force on a dipole is zero, but the two forces form a couple: torque τ = p × E, of magnitude pE sin θ, turning p towards E. The potential energy U = −p·E is lowest when p is parallel to E (stable equilibrium) and highest when antiparallel (unstable).'
  ],
  formulas: [
    { tex: 'p = q \\times 2a', caption: 'Dipole moment, from negative to positive charge.' },
    { tex: 'E_{axial} = \\frac{1}{4\\pi\\epsilon_0}\\frac{2pr}{(r^{2}-a^{2})^{2}} \\approx \\frac{1}{4\\pi\\epsilon_0}\\frac{2p}{r^{3}}', caption: 'On the axial line, along p.' },
    { tex: 'E_{eq} = \\frac{1}{4\\pi\\epsilon_0}\\frac{p}{(r^{2}+a^{2})^{3/2}} \\approx \\frac{1}{4\\pi\\epsilon_0}\\frac{p}{r^{3}}', caption: 'On the equatorial line, opposite to p.' },
    { tex: '\\tau = pE\\sin\\theta, \\qquad U = -pE\\cos\\theta', caption: 'Torque and potential energy in a uniform field.' }
  ],
  variables: [
    { symbol: 'p', name: 'Dipole moment', unit: 'C m', note: 'Points from −q to +q' },
    { symbol: 'q', name: 'Magnitude of each charge', unit: 'C', note: '1 nC = 10⁻⁹ C' },
    { symbol: '2a', name: 'Separation of the charges', unit: 'm', note: 'Centre to centre' },
    { symbol: 'r', name: 'Distance from the centre of the dipole', unit: 'm', note: 'Measured along the line of the probe' },
    { symbol: '\\tau', name: 'Torque on the dipole', unit: 'N m', note: 'Turns p towards E' },
    { symbol: 'U', name: 'Potential energy of the dipole', unit: 'J', note: 'Zero when p is perpendicular to E' }
  ],
  procedure: [
    'Set q = 5 nC, 2a = 8 cm and put the probe on the axial line at r = 25 cm; note the field.',
    'Switch the probe to the equator at the same r and confirm the field is half as large and reversed.',
    'Record the field at r = 15, 20, 25, 30 and 40 cm on each line, and check that E falls as 1/r³.',
    'Double the separation 2a (and then q) and confirm that the field follows p = q·2a.',
    'Set the external field and turn θ from 0° to 180°; read the torque and the potential energy.',
    'Find the angles at which the torque is largest and at which the energy is lowest and highest.'
  ],
  precautions: [
    'The 1/r³ formulas hold only when r is much larger than a; the model uses the exact expressions.',
    'Keep the sign convention: p points from −q to +q.',
    'Take θ as the angle between p and E, not between the rod and the plate.',
    'Do not confuse the axial result (2p/r³) with the equatorial result (p/r³).'
  ],
  sourcesOfError: [
    'Using the short-dipole approximation when r is not much larger than a.',
    'Stray charge on nearby objects distorting the external field.'
  ],
  tips: [
    'Halve r: the field grows eightfold on either line.',
    'At θ = 90° the torque is greatest, yet the potential energy is zero.'
  ],
  viva: [
    { q: 'What is an electric dipole and what is its dipole moment?', a: 'Two equal and opposite charges a small distance apart; p = q × 2a, directed from −q to +q.' },
    { q: 'Why does the dipole field fall as 1/r³ and not 1/r²?', a: 'The fields of +q and −q nearly cancel at large distances; only a small difference, proportional to 2a/r³, remains.' },
    { q: 'What is the net force on a dipole in a uniform field?', a: 'Zero — the forces on the two charges are equal and opposite. They give a torque pE sin θ.' },
    { q: 'At what orientation is the dipole in stable equilibrium?', a: 'When p is parallel to E (θ = 0), where U = −pE is a minimum.' },
    { q: 'How do the axial and equatorial fields compare?', a: 'At the same distance the axial field is twice the equatorial one, and the two point in opposite directions.' }
  ],
  resultTemplate:
    'The dipole field fell as 1/r³ on both lines, the axial value being twice the equatorial one, and the torque followed pE sin θ.'
};

/* ------------------------------------------------------------------- model */

interface Dipole {
  p: number;
  a: number;
  r: number;
  axial: boolean;
  eAxial: number;
  eEq: number;
  eProbe: number;
  torque: number;
  energy: number;
  extE: number;
  theta: number;
}

function dipole(params: ParamValues): Dipole {
  const q = num(params, 'q', 5) * 1e-9;
  const a = num(params, 'l', 8) / 200;
  const r = num(params, 'r', 25) / 100;
  const p = q * 2 * a;
  const axial = str(params, 'line', 'axial') === 'axial';
  const eAxial = (K * 2 * p * r) / (r * r - a * a) ** 2;
  const eEq = (K * p) / (r * r + a * a) ** 1.5;
  const extE = num(params, 'E', 5) * 1e3;
  const theta = (num(params, 'theta', 40) * Math.PI) / 180;
  return {
    p,
    a,
    r,
    axial,
    eAxial,
    eEq,
    eProbe: axial ? eAxial : eEq,
    torque: p * extE * Math.sin(theta),
    energy: -p * extE * Math.cos(theta),
    extE,
    theta
  };
}

function compute(params: ParamValues): ModelOutput {
  const d = dipole(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('q', 'Charge q', num(params, 'q', 5), 1, 20),
    validateRange('l', 'Separation', num(params, 'l', 8), 2, 12),
    validateRange('r', 'Distance', num(params, 'r', 25), 8, 40),
    validateRange('theta', 'Angle', num(params, 'theta', 40), 0, 180),
    validateRange('E', 'External field', num(params, 'E', 5), 1, 20)
  );
  if (d.r < 3 * d.a) {
    issues.push({ field: 'r', severity: 'warning', message: 'r is not much larger than a, so the short-dipole 1/r³ rule is only rough here.' });
  }

  const axialPts: { x: number; y: number }[] = [];
  const eqPts: { x: number; y: number }[] = [];
  for (let rc = 8; rc <= 40.0001; rc += 0.5) {
    const rm = rc / 100;
    axialPts.push({ x: rc, y: (K * 2 * d.p * rm) / (rm * rm - d.a * d.a) ** 2 });
    eqPts.push({ x: rc, y: (K * d.p) / (rm * rm + d.a * d.a) ** 1.5 });
  }

  return {
    issues,
    readouts: [
      ro('p', 'Dipole moment p', d.p, 'C m', 3),
      ro('eprobe', d.axial ? 'Field on the axial line' : 'Field on the equator', d.eProbe, 'N/C', 3, {
        sub: d.axial ? 'along p' : 'opposite to p'
      }),
      ro('ratio', 'E axial / E equatorial', d.eAxial / d.eEq, '×', 3, { sub: '→ 2 for r ≫ a' }),
      ro('tau', 'Torque τ', d.torque, 'N m', 3),
      ro('u', 'Potential energy U', d.energy, 'J', 3, { tone: d.energy < 0 ? 'neg' : 'normal' })
    ],
    graph: {
      title: 'Dipole field against distance',
      xLabel: 'r (cm)',
      yLabel: 'E (N/C)',
      series: [
        { key: 'axial', label: 'axial line', color: '#ffc65c', points: axialPts },
        { key: 'eq', label: 'equatorial line', color: '#7af0dc', points: eqPts }
      ],
      markers: [{ x: d.r * 100, y: d.eProbe, label: formatQuantity(d.eProbe, 'N/C', 3), color: '#ff9ed6' }],
      live: { x: d.r * 100, y: d.eProbe }
    },
    description: `A dipole of charges ${num(params, 'q', 5).toFixed(1)} nanocoulomb, ${num(params, 'l', 8).toFixed(1)} centimetres apart, has a dipole moment of ${spokenQuantity(d.p, 'coulomb metre', 3)}. At ${(d.r * 100).toFixed(1)} centimetres on the ${d.axial ? 'axial line' : 'equatorial line'} its field is ${spokenQuantity(d.eProbe, 'newton per coulomb', 3)}. In an external field of ${num(params, 'E', 5).toFixed(1)} kilonewton per coulomb at ${num(params, 'theta', 40).toFixed(0)} degrees the torque is ${spokenQuantity(d.torque, 'newton metre', 3)}.`,
    result: `p = ${formatQuantity(d.p, 'C m', 3)}; E(${d.axial ? 'axial' : 'equatorial'}, r = ${(d.r * 100).toFixed(1)} cm) = ${formatQuantity(d.eProbe, 'N/C', 3)}; at θ = ${num(params, 'theta', 40).toFixed(0)}° the torque is ${formatQuantity(d.torque, 'N m', 3)} and U = ${formatQuantity(d.energy, 'J', 3)}.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const CX = 400;
const CY = 232;
const PX = 4; // pixels per centimetre

function Stage({ params, set, control }: StageApi) {
  const d = dipole(params);
  const qNc = num(params, 'q', 5);
  const lCm = num(params, 'l', 8);
  const rCm = num(params, 'r', 25);
  const thDeg = num(params, 'theta', 40);
  const c = Math.cos(d.theta);
  const s = Math.sin(d.theta);
  const ax = { x: c, y: -s }; // p, drawn counter-clockwise from the field
  const pe = { x: s, y: c };
  const half = (lCm / 2) * PX;
  const plus = { x: CX + ax.x * half, y: CY + ax.y * half };
  const minus = { x: CX - ax.x * half, y: CY - ax.y * half };
  const dir = d.axial ? ax : pe;
  const probe = { x: CX + dir.x * rCm * PX, y: CY + dir.y * rCm * PX };
  // The field there: along p on the axis, against p on the equator.
  const fSign = d.axial ? 1 : -1;
  const fLen = Math.min(110, 20 + 22 * Math.log10(1 + d.eProbe));
  const arrowFrom = probe;
  const arrowTo = { x: probe.x + ax.x * fSign * fLen, y: probe.y + ax.y * fSign * fLen };
  const arcR = 46;
  const arcEnd = { x: CX + Math.cos(d.theta) * arcR, y: CY - Math.sin(d.theta) * arcR };
  const labelAt = { x: CX + Math.cos(d.theta / 2) * (arcR + 15), y: CY - Math.sin(d.theta / 2) * (arcR + 15) + 4 };
  // The couple turns p towards E: a short curved arrow on the far side of the pivot.
  const tq = Math.min(thDeg, 50);
  const tr = 74;
  const t0 = (thDeg * Math.PI) / 180;
  const t1 = ((thDeg - tq) * Math.PI) / 180;
  const tp0 = { x: CX + Math.cos(t0) * tr, y: CY - Math.sin(t0) * tr };
  const tp1 = { x: CX + Math.cos(t1) * tr, y: CY - Math.sin(t1) * tr };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <rect x={0} y={0} width={W} height={H} fill="var(--board)" />
      <rect x={0} y={396} width={W} height={H - 396} fill="url(#lab-bench)" />
      <rect x={0} y={396} width={W} height={3} fill="#889f94" opacity={0.6} />

      {/* two large plates that make the uniform field */}
      {[
        { x: 74, c: '#ff6b7d', sign: '+' },
        { x: 726, c: '#5aa9ff', sign: '−' }
      ].map((pl) => (
        <g key={pl.x}>
          <ellipse cx={pl.x} cy={398} rx={34} ry={7} fill="#000" opacity={0.5} filter="url(#lab-soft)" />
          <rect x={pl.x - 22} y={386} width={44} height={12} rx={4} fill="url(#lab-ebonite)" stroke="#070d0a" />
          <rect x={pl.x - 6} y={96} width={12} height={292} rx={3} fill="url(#lab-metal)" stroke="#414f48" />
          <rect x={pl.x - 6} y={96} width={3} height={292} fill="#fff" opacity={0.35} />
          <circle cx={pl.x} cy={86} r={11} fill={pl.c} opacity={0.9} stroke="#061a11" />
          <text x={pl.x} y={91} textAnchor="middle" style={{ fontSize: 16 }} fontWeight={800} fill="#fff">{pl.sign}</text>
        </g>
      ))}
      {[120, 172, 224, 276, 328, 372].map((y) => (
        <Ray key={y} from={{ x: 100, y }} to={{ x: 700, y }} color="#ffd257" markerId="ray-head-warm" width={1.3} dashed />
      ))}
      <text x={400} y={116} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace" opacity={0.9}>
        uniform E = {num(params, 'E', 5).toFixed(1)} kN/C →
      </text>

      {/* dipole axis, pivot and rod */}
      <line x1={CX - ax.x * 170} y1={CY - ax.y * 170} x2={CX + ax.x * 170} y2={CY + ax.y * 170} stroke="#8fae9e" strokeDasharray="5 5" />
      <line x1={CX - pe.x * 170} y1={CY - pe.y * 170} x2={CX + pe.x * 170} y2={CY + pe.y * 170} stroke="#8fae9e" strokeDasharray="2 6" />
      <ellipse cx={CX} cy={CY + 8} rx={22} ry={5} fill="#000" opacity={0.4} filter="url(#lab-soft)" />
      <rect x={CX - 3} y={CY} width={6} height={156} fill="url(#lab-metal-h)" stroke="#414f48" />
      <line x1={minus.x} y1={minus.y} x2={plus.x} y2={plus.y} stroke="#e8d9b0" strokeWidth={7} strokeLinecap="round" />
      <line x1={minus.x} y1={minus.y} x2={plus.x} y2={plus.y} stroke="#8a7a4e" strokeWidth={1.2} strokeLinecap="round" />
      <circle cx={CX} cy={CY} r={7} fill="url(#lab-brass)" stroke="#6f5320" />
      {[
        { p: plus, q: 1 },
        { p: minus, q: -1 }
      ].map((e) => (
        <g key={e.q}>
          <circle cx={e.p.x} cy={e.p.y} r={15} fill={e.q > 0 ? '#ff6b7d' : '#5aa9ff'} opacity={0.16} />
          <circle cx={e.p.x} cy={e.p.y} r={11} fill={e.q > 0 ? 'url(#lab-sphere-pos)' : 'url(#lab-sphere-neg)'} stroke={e.q > 0 ? '#5a0e1a' : '#0e2a5c'} />
          <ellipse cx={e.p.x - 3.5} cy={e.p.y - 4.5} rx={4} ry={2.2} fill="#fff" opacity={0.55} />
          <text x={e.p.x} y={e.p.y + 4.5} textAnchor="middle" style={{ fontSize: 14 }} fontWeight={800} fill="#fff">{e.q > 0 ? '+' : '−'}</text>
        </g>
      ))}
      {/* p arrow */}
      <Ray from={{ x: CX - ax.x * 4, y: CY - ax.y * 4 }} to={{ x: CX + ax.x * 62, y: CY + ax.y * 62 }} color="#7af0dc" markerId="ray-head-cool" width={2.6} />
      <text x={CX + ax.x * 40 + pe.x * 14} y={CY + ax.y * 40 + pe.y * 14 + 4} textAnchor="middle" paintOrder="stroke" stroke="var(--board)" strokeWidth={4} style={{ fontSize: 13 }} fontWeight={700} fill="#7fe0ff">p</text>

      {/* angle θ and the restoring couple */}
      {thDeg > 2 ? (
        <>
          <path d={`M ${CX + arcR} ${CY} A ${arcR} ${arcR} 0 0 0 ${arcEnd.x.toFixed(1)} ${arcEnd.y.toFixed(1)}`} fill="none" stroke="#ffd991" strokeWidth={1.6} />
          <text x={labelAt.x} y={labelAt.y} textAnchor="middle" paintOrder="stroke" stroke="var(--board)" strokeWidth={4} style={{ fontSize: 13 }} fontWeight={700} fill="#ffd991">θ</text>
          <path d={`M ${tp0.x.toFixed(1)} ${tp0.y.toFixed(1)} A ${tr} ${tr} 0 0 1 ${tp1.x.toFixed(1)} ${tp1.y.toFixed(1)}`} fill="none" stroke="#ff9ed6" strokeWidth={2.6} markerEnd="url(#ray-head-warm)" />
        </>
      ) : null}

      {/* the probe: a brass ball on a stand, with the field vector it measures */}
      <circle cx={probe.x} cy={probe.y} r={7} fill="url(#lab-brass)" stroke="#6f5320" />
      <Ray from={arrowFrom} to={arrowTo} color="#ffc65c" markerId="ray-head-warm" width={3.2} />
      <text x={probe.x + 14} y={probe.y + 22} style={{ fontSize: 12.5 }} fontWeight={650} fill="#ffd991" fontFamily="ui-monospace, monospace" paintOrder="stroke" stroke="var(--board)" strokeWidth={4}>
        E = {formatQuantity(d.eProbe, 'N/C', 3)}
      </text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 16 }} fontWeight={650} fill="#eef4f1">
        p = {formatQuantity(d.p, 'C m', 3)} · τ = {formatQuantity(d.torque, 'N m', 3)} · U = {formatQuantity(d.energy, 'J', 3)}
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
        q = ±{qNc.toFixed(1)} nC · 2a = {lCm.toFixed(1)} cm · r = {rCm.toFixed(1)} cm
      </text>

      <StageSegmented
        spec={control('line', 'segmented')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={190}
        y={440}
        segmentWidth={66}
      />
      <Knob
        spec={control('theta', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={90}
        y={420}
        radius={18}
        label="Angle θ between p and the field"
      />
      <DragX
        spec={control('r', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={280}
        y={438}
        length={240}
        mapping={{ toValue: (dx) => (dx / 240) * 32, invert: (r) => 280 + ((r - 8) / 32) * 240 }}
        label="Distance r of the probe"
      />
      <Knob
        spec={control('q', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={710}
        y={420}
        radius={18}
        label="Charge q of each end"
      />
    </svg>
  );
}

export default function ElectricDipoleExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = dipole(params);
        return (
          <>
            <ViewPill label="E probe" {...quantityParts(d.eProbe, 'N/C', 3)} />
            <ViewPill label="τ" {...quantityParts(d.torque, 'N m', 3)} />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = dipole(p);
        const moment = (row: Record<string, number | string>) => {
          const r = Number(row.r) / 100;
          const a = Number(row.l) / 200;
          const e = Number(row.e);
          if (!(e > 0)) return Number.NaN;
          return Number(row.mode) === 1
            ? (e * (r * r - a * a) ** 2) / (2 * K * r)
            : (e * (r * r + a * a) ** 1.5) / K;
        };
        const ps = rows.map(moment).filter((v) => Number.isFinite(v));
        const mean = ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length / 1e-10 : Number.NaN;
        return {
          title: 'Observation table — field of an electric dipole',
          graph: { x: 'r', y: 'e', fit: false },
          columns: [
            col('r', 'r', 'cm', 1),
            col('l', '2a', 'cm', 1),
            col('mode', 'line (1 axial, 2 equatorial)', '', 0),
            col('e', 'E measured', 'N C⁻¹', 3),
            col('pexp', 'p from E', '×10⁻¹⁰ C m', 3, true)
          ],
          capture: () => ({
            r: num(p, 'r', 25),
            l: num(p, 'l', 8),
            mode: d.axial ? 1 : 2,
            e: d.eProbe,
            pexp: 0
          }),
          derive: (row) => ({ ...row, pexp: moment(row) / 1e-10 }),
          comparison: {
            label: 'Dipole moment q × 2a',
            unit: '×10⁻¹⁰ C m',
            experimental: mean,
            theoretical: d.p / 1e-10,
            precision: 3
          },
          extraFoot: [{ label: '1/r³ check', value: 'Halve r on one line — the field grows about eightfold.' }],
          captureHint: 'Change r, the line or the separation before each reading.'
        };
      }}
    />
  );
}

export { definition, education };
