import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { CONSTANTS } from '@/physics-engine/constants';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { formatQuantity, spokenQuantity, quantityParts } from '@/utils/format';
import { col, num, ro, str } from './_shared';
import { DragX, Knob, StageSegmented, type StageApi } from '@/components/controls/StageKit';

import { meta } from './bar-magnet.meta';

export { meta };

const MU0_4PI = CONSTANTS.MU_0 / (4 * Math.PI); // 1e-7 T m / A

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
  accent: '#ff6b7d',
  controls: [
    {
      kind: 'slider',
      key: 'm',
      label: 'Moment m',
      symbol: 'm',
      unit: 'A m²',
      min: 0.5,
      max: 6,
      step: 0.1,
      initial: 2,
      precision: 1,
      hint: 'A strong bar magnet has a moment of a few A m²',
      stage: { x: 90, y: 424, length: 0 }
    },
    {
      kind: 'slider',
      key: 'r',
      label: 'Distance r of the compass',
      symbol: 'r',
      unit: 'cm',
      min: 10,
      max: 30,
      step: 0.5,
      initial: 20,
      precision: 1,
      hint: 'Measured from the centre of the magnet',
      stage: { x: 290, y: 438, length: 240 }
    },
    {
      kind: 'segmented',
      key: 'line',
      label: 'Compass on the',
      initial: 'equatorial',
      options: [
        { value: 'axial', label: 'Axial' },
        { value: 'equatorial', label: 'Equatorial' }
      ],
      stage: { x: 650, y: 436, length: 0 }
    },
    {
      kind: 'slider',
      key: 'bh',
      label: "Earth's horizontal field",
      symbol: 'B_H',
      unit: 'μT',
      min: 20,
      max: 45,
      step: 0.5,
      initial: 36,
      precision: 1,
      hint: 'About 36 μT in northern India'
    }
  ],
  defaults: { m: 2, r: 20, line: 'equatorial', bh: 36 }
};

const education: EducationPack = {
  theory: [
    'A bar magnet behaves as a magnetic dipole of moment m, directed from its south pole to its north pole. Its field outside is exactly like that of an electric dipole: on the axial line B = (μ₀/4π)·2m/r³ along m, and on the equatorial line B = (μ₀/4π)·m/r³ opposite to m — both fall off as 1/r³.',
    'In a deflection magnetometer the magnet is laid east–west, so its field is at right angles to the Earth’s horizontal field B_H. A compass needle responds to the resultant, and the tangent law gives B = B_H tan θ. Measuring θ at a known distance therefore gives the field of the magnet, and from it the moment m.',
    'The needle is turned away from north by the magnet’s field: to the east when the compass lies on the axial line east of the magnet (field along m), to the west on the equatorial line (field against m). The axial deflection is larger at the same r because the axial field is twice the equatorial one.'
  ],
  formulas: [
    { tex: 'B_{axial} = \\frac{\\mu_0}{4\\pi}\\frac{2m}{r^{3}}, \\qquad B_{eq} = \\frac{\\mu_0}{4\\pi}\\frac{m}{r^{3}}', caption: 'Field of a short bar magnet.' },
    { tex: 'B = B_H \\tan\\theta', caption: 'Tangent law: the magnet’s field is perpendicular to B_H.' },
    { tex: 'm = \\frac{4\\pi}{\\mu_0}\\,\\frac{B_H\\, r^{3}\\tan\\theta}{2} \\;(\\text{axial}), \\qquad m = \\frac{4\\pi}{\\mu_0}\\, B_H\\, r^{3}\\tan\\theta \\;(\\text{equatorial})', caption: 'Moment found from the deflection.' }
  ],
  variables: [
    { symbol: 'm', name: 'Magnetic moment of the magnet', unit: 'A m²', note: 'South to north' },
    { symbol: 'B_H', name: 'Horizontal component of the Earth’s field', unit: 'T', note: 'About 3.6 × 10⁻⁵ T' },
    { symbol: '\\theta', name: 'Deflection of the compass needle', unit: '°', note: 'Away from magnetic north' },
    { symbol: 'r', name: 'Distance from the centre of the magnet', unit: 'm', note: 'Along the axis or the equator' },
    { symbol: '\\mu_0/4\\pi', name: 'Magnetic constant', unit: 'T m A⁻¹', note: '10⁻⁷' }
  ],
  procedure: [
    'Set the compass on the equatorial line at r = 20 cm and read the deflection.',
    'Record θ at r = 12, 16, 20, 25 and 30 cm and press Record reading each time.',
    'Switch to the axial line and repeat. The deflection is larger at the same distance.',
    'Check that tan θ × r³ is constant, and find m for each reading.',
    'Increase the moment of the magnet and see tan θ grow in the same ratio.'
  ],
  precautions: [
    'Keep other magnets, iron and current-carrying wires away from the compass.',
    'Place the magnet exactly east–west and the compass exactly at the centre of the line.',
    'Use a distance much larger than the length of the magnet so that it behaves as a dipole.',
    'Read both ends of the needle and take the mean to remove the pointer error.'
  ],
  sourcesOfError: [
    'Stray fields from iron or electrical equipment.',
    'Finite length of the magnet, which makes r³ only approximate at short distances.',
    'Pivot friction holding the needle short of its true angle.'
  ],
  tips: [
    'At θ = 45° the magnet’s field equals the Earth’s field — a good place to take a reading.',
    'The deflection falls rapidly with distance because B ∝ 1/r³.'
  ],
  viva: [
    { q: 'What is the magnetic moment of a bar magnet?', a: 'm = pole strength × length of the magnet, directed from the south to the north pole; its unit is A m².' },
    { q: 'Why is the magnet placed east–west?', a: 'So that its field on the compass is perpendicular to the Earth’s horizontal field, and the tangent law applies.' },
    { q: 'How do the axial and equatorial fields compare?', a: 'At equal distance the axial field is twice the equatorial one, and the two are in opposite directions.' },
    { q: 'What is the tangent law?', a: 'When two uniform fields are at right angles, a compass needle settles at θ with tan θ = B/B_H.' },
    { q: 'How does the field of a magnet vary with distance?', a: 'As 1/r³, for distances much larger than the length of the magnet.' }
  ],
  resultTemplate:
    'tan θ × r³ stayed constant for each line, and the magnetic moment found from the deflections agrees with the value set for the magnet.'
};

