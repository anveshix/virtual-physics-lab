import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './earth-magnetism.meta';

export { meta };

const D2R = Math.PI / 180;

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
  accent: '#45d68b',
  controls: [
    {
      kind: 'slider',
      key: 'lat',
      label: 'Magnetic latitude',
      symbol: '\\lambda_m',
      unit: '°',
      min: -90,
      max: 90,
      step: 1,
      initial: 30,
      precision: 0,
      hint: 'Positive in the northern magnetic hemisphere',
      stage: { x: 90, y: 424, length: 0 }
    },
    {
      kind: 'slider',
      key: 'alpha',
      label: 'Plane of the circle',
      symbol: '\\alpha',
      unit: '°',
      min: 0,
      max: 90,
      step: 1,
      initial: 0,
      precision: 0,
      hint: 'Angle between the vertical plane of the dip circle and the magnetic meridian',
      stage: { x: 290, y: 424, length: 0 }
    },
    {
      kind: 'slider',
      key: 'b0',
      label: 'Field at the magnetic equator',
      symbol: 'B_0',
      unit: 'μT',
      min: 25,
      max: 40,
      step: 0.5,
      initial: 31,
      precision: 1,
      hint: 'About 31 μT for the real Earth'
    }
  ],
  defaults: { lat: 30, alpha: 0, b0: 31 }
};

const education: EducationPack = {
  theory: [
    'The Earth’s field is nearly that of a bar magnet near its centre, with its axis tilted about 11° to the spin axis. At any place the field has a horizontal component B_H, pointing to magnetic north, and a vertical component B_V. The three magnetic elements are the declination (the angle between geographic and magnetic north), the dip or inclination δ, and B_H.',
    'The dip is the angle a freely suspended needle makes with the horizontal in the magnetic meridian: tan δ = B_V/B_H. For a dipole field tan δ = 2 tan λ, where λ is the magnetic latitude — the needle lies flat at the magnetic equator (δ = 0) and stands vertical at the magnetic poles (δ = 90°). The field magnitude B = B₀√(1 + 3 sin²λ) is twice as strong at the poles as at the equator.',
    'If the vertical plane of a dip circle is turned through an angle α from the magnetic meridian, only the component B_H cos α acts horizontally in that plane, so the apparent dip δ′ satisfies tan δ′ = tan δ cos α. At α = 90° the needle stands vertical whatever the place — a check on the plane of the meridian.'
  ],
  formulas: [
    { tex: '\\tan\\delta = \\frac{B_V}{B_H}, \\qquad B = \\sqrt{B_H^{2}+B_V^{2}}', caption: 'Dip and total field from the two components.' },
    { tex: 'B_H = B_0\\cos\\lambda, \\quad B_V = 2B_0\\sin\\lambda, \\quad \\tan\\delta = 2\\tan\\lambda', caption: 'Dipole model of the Earth’s field.' },
    { tex: '\\tan\\delta\' = \\tan\\delta \\cos\\alpha', caption: 'Apparent dip when the plane of the circle makes angle α with the meridian.' }
  ],
  variables: [
    { symbol: '\\delta', name: 'Angle of dip', unit: '°', note: 'Positive when the north end dips' },
    { symbol: 'B_H, B_V', name: 'Horizontal and vertical components', unit: 'T', note: 'Of the Earth’s field' },
    { symbol: '\\lambda', name: 'Magnetic latitude', unit: '°', note: 'Measured from the magnetic equator' },
    { symbol: 'B_0', name: 'Equatorial field', unit: 'T', note: 'About 3.1 × 10⁻⁵ T' },
    { symbol: '\\alpha', name: 'Plane of the dip circle from the meridian', unit: '°', note: '0° = in the meridian' }
  ],
  procedure: [
    'Set the plane angle to 0° so the circle lies in the magnetic meridian, and note the dip at 30°.',
    'Change the latitude in steps of 15° from the equator to the pole, recording the dip and both components.',
    'Check that tan δ = B_V/B_H for each reading and that it equals 2 tan λ.',
    'At one latitude turn the plane of the circle and note that the apparent dip rises to 90° at α = 90°.',
    'Find the latitude at which the needle is horizontal and the one where it is vertical.'
  ],
  precautions: [
    'Keep the circle level and away from iron, current-carrying wires and magnets.',
    'Set the circle in the magnetic meridian first — the plane where the dip is greatest.',
    'Read both ends of the needle, and read again after reversing the circle, to cancel pivot errors.'
  ],
  sourcesOfError: [
    'Magnetic anomalies from iron in the ground or the building.',
    'The needle’s centre of gravity not lying on its pivot.',
    'Pivot friction and the needle’s dip against the scale divisions.'
  ],
  tips: [
    'The needle’s north end dips down in the northern hemisphere and its south end in the southern.',
    'Near the equator δ ≈ 2λ in radians — the dip changes slowly at first and then rapidly near the poles.'
  ],
  viva: [
    { q: 'What are the magnetic elements of the Earth?', a: 'The declination, the angle of dip, and the horizontal component of the Earth’s field.' },
    { q: 'What is the dip at the magnetic equator and at the magnetic poles?', a: '0° at the equator, where the needle is horizontal, and 90° at the poles, where it is vertical.' },
    { q: 'How is tan δ related to the components?', a: 'tan δ = B_V/B_H, so B_V = B sin δ and B_H = B cos δ.' },
    { q: 'What dip does a dip circle show when its plane is at right angles to the meridian?', a: '90°, because the horizontal component has no component in that plane.' },
    { q: 'Where is the Earth’s field strongest?', a: 'At the magnetic poles, about twice as strong as at the equator.' }
  ],
  resultTemplate:
    'The angle of dip rose from 0° at the magnetic equator to 90° at the pole, with tan δ = B_V/B_H = 2 tan λ at every latitude, and the apparent dip followed tan δ cos α.'
};

