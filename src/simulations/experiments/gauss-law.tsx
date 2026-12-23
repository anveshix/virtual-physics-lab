import { useMemo } from 'react';
import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { ChargeGlyph } from '@/components/instruments/Instruments';
import { CONSTANTS } from '@/physics-engine/constants';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { formatQuantity, spokenQuantity, quantityParts } from '@/utils/format';
import { col, num, ro, bool, singleSeriesGraph } from './_shared';
import { DragX, Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './gauss-law.meta';

export { meta };

/** A second, fixed charge sits this far to the right of the surface's centre. */
const OUTSIDE_CM = 35;
const EPS0 = CONSTANTS.EPSILON_0;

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
      key: 'q',
      label: 'Charge q inside',
      symbol: 'q',
      unit: 'μC',
      min: -10,
      max: 10,
      step: 0.5,
      initial: 5,
      precision: 1,
      hint: 'The charge placed near the middle of the Gaussian sphere',
      stage: { x: 90, y: 420, length: 0 }
    },
    {
      kind: 'slider',
      key: 'R',
      label: 'Radius of the Gaussian sphere',
      symbol: 'R',
      unit: 'cm',
      min: 5,
      max: 50,
      step: 0.5,
      initial: 25,
      precision: 1,
      hint: 'Grow it past the outside charge to enclose that charge too',
      stage: { x: 280, y: 438, length: 240 }
    },
    {
      kind: 'slider',
      key: 'd',
      label: 'Offset of q from the centre',
      symbol: 'd',
      unit: 'cm',
      min: -25,
      max: 25,
      step: 0.5,
      initial: 0,
      precision: 1,
      hint: 'Move q off-centre — its flux through the sphere does not change while it stays inside'
    },
    {
      kind: 'slider',
      key: 'qOut',
      label: `Charge Q at ${OUTSIDE_CM} cm`,
      symbol: 'Q',
      unit: 'μC',
      min: -10,
      max: 10,
      step: 0.5,
      initial: 4,
      precision: 1,
      hint: 'A fixed second charge, 35 cm to the right of the centre',
      stage: { x: 710, y: 420, length: 0 }
    },
    { kind: 'toggle', key: 'showLines', label: 'Show field lines and crossings', initial: true }
  ],
  defaults: { q: 5, R: 25, d: 0, qOut: 4, showLines: true }
};