/* ------------------------------------------------------------------- model */

interface Reading {
  axial: boolean;
  bMag: number;
  /** Signed: positive deflects the needle east. */
  thetaSigned: number;
  theta: number;
  bh: number;
  mFound: number;
}

function reading(params: ParamValues, rCm?: number, line?: string, m?: number): Reading {
  const mm = m ?? num(params, 'm', 2);
  const r = (rCm ?? num(params, 'r', 20)) / 100;
  const axial = (line ?? str(params, 'line', 'equatorial')) === 'axial';
  const bh = num(params, 'bh', 36) * 1e-6;
  const bMag = MU0_4PI * (axial ? 2 : 1) * mm / r ** 3;
  const thetaSigned = (Math.atan2(axial ? bMag : -bMag, bh) * 180) / Math.PI;
  const theta = Math.abs(thetaSigned);
  const mFound = (bh * r ** 3 * Math.tan((theta * Math.PI) / 180)) / (MU0_4PI * (axial ? 2 : 1));
  return { axial, bMag, thetaSigned, theta, bh, mFound };
}

function compute(params: ParamValues): ModelOutput {
  const rd = reading(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('m', 'Magnetic moment', num(params, 'm', 2), 0.5, 6),
    validateRange('r', 'Distance', num(params, 'r', 20), 10, 30),
    validateRange('bh', 'Horizontal field', num(params, 'bh', 36), 20, 45)
  );
  if (rd.theta > 75) {
    issues.push({ field: 'r', severity: 'warning', message: 'The deflection is close to 90°, where the tangent law is insensitive; move the compass farther away.' });
  }
  if (rd.theta < 5) {
    issues.push({ field: 'r', severity: 'warning', message: 'The deflection is tiny and hard to read; move the compass closer.' });
  }

  const series = (axial: boolean, color: string, label: string) => {
    const points: { x: number; y: number }[] = [];
    for (let r = 10; r <= 30.0001; r += 0.5) points.push({ x: r, y: reading(params, r, axial ? 'axial' : 'equatorial').theta });
    return { key: axial ? 'axial' : 'eq', label, color, points };
  };

  return {
    issues,
    readouts: [
      ro('b', rd.axial ? 'Magnet field (axial)' : 'Magnet field (equatorial)', rd.bMag * 1e6, 'μT', 3),
      ro('theta', 'Deflection θ', rd.theta, '°', 2, { sub: rd.thetaSigned >= 0 ? 'towards east' : 'towards west' }),
      ro('tan', 'tan θ = B/B_H', Math.tan((rd.theta * Math.PI) / 180), '', 3),
      ro('bh', 'Earth’s B_H', rd.bh * 1e6, 'μT', 3),
      ro('mfound', 'm from the deflection', rd.mFound, 'A m²', 3)
    ],
    graph: {
      title: 'Deflection against distance',
      xLabel: 'r (cm)',
      yLabel: 'θ (°)',
      series: [series(true, '#ffc65c', 'axial'), series(false, '#7af0dc', 'equatorial')],
      markers: [{ x: num(params, 'r', 20), y: rd.theta, label: `${rd.theta.toFixed(1)}°`, color: '#ff6b7d' }],
      live: { x: num(params, 'r', 20), y: rd.theta }
    },
    description: `A bar magnet of moment ${num(params, 'm', 2).toFixed(1)} ampere metre squared, laid east–west, deflects a compass needle on its ${rd.axial ? 'axial' : 'equatorial'} line at ${num(params, 'r', 20).toFixed(1)} centimetres by ${rd.theta.toFixed(1)} degrees ${rd.thetaSigned >= 0 ? 'towards the east' : 'towards the west'}. The field of the magnet is ${spokenQuantity(rd.bMag, 'tesla', 3)}.`,
    result: `At r = ${num(params, 'r', 20).toFixed(1)} cm on the ${rd.axial ? 'axial' : 'equatorial'} line the magnet's field is ${formatQuantity(rd.bMag, 'T', 3)}, giving θ = ${rd.theta.toFixed(2)}° with B_H = ${(rd.bh * 1e6).toFixed(1)} μT; the moment found is ${rd.mFound.toFixed(3)} A m².`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const CX = 400;
const CY = 262;
const PX = 5.2;
const LEN = 10; // cm, the drawn magnet

/** A dipole field line: r = k sin²t about the +x axis, upper or lower half. */
function lineAt(k: number, sign: 1 | -1, scale: number): string {
  const pts: string[] = [];
  for (let i = 1; i < 40; i += 1) {
    const t = (i / 40) * Math.PI;
    const rr = k * Math.sin(t) ** 2 * scale;
    pts.push(`${(CX + rr * Math.cos(t)).toFixed(1)} ${(CY + sign * rr * Math.sin(t)).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')}`;
}

function Stage({ params, set, control }: StageApi) {
  const rd = reading(params);
  const mm = num(params, 'm', 2);
  const rCm = num(params, 'r', 20);
  const px = rCm * PX;
  const comp = rd.axial ? { x: CX + px, y: CY } : { x: CX, y: CY - px };
  const needle = rd.thetaSigned;
  const half = (LEN * PX) / 2;
  const rule = rd.axial
    ? { x1: CX, y1: CY, x2: CX + 31 * PX, y2: CY }
    : { x1: CX, y1: CY, x2: CX, y2: CY - 31 * PX };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <defs>
        <linearGradient id="bm-table" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7a5632" />
          <stop offset="1" stopColor="#5a3d20" />
        </linearGradient>
        <radialGradient id="bm-compass" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#f8f4e6" />
          <stop offset="1" stopColor="#cfc7ae" />
        </radialGradient>
      </defs>
      {/* the wooden table, seen from above, with magnetic north up */}
      <rect x={0} y={0} width={W} height={H} fill="var(--board)" />
      <rect x={30} y={72} width={740} height={326} rx={12} fill="url(#bm-table)" stroke="#2b1a0c" strokeWidth={2} />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1={34} y1={86 + i * 26} x2={766} y2={86 + i * 26} stroke="#3d2711" strokeOpacity={0.35} />
      ))}

      <clipPath id="bm-clip"><rect x={30} y={72} width={740} height={326} rx={12} /></clipPath>
      {/* filings along the field lines of the magnet */}
      <g clipPath="url(#bm-clip)">{[16, 27, 42, 62, 90].flatMap((k) =>
        ([1, -1] as const).map((sg) => (
          <path
            key={`${k}${sg}`}
            d={lineAt(k, sg, PX * 0.5)}
            fill="none"
            stroke="#1a1208"
            strokeOpacity={0.7}
            strokeWidth={1.8}
            strokeDasharray="1.2 4.5"
            strokeLinecap="round"
          />
        ))
      )}</g>

      {/* the active scale, graduated every cm from the centre of the magnet */}
      <line {...rule} stroke="#e9dcb4" strokeWidth={0} />
      <g>
        {rd.axial ? (
          <rect x={CX} y={CY + 36} width={31 * PX} height={20} fill="#efe2bb" stroke="#8a7a4e" />
        ) : (
          <rect x={CX - 58} y={CY - 31 * PX} width={20} height={31 * PX} fill="#efe2bb" stroke="#8a7a4e" />
        )}
        {Array.from({ length: 31 }, (_, cm) => {
          const major = cm % 5 === 0;
          const t = cm * PX;
          return rd.axial ? (
            <g key={cm}>
              <line x1={CX + t} y1={CY + 36} x2={CX + t} y2={CY + 36 + (major ? 9 : 5)} stroke="#3b3320" />
              {major && cm >= 10 ? (
                <text x={CX + t} y={CY + 54} textAnchor="middle" style={{ fontSize: 11.5 }} fill="#3b3320" fontFamily="ui-monospace, monospace">{cm}</text>
              ) : null}
            </g>
          ) : (
            <g key={cm}>
              <line x1={CX - 38} y1={CY - t} x2={CX - 38 - (major ? 9 : 5)} y2={CY - t} stroke="#3b3320" />
              {major && cm >= 10 ? (
                <text x={CX - 47} y={CY - t + 4} textAnchor="end" style={{ fontSize: 11.5 }} fill="#3b3320" fontFamily="ui-monospace, monospace">{cm}</text>
              ) : null}
            </g>
          );
        })}
      </g>

      {/* the bar magnet, north end east */}
      <ellipse cx={CX} cy={CY + 18} rx={half} ry={5} fill="#000" opacity={0.4} filter="url(#lab-soft)" />
      <rect x={CX - half} y={CY - 13} width={half} height={26} rx={4} fill="url(#lab-south)" stroke="#0e2a5c" />
      <rect x={CX} y={CY - 13} width={half} height={26} rx={4} fill="url(#lab-north)" stroke="#5a0e1a" />
      <rect x={CX - half + 3} y={CY - 11} width={2 * half - 6} height={5} rx={2.5} fill="#fff" opacity={0.3} />
      <text x={CX - half / 2} y={CY + 6} textAnchor="middle" style={{ fontSize: 15 }} fontWeight={800} fill="#fff">S</text>
      <text x={CX + half / 2} y={CY + 6} textAnchor="middle" style={{ fontSize: 15 }} fontWeight={800} fill="#fff">N</text>
      <text x={CX} y={CY - 24} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={650} fill="#ffe9c4" paintOrder="stroke" stroke="#2b1a0c" strokeWidth={4}>m = {mm.toFixed(1)} A m²</text>

      {/* the compass box on its line */}
      <g transform={`translate(${comp.x} ${comp.y})`}>
        <ellipse cy={26} rx={32} ry={6} fill="#000" opacity={0.45} filter="url(#lab-soft)" />
        <circle r={29} fill="url(#lab-brass)" stroke="#6f5320" strokeWidth={1.5} />
        <circle r={24} fill="url(#bm-compass)" stroke="#8a7a4e" />
        {[0, 90, 180, 270].map((a, i) => (
          <text key={a} x={Math.sin((a * Math.PI) / 180) * 17} y={-Math.cos((a * Math.PI) / 180) * 17 + 4} textAnchor="middle" style={{ fontSize: 11 }} fontWeight={700} fill={i === 0 ? '#b3202e' : '#4a3d1c'}>{'NESW'[i]}</text>
        ))}
        <g transform={`rotate(${needle.toFixed(2)})`} style={{ transition: 'transform 0.25s ease-out' }}>
          <polygon points="0,-20 4,0 -4,0" fill="#d8283a" stroke="#6a0e18" strokeWidth={0.6} />
          <polygon points="0,20 4,0 -4,0" fill="#ebefed" stroke="#75807b" strokeWidth={0.6} />
          <circle r={2.4} fill="url(#lab-brass)" stroke="#6f5320" strokeWidth={0.5} />
        </g>
        <circle r={24} fill="url(#lab-glass)" opacity={0.25} />
      </g>
      <text x={comp.x + (rd.axial ? 0 : 56)} y={comp.y + (rd.axial ? -42 : 4)} textAnchor={rd.axial ? 'middle' : 'start'} style={{ fontSize: 14 }} fontWeight={700} fill="#ffe9c4" paintOrder="stroke" stroke="#2b1a0c" strokeWidth={4}>
        θ = {rd.theta.toFixed(1)}° {rd.thetaSigned >= 0 ? 'E' : 'W'}
      </text>

      {/* the Earth's field, north up */}
      <g transform="translate(88 150)">
        <line x1={0} y1={46} x2={0} y2={0} stroke="#ffd257" strokeWidth={3} markerEnd="url(#ray-head-warm)" />
        <text x={0} y={-10} textAnchor="middle" style={{ fontSize: 13 }} fontWeight={700} fill="#ffe9c4" paintOrder="stroke" stroke="#2b1a0c" strokeWidth={4}>N</text>
        <text x={0} y={66} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={650} fill="#ffe9c4" paintOrder="stroke" stroke="#2b1a0c" strokeWidth={4}>B_H = {(rd.bh * 1e6).toFixed(0)} μT</text>
      </g>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eef4f1">
        B = {formatQuantity(rd.bMag, 'T', 3)} · tan θ = {Math.tan((rd.theta * Math.PI) / 180).toFixed(3)}
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
        compass on the {rd.axial ? 'axial line (east of the magnet)' : 'equatorial line (north of the magnet)'} · r = {rCm.toFixed(1)} cm
      </text>

      <Knob spec={control('m', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={90} y={424} radius={18} label="Magnetic moment of the magnet" />
      <DragX
        spec={control('r', 'slider')}
        params={params}
        onChange={(k, v) => set(k, v)}
        x={290}
        y={438}
        length={240}
        mapping={{ toValue: (dx) => (dx / 240) * 20, invert: (r) => 290 + ((r - 10) / 20) * 240 }}
        label="Distance r of the compass"
      />
      <StageSegmented spec={control('line', 'segmented')} params={params} onChange={(k, v) => set(k, v)} x={650} y={436} segmentWidth={86} />
    </svg>
  );
}

export default function BarMagnetExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const rd = reading(params);
        return (
          <>
            <ViewPill label="B" {...quantityParts(rd.bMag, 'T', 3)} />
            <ViewPill label="θ" value={rd.theta.toFixed(1)} unit="°" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const cur = reading(p);
        const mFrom = (row: Record<string, number | string>) => {
          const r = Number(row.r) / 100;
          const th = (Number(row.theta) * Math.PI) / 180;
          const bh = Number(row.bh) * 1e-6;
          return (bh * r ** 3 * Math.tan(th)) / (MU0_4PI * (Number(row.mode) === 1 ? 2 : 1));
        };
        const ms = rows.map(mFrom).filter((v) => Number.isFinite(v));
        const mean = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : Number.NaN;
        return {
          title: 'Observation table \u2014 deflection magnetometer',
          graph: { x: 'r', y: 'theta', fit: false },
          columns: [
            col('mode', 'line (1 axial, 2 equatorial)', '', 0),
            col('r', 'r', 'cm', 1),
            col('bh', 'B_H', '\u03bcT', 1),
            col('theta', '\u03b8', '\u00b0', 2),
            col('tan', 'tan \u03b8', '', 3, true),
            col('m', 'm', 'A m\u00b2', 3, true)
          ],
          capture: () => ({ mode: cur.axial ? 1 : 2, r: num(p, 'r', 20), bh: num(p, 'bh', 36), theta: cur.theta, tan: 0, m: 0 }),
          derive: (row) => ({ ...row, tan: Math.tan((Number(row.theta) * Math.PI) / 180), m: mFrom(row) }),
          comparison: {
            label: 'Magnetic moment',
            unit: 'A m\u00b2',
            experimental: mean,
            theoretical: num(p, 'm', 2),
            precision: 3
          },
          extraFoot: [{ label: 'Inverse-cube check', value: 'tan \u03b8 \u00d7 r\u00b3 stays constant on one line.' }],
          captureHint: 'Change the distance or the line before each reading.'
        };
      }}
    />
  );
}

export { definition, education };