/* ------------------------------------------------------------------- model */

interface Elements {
  lat: number;
  delta: number;
  bh: number;
  bv: number;
  b: number;
  alpha: number;
  apparent: number;
}

function elements(params: ParamValues, latDeg?: number): Elements {
  const lat = latDeg ?? num(params, 'lat', 30);
  const b0 = num(params, 'b0', 31);
  const alpha = num(params, 'alpha', 0);
  const l = lat * D2R;
  const bh = b0 * Math.cos(l);
  const bv = 2 * b0 * Math.sin(l);
  const delta = (Math.atan2(bv, bh) * 180) / Math.PI;
  const apparent = (Math.atan2(bv, bh * Math.cos(alpha * D2R)) * 180) / Math.PI;
  return { lat, delta, bh, bv, b: Math.hypot(bh, bv), alpha, apparent };
}

function compute(params: ParamValues): ModelOutput {
  const e = elements(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('lat', 'Latitude', e.lat, -90, 90),
    validateRange('alpha', 'Plane angle', e.alpha, 0, 90),
    validateRange('b0', 'Equatorial field', num(params, 'b0', 31), 25, 40)
  );
  if (e.alpha > 85) {
    issues.push({ field: 'alpha', severity: 'warning', message: 'At about 90° from the meridian the needle stands upright whatever the place — the circle tells you nothing.' });
  }
  const dip: { x: number; y: number }[] = [];
  for (let l = -90; l <= 90; l += 2) dip.push({ x: l, y: elements(params, l).delta });
  return {
    issues,
    readouts: [
      ro('delta', 'Angle of dip δ', e.delta, '°', 3, { sub: e.delta >= 0 ? 'north end down' : 'south end down' }),
      ro('bh', 'Horizontal B_H', e.bh, 'μT', 3),
      ro('bv', 'Vertical B_V', e.bv, 'μT', 3),
      ro('b', 'Total field B', e.b, 'μT', 3),
      ro('app', 'Apparent dip δ′', e.apparent, '°', 3, { sub: e.alpha > 0 ? `plane at ${e.alpha.toFixed(0)}°` : 'in the meridian' })
    ],
    graph: {
      title: 'Angle of dip against magnetic latitude',
      xLabel: 'λ (°)',
      yLabel: 'δ (°)',
      series: [{ key: 'dip', label: 'δ', color: '#45d68b', points: dip }],
      markers: [{ x: e.lat, y: e.delta, label: `${e.delta.toFixed(1)}°`, color: '#ffc65c' }],
      live: { x: e.lat, y: e.delta }
    },
    description: `At magnetic latitude ${e.lat.toFixed(0)} degrees the Earth's field has a horizontal component of ${spokenQuantity(e.bh * 1e-6, 'tesla', 3)} and a vertical component of ${spokenQuantity(e.bv * 1e-6, 'tesla', 3)}, so the angle of dip is ${e.delta.toFixed(1)} degrees. A dip circle whose plane is ${e.alpha.toFixed(0)} degrees from the meridian reads ${e.apparent.toFixed(1)} degrees.`,
    result: `At λ = ${e.lat.toFixed(0)}°, B_H = ${formatQuantity(e.bh * 1e-6, 'T', 3)}, B_V = ${formatQuantity(e.bv * 1e-6, 'T', 3)}, B = ${formatQuantity(e.b * 1e-6, 'T', 3)} and δ = ${e.delta.toFixed(2)}°; the circle in a plane ${e.alpha.toFixed(0)}° from the meridian shows δ′ = ${e.apparent.toFixed(2)}°.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const EX = 215; // earth centre
const EY = 232;
const ER = 98;
const DX = 590; // dip circle centre
const DY = 236;
const DR = 104;

function Stage({ params, set, control }: StageApi) {
  const e = elements(params);
  const l = e.lat * D2R;
  const mark = { x: EX + ER * Math.cos(l), y: EY - ER * Math.sin(l) };
  // local north (tangent, towards the north magnetic pole) and down (into the Earth), screen y down
  const tN = { x: -Math.sin(l), y: -Math.cos(l) };
  const down = { x: -Math.cos(l), y: Math.sin(l) };
  const fx = (e.bh * tN.x + e.bv * down.x) / 62;
  const fy = (e.bh * tN.y + e.bv * down.y) / 62;
  const fl = Math.hypot(fx, fy) || 1;
  const shown = 58;
  const tip = { x: mark.x + (fx / fl) * shown, y: mark.y + (fy / fl) * shown };

  const field = (k: number, side: 1 | -1) => {
    const pts: string[] = [];
    for (let i = -88; i <= 88; i += 2) {
      const a = i * D2R;
      const r = k * ER * Math.cos(a) ** 2;
      if (r < ER * 1.02) continue;
      pts.push(`${(EX + side * r * Math.cos(a)).toFixed(1)} ${(EY - r * Math.sin(a)).toFixed(1)}`);
    }
    return pts.length > 1 ? `M ${pts.join(' L ')}` : '';
  };

  const ticks = Array.from({ length: 37 }, (_, i) => i * 5);
  const needleAngle = e.apparent;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <defs>
        <radialGradient id="em-earth" cx="0.38" cy="0.32" r="0.85">
          <stop offset="0" stopColor="#3f8f6a" />
          <stop offset="0.55" stopColor="#1f5f55" />
          <stop offset="1" stopColor="#0d2f3a" />
        </radialGradient>
        <radialGradient id="em-dial" cx="0.4" cy="0.35" r="0.85">
          <stop offset="0" stopColor="#f6f1de" />
          <stop offset="1" stopColor="#cdc4a6" />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill="var(--board)" />

      {/* the Earth, cut along the magnetic meridian, with its dipole field */}
      {[1.5, 2.1, 3].flatMap((k) =>
        ([1, -1] as const).map((s) => (
          <path key={`${k}${s}`} d={field(k, s)} fill="none" stroke="#7dd3fc" strokeOpacity={0.55} strokeWidth={1.8} strokeDasharray="1.5 5" strokeLinecap="round" />
        ))
      )}
      <circle cx={EX} cy={EY} r={ER} fill="url(#em-earth)" stroke="#07261f" strokeWidth={2} />
      <ellipse cx={EX - 30} cy={EY - 36} rx={34} ry={20} fill="#fff" opacity={0.14} transform={`rotate(-30 ${EX - 30} ${EY - 36})`} />
      <line x1={EX - ER * 0.35} y1={EY - ER * 0.9} x2={EX + ER * 0.35} y2={EY + ER * 0.9} stroke="#0d2f3a" strokeOpacity={0} />
      {/* the magnetic axis of the Earth, with a bar magnet inside */}
      <line x1={EX} y1={EY - ER - 22} x2={EX} y2={EY + ER + 22} stroke="#ff6b7d" strokeOpacity={0.4} strokeDasharray="4 4" />
      <rect x={EX - 7} y={EY - 36} width={14} height={36} rx={3} fill="url(#lab-north)" stroke="#5a0e1a" />
      <rect x={EX - 7} y={EY} width={14} height={36} rx={3} fill="url(#lab-south)" stroke="#0e2a5c" />
      <line x1={EX - ER} y1={EY} x2={EX + ER} y2={EY} stroke="#d8f3ff" strokeOpacity={0.55} strokeDasharray="6 4" />
      <text x={EX - ER + 4} y={EY - 6} style={{ fontSize: 11.5 }} fill="#d8f3ff" fontFamily="ui-monospace, monospace">equator</text>
      <text x={EX} y={EY - ER - 28} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={650} fill="#ffb4bd">magnetic N</text>
      <text x={EX} y={EY + ER + 40} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={650} fill="#9cc5ff">magnetic S</text>
      {/* observer and the field vector there */}
      <line x1={EX} y1={EY} x2={mark.x} y2={mark.y} stroke="#ffd991" strokeOpacity={0.6} strokeDasharray="3 4" />
      <circle cx={mark.x} cy={mark.y} r={6.5} fill="#ffc65c" stroke="#5a3d10" strokeWidth={1.4} />
      <line x1={mark.x} y1={mark.y} x2={tip.x} y2={tip.y} stroke="#ffc65c" strokeWidth={3.4} markerEnd="url(#ray-head-warm)" />
      <text x={mark.x + 14} y={mark.y + (e.lat >= 0 ? -10 : 22)} style={{ fontSize: 12.5 }} fontWeight={650} fill="#ffe9c4" paintOrder="stroke" stroke="var(--board)" strokeWidth={4}>
        λ = {e.lat.toFixed(0)}°
      </text>

      {/* the dip circle: a brass ring on a stand, the needle in its glass */}
      <ellipse cx={DX} cy={DY + DR + 52} rx={90} ry={9} fill="#000" opacity={0.5} filter="url(#lab-soft)" />
      <rect x={DX - 8} y={DY + DR - 4} width={16} height={46} fill="url(#lab-metal-h)" stroke="#414f48" />
      <rect x={DX - 48} y={DY + DR + 38} width={96} height={12} rx={5} fill="url(#lab-ebonite)" stroke="#070d0a" />
      <circle cx={DX} cy={DY} r={DR + 8} fill="url(#lab-brass)" stroke="#6f5320" strokeWidth={1.5} />
      <circle cx={DX} cy={DY} r={DR} fill="url(#em-dial)" stroke="#8a7a4e" />
      {ticks.map((a) => {
        const major = a % 15 === 0;
        return [1, -1].map((side) => {
          const ang = a * D2R * (a === 0 ? 1 : 1);
          const x1 = DX + side * Math.cos(ang) * (DR - 2);
          const y1 = DY - Math.sin(ang) * (DR - 2);
          const x2 = DX + side * Math.cos(ang) * (DR - (major ? 14 : 8));
          const y2 = DY - Math.sin(ang) * (DR - (major ? 14 : 8));
          return (
            <g key={`${a}${side}`}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3b3320" strokeWidth={major ? 1.5 : 0.8} />
              {a % 30 === 0 && a <= 90 && !(a === 90 && side === -1) ? (
                <text x={DX + side * Math.cos(ang) * (DR - 27)} y={DY - Math.sin(ang) * (DR - 27) + 4} textAnchor="middle" style={{ fontSize: 11.5 }} fill="#3b3320" fontFamily="ui-monospace, monospace">{a}</text>
              ) : null}
            </g>
          );
        });
      })}
      <line x1={DX - DR + 6} y1={DY} x2={DX + DR - 6} y2={DY} stroke="#8a7a4e" strokeOpacity={0.4} strokeDasharray="3 4" />
      <text x={DX + DR - 40} y={DY - 6} textAnchor="end" style={{ fontSize: 12 }} fontWeight={700} fill="#b3202e">N</text>
      <g transform={`rotate(${needleAngle.toFixed(2)} ${DX} ${DY})`} style={{ transition: 'transform 0.3s ease-out' }}>
        <polygon points={`${DX + 84},${DY} ${DX},${DY - 5} ${DX},${DY + 5}`} fill="#d8283a" stroke="#6a0e18" strokeWidth={0.7} />
        <polygon points={`${DX - 84},${DY} ${DX},${DY - 5} ${DX},${DY + 5}`} fill="#ebefed" stroke="#75807b" strokeWidth={0.7} />
      </g>
      <circle cx={DX} cy={DY} r={5} fill="url(#lab-brass)" stroke="#6f5320" />
      <circle cx={DX} cy={DY} r={DR} fill="url(#lab-glass)" opacity={0.22} />
      <text x={DX} y={DY - DR - 20} textAnchor="middle" style={{ fontSize: 14 }} fontWeight={700} fill="#ffe9c4">δ′ = {e.apparent.toFixed(1)}°</text>

      {/* plan view: the plane of the circle against the magnetic meridian */}
      <g transform="translate(734 108)">
        <circle r={27} fill="#0f291d" stroke="#465d52" />
        <line x1={0} y1={22} x2={0} y2={-22} stroke="#ffd257" strokeWidth={1.8} markerEnd="url(#ray-head-warm)" />
        <line x1={-Math.sin(e.alpha * D2R) * 24} y1={Math.cos(e.alpha * D2R) * 24} x2={Math.sin(e.alpha * D2R) * 24} y2={-Math.cos(e.alpha * D2R) * 24} stroke="#7af0dc" strokeWidth={3} />
        <text y={-33} textAnchor="middle" style={{ fontSize: 11.5 }} fontWeight={700} fill="#ffe9c4">N</text>
        <text y={46} textAnchor="middle" style={{ fontSize: 12 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">α = {e.alpha.toFixed(0)}°</text>
      </g>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eef4f1">
        δ = {e.delta.toFixed(1)}° · B_H = {e.bh.toFixed(1)} μT · B_V = {e.bv.toFixed(1)} μT
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
        tan δ = B_V/B_H = {(e.bv / Math.max(e.bh, 1e-9)).toFixed(2)} · B = {e.b.toFixed(1)} μT
      </text>

      <Knob spec={control('lat', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={90} y={424} radius={18} label="Magnetic latitude" />
      <Knob spec={control('alpha', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={290} y={424} radius={18} label="Plane of the dip circle from the meridian" />
    </svg>
  );
}

export default function EarthMagnetismExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const e = elements(params);
        return (
          <>
            <ViewPill label="δ" value={e.delta.toFixed(1)} unit="°" />
            <ViewPill label="B" value={e.b.toFixed(1)} unit="μT" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const e = elements(p);
        const tanOf = (row: Record<string, number | string>) => Number(row.bv) / Number(row.bh);
        const dips = rows.map((r) => (Math.atan(tanOf(r)) * 180) / Math.PI).filter((v) => Number.isFinite(v));
        const mean = dips.length ? dips.reduce((a, b) => a + b, 0) / dips.length : Number.NaN;
        const lats = rows.map((r) => (Math.atan(2 * Math.tan(Number(r.lat) * D2R)) * 180) / Math.PI).filter((v) => Number.isFinite(v));
        const meanT = lats.length ? lats.reduce((a, b) => a + b, 0) / lats.length : Number.NaN;
        return {
          title: 'Observation table — magnetic elements',
          graph: { x: 'lat', y: 'dip', fit: false },
          columns: [
            col('lat', 'latitude λ', '°', 0),
            col('bh', 'B_H', 'μT', 2),
            col('bv', 'B_V', 'μT', 2),
            col('tan', 'tan δ = B_V/B_H', '', 3, true),
            col('dip', 'δ', '°', 2, true)
          ],
          capture: () => ({ lat: e.lat, bh: e.bh, bv: e.bv, tan: 0, dip: 0 }),
          derive: (row) => ({ ...row, tan: tanOf(row), dip: (Math.atan(tanOf(row)) * 180) / Math.PI }),
          comparison: { label: 'Mean angle of dip', unit: '°', experimental: mean, theoretical: meanT, precision: 2 },
          extraFoot: [{ label: 'Dipole check', value: 'tan δ = 2 tan λ at every latitude.' }],
          captureHint: 'Change the latitude before each reading.'
        };
      }}
    />
  );
}

export { definition, education };