const education: EducationPack = {
  theory: [
    "Electric flux through a surface measures how many field lines pierce it: Φ = ∮ E · dA, with the area vector pointing outward. Lines leaving the surface count as positive flux, lines entering it as negative.",
    "Gauss's law states that the net flux through any closed surface equals the charge enclosed divided by ε₀. The shape of the surface, its size and the position of the charge inside it are irrelevant. A charge outside the surface sends in exactly as many lines as it takes out, so it adds nothing to the net flux — although it does change the field at every point of the surface.",
    "The law is another form of Coulomb's inverse-square law. For a point charge at the centre of a sphere the field is uniform over the surface, so E · 4πR² = q/ε₀ and E = q/(4πε₀R²) — Coulomb's field. The flux stays fixed as R grows because the area grows as R² while the field falls as 1/R²."
  ],
  formulas: [
    { tex: '\\Phi = \\oint \\vec{E}\\cdot d\\vec{A} = \\frac{q_{enc}}{\\epsilon_0}', caption: "Gauss's law for the electric field." },
    { tex: '\\bar{E}_{\\perp} = \\frac{\\Phi}{4\\pi R^{2}}', caption: 'Mean normal field over the sphere, from the flux and the area.' },
    { tex: 'E = \\frac{1}{4\\pi\\epsilon_0}\\frac{q}{R^{2}}', caption: 'Field on the sphere when q sits at its centre.' },
    { tex: '\\epsilon_0 = \\frac{q_{enc}}{\\Phi}', caption: 'Constant recovered from the recorded trials.' }
  ],
  variables: [
    { symbol: '\\Phi', name: 'Net electric flux', unit: 'N m² C⁻¹', note: 'Equivalent to V m' },
    { symbol: 'q_{enc}', name: 'Charge enclosed by the surface', unit: 'C', note: 'Only charges inside count' },
    { symbol: 'R', name: 'Radius of the Gaussian sphere', unit: 'm', note: 'An imaginary surface, not a real object' },
    { symbol: '\\epsilon_0', name: 'Vacuum permittivity', unit: 'F m⁻¹', note: '8.854 × 10⁻¹²' },
    { symbol: 'd', name: 'Offset of q from the centre', unit: 'm', note: 'q is inside while |d| < R' }
  ],
  procedure: [
    'Set q = +5 μC at the centre (d = 0) and Q = 0, and note the flux with R = 20 cm.',
    'Increase R in steps to 30 cm and then 40 cm, pressing Record reading each time. The flux does not change.',
    'Move q off-centre with the offset control. While it stays inside the sphere the flux is the same.',
    'Push the offset beyond R so q lies outside, and watch the flux fall to zero.',
    'Restore q inside and set Q to +4 μC. Compare the flux with R below 35 cm and above 35 cm.',
    'Read the out and in tallies of the crossings on the sphere and compare them with the enclosed charge.'
  ],
  precautions: [
    'The Gaussian surface is imaginary — nothing physical is at its boundary.',
    'Count flux as positive for lines leaving the surface and negative for lines entering it.',
    'Charges lying exactly on the surface are ambiguous; avoid that setting when recording.',
    'The tally counts a finite number of drawn lines, so it matches the charge only approximately.'
  ],
  sourcesOfError: [
    'Lines are drawn in a flat cross-section, so the crossing tally is a sample, not a complete integral.',
    'Charge values are read to the dial resolution of the knob.'
  ],
  tips: [
    'Make q negative and every crossing turns inward — the flux changes sign.',
    'Slide R past 35 cm: the number of crossings changes, yet the flux changes only by the charge Q that the sphere has just swallowed.'
  ],
  viva: [
    { q: "State Gauss's law.", a: 'The net electric flux through a closed surface equals the net charge enclosed by it divided by ε₀: Φ = q_enc/ε₀.' },
    { q: 'Why does a charge outside a closed surface give zero net flux?', a: 'Each field line that enters the surface also leaves it, so the inward and outward fluxes cancel.' },
    { q: 'Does the flux depend on the radius of the sphere?', a: 'No. The area grows as R² but the field falls as 1/R², so their product, the flux, is constant.' },
    { q: 'Is the field on the surface due only to the enclosed charge?', a: 'No. The field is due to all charges, inside and outside; only the net flux depends on the enclosed charge alone.' },
    { q: "Where does Gauss's law come from?", a: "It is equivalent to Coulomb's inverse-square law; an inverse-cube law would not give a constant flux." }
  ],
  resultTemplate:
    "The net flux through the sphere stays equal to q_enc/ε₀ whatever the radius, the position of the charge inside or the charge outside, which verifies Gauss's law."
};

/* ------------------------------------------------------------------- model */

interface Enclosed {
  qIn: number;
  qOut: number;
  insideCharge: boolean;
  outsideEnclosed: boolean;
  qEnc: number;
}

function enclosure(params: ParamValues): Enclosed {
  const q = num(params, 'q', 5) * 1e-6;
  const Q = num(params, 'qOut', 4) * 1e-6;
  const R = num(params, 'R', 25);
  const d = num(params, 'd', 0);
  const insideCharge = Math.abs(d) < R;
  const outsideEnclosed = OUTSIDE_CM < R;
  return {
    qIn: q,
    qOut: Q,
    insideCharge,
    outsideEnclosed,
    qEnc: (insideCharge ? q : 0) + (outsideEnclosed ? Q : 0)
  };
}

function compute(params: ParamValues): ModelOutput {
  const R = num(params, 'R', 25);
  const dCm = num(params, 'd', 0);
  const e = enclosure(params);
  const flux = e.qEnc / EPS0;
  const area = 4 * Math.PI * (R / 100) ** 2;
  const eMean = flux / area;

  const issues: ValidationIssue[] = mergeIssues(
    validateRange('q', 'Charge q', num(params, 'q', 5), -10, 10),
    validateRange('R', 'Radius', R, 5, 50),
    validateRange('d', 'Offset', dCm, -25, 25),
    validateRange('qOut', 'Charge Q', num(params, 'qOut', 4), -10, 10)
  );
  if (Math.abs(Math.abs(dCm) - R) < 1.5) {
    issues.push({ field: 'd', severity: 'warning', message: 'q sits almost on the surface; move it clearly in or out before reading.' });
  }
  if (Math.abs(OUTSIDE_CM - R) < 1.5) {
    issues.push({ field: 'R', severity: 'warning', message: 'Q sits almost on the surface; change R before reading.' });
  }

  const points: { x: number; y: number }[] = [];
  const q = num(params, 'q', 5) * 1e-6;
  const Q = num(params, 'qOut', 4) * 1e-6;
  for (let r = 5; r <= 50.0001; r += 0.25) {
    const enc = (Math.abs(dCm) < r ? q : 0) + (OUTSIDE_CM < r ? Q : 0);
    points.push({ x: r, y: enc / EPS0 });
  }

  return {
    issues,
    readouts: [
      ro('qenc', 'Enclosed charge', e.qEnc * 1e6, 'μC', 2, { tone: e.qEnc === 0 ? 'dim' : e.qEnc < 0 ? 'neg' : 'normal' }),
      ro('flux', 'Net flux Φ', flux, 'N m² C⁻¹', 3, {
        tone: flux === 0 ? 'dim' : flux < 0 ? 'neg' : 'normal',
        sub: flux > 0 ? 'outward' : flux < 0 ? 'inward' : 'none'
      }),
      ro('area', 'Area 4πR²', area, 'm²', 3),
      ro('emean', 'Mean E⊥ = Φ/A', eMean, 'N/C', 3),
      ro('eps', 'ε₀ = q/Φ', e.qEnc === 0 ? 0 : e.qEnc / flux, 'F/m', 4)
    ],
    graph: singleSeriesGraph({
      title: 'Net flux against radius of the sphere',
      xLabel: 'R (cm)',
      yLabel: 'Φ (N m² C⁻¹)',
      seriesLabel: 'Φ',
      points,
      live: { x: R, y: flux },
      markers: [{ x: R, y: flux, label: formatQuantity(flux, 'N m²/C', 3), color: '#ffc65c' }]
    }),
    description: `A Gaussian sphere of radius ${R.toFixed(1)} centimetres encloses ${(e.qEnc * 1e6).toFixed(1)} microcoulomb. The net electric flux through it is ${spokenQuantity(flux, 'newton metre squared per coulomb', 3)}, ${flux > 0 ? 'outward' : flux < 0 ? 'inward' : 'zero'}.`,
    result: `The sphere of radius ${R.toFixed(1)} cm encloses ${(e.qEnc * 1e6).toFixed(1)} μC, so Φ = q/ε₀ = ${formatQuantity(flux, 'N m²/C', 3)} and the mean normal field is ${formatQuantity(eMean, 'N/C', 3)}.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const CX = 400;
const CY = 236;
const PX = 3.3; // pixels per centimetre

type V = { x: number; y: number };

/** Field direction (unnormalised) at p due to every charge; signs carry through. */
function fieldAt(p: V, charges: { q: number; x: number; y: number }[]): V {
  let ex = 0;
  let ey = 0;
  for (const c of charges) {
    const dx = p.x - c.x;
    const dy = p.y - c.y;
    const r2 = dx * dx + dy * dy + 1e-6;
    const r3 = r2 * Math.sqrt(r2);
    ex += (c.q * dx) / r3;
    ey += (c.q * dy) / r3;
  }
  return { x: ex, y: ey };
}

interface Traced {
  d: string;
  /** +1 when the traversal runs along the field, −1 against it. */
  sense: 1 | -1;
}

interface Crossing {
  x: number;
  y: number;
  outward: boolean;
}

function trace(
  charges: { q: number; x: number; y: number }[],
  Rpx: number
): { lines: Traced[]; crossings: Crossing[] } {
  const lines: Traced[] = [];
  const crossings: Crossing[] = [];
  charges.forEach((c, ci) => {
    if (c.q === 0) return;
    const n = Math.max(4, Math.min(20, Math.round(Math.abs(c.q) * 1e6 * 2)));
    const sense: 1 | -1 = c.q > 0 ? 1 : -1;
    for (let i = 0; i < n; i += 1) {
      const a0 = ((i + 0.5) / n) * Math.PI * 2;
      let x = c.x + Math.cos(a0) * 17;
      let y = c.y + Math.sin(a0) * 17;
      let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      for (let step = 0; step < 260; step += 1) {
        const f = fieldAt({ x, y }, charges);
        const m = Math.hypot(f.x, f.y);
        if (m < 1e-12) break;
        const nx = x + ((f.x / m) * sense * 3.4);
        const ny = y + ((f.y / m) * sense * 3.4);
        // crossing of the sphere between (x,y) and (nx,ny)?
        const r0 = Math.hypot(x - CX, y - CY);
        const r1 = Math.hypot(nx - CX, ny - CY);
        if ((r0 - Rpx) * (r1 - Rpx) < 0) {
          const t = (Rpx - r0) / (r1 - r0);
          const outwardStep = r1 > r0;
          crossings.push({
            x: x + (nx - x) * t,
            y: y + (ny - y) * t,
            // along the field when sense = 1, so outward travel = outward flux
            outward: sense === 1 ? outwardStep : !outwardStep
          });
        }
        x = nx;
        y = ny;
        d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
        if (x < 24 || x > W - 24 || y < 84 || y > 406) break;
        if (charges.some((o, oi) => oi !== ci && Math.hypot(x - o.x, y - o.y) < 15)) break;
      }
      lines.push({ d, sense });
    }
  });
  return { lines, crossings };
}

function Stage({ params, set, control }: StageApi) {
  const q = num(params, 'q', 5);
  const Q = num(params, 'qOut', 4);
  const R = num(params, 'R', 25);
  const dCm = num(params, 'd', 0);
  const showLines = bool(params, 'showLines', true);
  const e = enclosure(params);
  const flux = e.qEnc / EPS0;

  const Rpx = R * PX;
  const qPos = { x: CX + dCm * PX, y: CY };
  const QPos = { x: CX + OUTSIDE_CM * PX, y: CY };

  const traced = useMemo(
    () =>
      showLines
        ? trace(
            [
              { q: q * 1e-6, ...qPos },
              { q: Q * 1e-6, ...QPos }
            ],
            Rpx
          )
        : { lines: [] as Traced[], crossings: [] as Crossing[] },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, Q, dCm, Rpx, showLines]
  );
  const outs = traced.crossings.filter((c) => c.outward).length;
  const ins = traced.crossings.length - outs;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <defs>
        <radialGradient id="gauss-glass" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#bfe9ff" stopOpacity={0.22} />
          <stop offset="0.7" stopColor="#6fb8e6" stopOpacity={0.07} />
          <stop offset="1" stopColor="#6fb8e6" stopOpacity={0.16} />
        </radialGradient>
        <linearGradient id="gauss-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a4d39" />
          <stop offset="1" stopColor="#0d3023" />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill="var(--board)" />
      <rect x={0} y={80} width={W} height={330} fill="url(#gauss-floor)" />
      {/* graticule: the axis the charges sit on, ticked every 10 cm from the centre */}
      <line x1={30} y1={CY} x2={W - 30} y2={CY} stroke="#8fae9e" strokeDasharray="5 5" />
      {Array.from({ length: 25 }, (_, i) => {
        const cm = (i - 12) * 5;
        const px = CX + cm * PX;
        if (px < 36 || px > W - 36) return null;
        const major = cm % 10 === 0;
        return (
          <g key={cm}>
            <line x1={px} y1={CY - (major ? 5 : 3)} x2={px} y2={CY + (major ? 5 : 3)} stroke="#5a7669" />
            {major && cm !== 0 ? (
              <text x={px} y={CY + 20} textAnchor="middle" style={{ fontSize: 11.5 }} fill="#b5c9bc" fontFamily="ui-monospace, monospace">
                {cm}
              </text>
            ) : null}
          </g>
        );
      })}

      {/* the Gaussian sphere — a glass shell with a bright rim */}
      <circle cx={CX} cy={CY} r={Rpx} fill="url(#gauss-glass)" />
      <circle cx={CX} cy={CY} r={Rpx} fill="none" stroke="#7fe0ff" strokeWidth={2.4} strokeDasharray="9 6" opacity={0.9} />
      <path
        d={`M ${CX - Rpx * 0.82} ${CY - Rpx * 0.4} A ${Rpx * 0.92} ${Rpx * 0.92} 0 0 1 ${CX - Rpx * 0.3} ${CY - Rpx * 0.88}`}
        stroke="#fff"
        strokeOpacity={0.45}
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
      <circle cx={CX} cy={CY} r={2.5} fill="#7fe0ff" />

      {/* field lines */}
      {traced.lines.map((l, i) => (
        <path key={i} d={l.d} fill="none" stroke={l.sense === 1 ? '#ffb4bd' : '#9cc5ff'} strokeOpacity={0.55} strokeWidth={1.3} />
      ))}
      {traced.crossings.map((c, i) => (
        <g key={i}>
          <circle cx={c.x} cy={c.y} r={4.6} fill={c.outward ? '#ffc65c' : '#7af0dc'} stroke="#061a11" strokeWidth={1} />
        </g>
      ))}

      <ChargeGlyph x={qPos.x} y={qPos.y} q={q} radius={14} />
      <ChargeGlyph x={QPos.x} y={QPos.y} q={Q} radius={14} />
      <text x={qPos.x} y={qPos.y - 26} textAnchor="middle" paintOrder="stroke" stroke="var(--board)" strokeWidth={4} style={{ fontSize: 13 }} fontWeight={650} fill={q >= 0 ? '#ff97a4' : '#8fc0ff'}>
        q = {q.toFixed(1)} μC
      </text>
      <text x={QPos.x} y={QPos.y - 26} textAnchor="middle" paintOrder="stroke" stroke="var(--board)" strokeWidth={4} style={{ fontSize: 13 }} fontWeight={650} fill={Q >= 0 ? '#ff97a4' : '#8fc0ff'}>
        Q = {Q.toFixed(1)} μC
      </text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eef4f1">
        Φ = q<tspan baselineShift="sub" style={{ fontSize: 12 }}>enc</tspan>/ε₀ = {formatQuantity(flux, 'N m²/C', 3)}
      </text>
      <text x={400} y={60} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
        encloses {(e.qEnc * 1e6).toFixed(1)} μC · q {e.insideCharge ? 'inside' : 'outside'} · Q {e.outsideEnclosed ? 'inside' : 'outside'}
      </text>
      {showLines ? (
        <text x={400} y={414} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
          crossings: <tspan fill="#ffc65c">{outs} out</tspan> · <tspan fill="#7af0dc">{ins} in</tspan>
        </text>
      ) : null}

      <Knob
        spec={control('q', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={90}
        y={420}
        radius={18}
        label="Charge q inside the sphere"
      />
      <DragX
        spec={control('R', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={280}
        y={438}
        length={240}
        mapping={{ toValue: (dx) => (dx / 240) * 45, invert: (r) => 280 + ((r - 5) / 45) * 240 }}
        label="Radius R of the Gaussian sphere"
      />
      <Knob
        spec={control('qOut', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={710}
        y={420}
        radius={18}
        label="Charge Q outside the sphere"
      />
    </svg>
  );
}

export default function GaussLawExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const e = enclosure(params);
        return (
          <>
            <ViewPill label="Φ" {...quantityParts(e.qEnc / EPS0, 'N m²/C', 3)} />
            <ViewPill label="q enc" {...quantityParts(e.qEnc, 'C', 2)} />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const e = enclosure(p);
        const flux = e.qEnc / EPS0;
        const eps = rows
          .map((row) => {
            const qq = Number(row.qenc) * 1e-6;
            const phi = Number(row.flux) * 1e4;
            return Math.abs(phi) < 1e-9 ? Number.NaN : qq / phi;
          })
          .filter((v) => Number.isFinite(v));
        const meanEps = eps.length ? eps.reduce((a, b) => a + b, 0) / eps.length / 1e-12 : Number.NaN;
        return {
          title: "Observation table — verification of Gauss's law",
          graph: { x: 'qenc', y: 'flux', fit: true, slope: '1/ε₀' },
          columns: [
            col('R', 'R', 'cm', 1),
            col('qenc', 'q enclosed', 'μC', 2),
            col('flux', 'Flux Φ', '×10⁴ N m² C⁻¹', 4),
            col('eps', 'ε₀ = q/Φ', '×10⁻¹² F m⁻¹', 3, true)
          ],
          capture: () => ({ R: num(p, 'R', 20), qenc: e.qEnc * 1e6, flux: flux / 1e4, eps: 0 }),
          derive: (row) => {
            const qq = Number(row.qenc) * 1e-6;
            const phi = Number(row.flux) * 1e4;
            return { ...row, eps: Math.abs(phi) < 1e-9 ? Number.NaN : qq / phi / 1e-12 };
          },
          comparison: {
            label: 'Vacuum permittivity',
            unit: '×10⁻¹² F m⁻¹',
            experimental: meanEps,
            theoretical: EPS0 / 1e-12,
            precision: 3
          },
          extraFoot: [
            { label: 'Radius independence', value: 'Record the same enclosed charge at two radii — the flux column does not change.' }
          ],
          captureHint: 'Change R, the offset or Q between readings, keeping the enclosed charge in view.'
        };
      }}
    />
  );
}

export { definition, education };
