import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { CONSTANTS } from '@/physics-engine/constants';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { col, num, ro, str } from './_shared';
import { Knob, StageSegmented, type StageApi } from '@/components/controls/StageKit';

import { meta } from './magnetic-materials.meta';

export { meta };

const MU0 = CONSTANTS.MU_0;
const T_CURIE = 1043;

type Kind = 'dia' | 'para' | 'soft' | 'hard';

interface Material {
  label: string;
  name: string;
  /** Maximum applied field of the sweep, A/m. */
  hMax: number;
  chi?: number;
  ms?: number;
  hc?: number;
  a?: number;
}

const MATERIALS: Record<Kind, Material> = {
  dia: { label: 'Dia', name: 'Bismuth (diamagnetic)', hMax: 5e4, chi: -1.66e-4 },
  para: { label: 'Para', name: 'Aluminium (paramagnetic)', hMax: 5e4, chi: 2.2e-5 },
  soft: { label: 'Soft iron', name: 'Soft iron (ferromagnetic)', hMax: 2e3, ms: 1.7e6, hc: 60, a: 250 },
  hard: { label: 'Steel', name: 'Hardened steel (ferromagnetic)', hMax: 1.5e5, ms: 1.0e6, hc: 4e4, a: 2.5e4 }
};

/** Susceptibility for display: plain digits for large values, scientific only when tiny. */
const fmt = (x: number): string => (Math.abs(x) >= 100 ? x.toFixed(0) : x.toPrecision(3));

const kindOf = (params: ParamValues): Kind => {
  const k = str(params, 'material', 'soft');
  return k === 'dia' || k === 'para' || k === 'hard' ? k : 'soft';
};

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
  accent: '#9d8cff',
  controls: [
    {
      kind: 'slider',
      key: 'h',
      label: 'Applied field H',
      symbol: 'H',
      unit: '%',
      min: -100,
      max: 100,
      step: 1,
      initial: 60,
      precision: 0,
      hint: 'As a percentage of the largest field in the sweep for this material',
      stage: { x: 90, y: 424, length: 0 }
    },
    {
      kind: 'segmented',
      key: 'material',
      label: 'Specimen',
      initial: 'soft',
      options: (Object.keys(MATERIALS) as Kind[]).map((k) => ({ value: k, label: MATERIALS[k].label })),
      stage: { x: 400, y: 436, length: 0 }
    },
    {
      kind: 'segmented',
      key: 'branch',
      label: 'The field is',
      initial: 'falling',
      options: [
        { value: 'rising', label: 'Rising' },
        { value: 'falling', label: 'Falling' }
      ]
    },
    {
      kind: 'slider',
      key: 'temp',
      label: 'Temperature',
      symbol: 'T',
      unit: 'K',
      min: 300,
      max: 1200,
      step: 10,
      initial: 300,
      precision: 0,
      hint: 'Above the Curie point (1043 K) a ferromagnet becomes paramagnetic'
    }
  ],
  defaults: { h: 60, material: 'soft', branch: 'falling', temp: 300 }
};

const education: EducationPack = {
  theory: [
    'A material placed in a field H acquires a magnetisation M = χH, and the field inside is B = μ₀(H + M) = μ₀(1 + χ)H = μ₀μ_r H. Diamagnetic materials (bismuth, copper) have a small negative χ and are weakly repelled. Paramagnetic materials (aluminium, platinum) have a small positive χ and are weakly attracted, because their atomic moments partly line up with the field against thermal motion.',
    'Ferromagnetic materials (iron, cobalt, nickel) have χ of hundreds or thousands. Their atomic moments are locked together into domains, and an applied field makes the domains aligned with it grow. The magnetisation saturates when all are aligned, and it does not retrace its path when the field is reduced: a field-free specimen keeps a retentivity M_r, and a reverse field H_c, the coercivity, is needed to remove it. The loop traced is the hysteresis loop, and its area is the energy lost as heat in each cycle.',
    'Soft iron has a narrow loop — small coercivity, little loss, easy to magnetise and demagnetise — so it suits transformer cores and electromagnets. Steel has a wide loop with large retentivity and coercivity, so it keeps its magnetism and suits permanent magnets. Above the Curie temperature the domains break up and a ferromagnet behaves as a paramagnet, with χ = C/(T − T_c).'
  ],
  formulas: [
    { tex: 'B = \\mu_0 (H + M) = \\mu_0 \\mu_r H, \\qquad \\mu_r = 1 + \\chi', caption: 'Field inside a material.' },
    { tex: '\\chi = \\frac{M}{H}', caption: 'Magnetic susceptibility; |χ| ≪ 1 for dia- and paramagnets.' },
    { tex: '\\chi = \\frac{C}{T - T_c} \\quad (T > T_c)', caption: 'Curie–Weiss law above the Curie temperature.' },
    { tex: 'W = \\oint H\\, dB', caption: 'Energy lost per unit volume in one cycle: the area of the B–H loop.' }
  ],
  variables: [
    { symbol: 'H', name: 'Magnetising field', unit: 'A m⁻¹', note: 'Set by the current in the winding' },
    { symbol: 'M', name: 'Magnetisation', unit: 'A m⁻¹', note: 'Magnetic moment per unit volume' },
    { symbol: '\\chi', name: 'Magnetic susceptibility', unit: '—', note: 'Negative for diamagnets' },
    { symbol: '\\mu_r', name: 'Relative permeability', unit: '—', note: '1 + χ' },
    { symbol: 'M_r, H_c', name: 'Retentivity and coercivity', unit: 'A m⁻¹', note: 'M at H = 0 and H at M = 0' }
  ],
  procedure: [
    'Select the diamagnetic specimen, apply a field and note that M is negative; repeat for the paramagnetic specimen.',
    'Select soft iron, set the field to its maximum and read M and B; this is saturation.',
    'Reduce H to zero on the falling branch and read the retentivity M_r.',
    'Find the reverse field at which M falls to zero — the coercivity H_c.',
    'Repeat for steel and compare the width of the loops.',
    'Raise the temperature of the iron towards 1043 K and watch the loop collapse.'
  ],
  precautions: [
    'Demagnetise the specimen before starting a new run.',
    'Take readings on the same branch while comparing loops.',
    'Keep the specimen well away from other magnets and iron.',
    'Do not heat a magnet above its Curie point unless you intend to demagnetise it.'
  ],
  sourcesOfError: [
    'Eddy currents in a solid specimen, which broaden the loop at high frequency.',
    'Demagnetising fields from the ends of a rod, absent in a closed ring.',
    'Stray fields from nearby apparatus.'
  ],
  tips: [
    'Compare the arrow patterns: ordered for iron, random for aluminium, slightly opposed for bismuth.',
    'The area of the loop is the heat produced per cycle; soft iron wastes far less than steel.'
  ],
  viva: [
    { q: 'How do diamagnetic, paramagnetic and ferromagnetic materials differ?', a: 'χ is small and negative for diamagnets, small and positive for paramagnets, and large and positive for ferromagnets.' },
    { q: 'What is a magnetic domain?', a: 'A small region in a ferromagnet in which the atomic moments are all lined up in the same direction.' },
    { q: 'What do retentivity and coercivity mean?', a: 'Retentivity is the magnetisation left when the field is removed; coercivity is the reverse field needed to reduce it to zero.' },
    { q: 'Why is soft iron used for transformer cores and steel for permanent magnets?', a: 'Soft iron has a narrow loop (low loss, easily demagnetised); steel has large retentivity and coercivity and so stays magnetised.' },
    { q: 'What is the Curie temperature?', a: 'The temperature above which a ferromagnet loses its domains and behaves as a paramagnet.' }
  ],
  resultTemplate:
    'The diamagnetic specimen showed a small negative magnetisation, the paramagnetic a small positive one, and the ferromagnetic specimens traced hysteresis loops, narrow for soft iron and wide for steel.'
};

/* ------------------------------------------------------------------- model */

interface State {
  kind: Kind;
  mat: Material;
  H: number;
  M: number;
  B: number;
  chi: number;
  mur: number;
  ferro: boolean;
  ms: number;
  hc: number;
  mr: number;
  hMax: number;
}

/** Magnetisation of material `kind` in field H on the given branch at temperature T. */
function magnetisation(kind: Kind, H: number, rising: boolean, T: number): { M: number; ferro: boolean; ms: number; hc: number } {
  const m = MATERIALS[kind];
  if (m.chi !== undefined) return { M: m.chi * H, ferro: false, ms: 0, hc: 0 };
  if (T >= T_CURIE) {
    const chi = 2.2 / (T - T_CURIE + 1);
    return { M: chi * H, ferro: false, ms: 0, hc: 0 };
  }
  const f = (1 - T / T_CURIE) / (1 - 300 / T_CURIE);
  const ms = m.ms! * Math.max(0, f) ** 0.35;
  const hc = m.hc! * Math.max(0.05, f);
  const x = rising ? (H - hc) / m.a! : (H + hc) / m.a!;
  return { M: ms * Math.tanh(x), ferro: true, ms, hc };
}

function state(params: ParamValues): State {
  const kind = kindOf(params);
  const mat = MATERIALS[kind];
  const T = num(params, 'temp', 300);
  const rising = str(params, 'branch', 'falling') === 'rising';
  const H = (num(params, 'h', 60) / 100) * mat.hMax;
  const { M, ferro, ms, hc } = magnetisation(kind, H, rising, T);
  const B = MU0 * (H + M);
  const mr = ferro ? magnetisation(kind, 0, false, T).M : 0;
  return {
    kind,
    mat,
    H,
    M,
    B,
    chi: Math.abs(H) > 1e-9 ? M / H : mat.chi ?? 0,
    mur: Math.abs(H) > 1e-9 ? B / (MU0 * H) : 1,
    ferro,
    ms,
    hc,
    mr,
    hMax: mat.hMax
  };
}

function compute(params: ParamValues): ModelOutput {
  const s = state(params);
  const T = num(params, 'temp', 300);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('h', 'Applied field', num(params, 'h', 60), -100, 100),
    validateRange('temp', 'Temperature', T, 300, 1200)
  );
  if (s.mat.ms !== undefined && T >= T_CURIE) {
    issues.push({ field: 'temp', severity: 'warning', message: 'Above the Curie point the specimen is paramagnetic: no hysteresis, small susceptibility.' });
  }

  const up: { x: number; y: number }[] = [];
  const down: { x: number; y: number }[] = [];
  for (let i = -100; i <= 100; i += 2) {
    const H = (i / 100) * s.hMax;
    up.push({ x: H / 1e3, y: magnetisation(s.kind, H, true, T).M / 1e3 });
    down.push({ x: H / 1e3, y: magnetisation(s.kind, H, false, T).M / 1e3 });
  }
  const ferroNow = s.ferro;

  return {
    issues,
    readouts: [
      ro('h', 'Applied field H', s.H / 1e3, 'kA/m', 3),
      ro('m', 'Magnetisation M', s.M / 1e3, 'kA/m', 3, { tone: s.M < 0 ? 'neg' : 'normal' }),
      ro('b', 'Field inside B', s.B * 1e3, 'mT', 3),
      ro('chi', 'Susceptibility χ', s.chi, '', 3),
      ro('mur', 'Permeability μr', s.mur, '', 3),
      ro('mr', ferroNow ? 'Retentivity M_r' : 'Retentivity', s.mr / 1e3, 'kA/m', 3, { tone: ferroNow ? 'normal' : 'dim' }),
      ro('hc', ferroNow ? 'Coercivity H_c' : 'Coercivity', s.hc / 1e3, 'kA/m', 3, { tone: ferroNow ? 'normal' : 'dim' })
    ],
    graph: {
      title: `Magnetisation against applied field — ${s.mat.name}`,
      xLabel: 'H (kA/m)',
      yLabel: 'M (kA/m)',
      series: ferroNow
        ? [
            { key: 'up', label: 'H rising', color: '#7af0dc', points: up },
            { key: 'down', label: 'H falling', color: '#ffc65c', points: down }
          ]
        : [{ key: 'line', label: 'M = χH', color: '#9d8cff', points: up }],
      markers: [{ x: s.H / 1e3, y: s.M / 1e3, label: `M = ${(s.M / 1e3).toPrecision(3)} kA/m`, color: '#ff9ed6' }],
      live: { x: s.H / 1e3, y: s.M / 1e3 }
    },
    description: `${s.mat.name} in an applied field of ${spokenQuantity(s.H, 'ampere per metre', 3)} has a magnetisation of ${spokenQuantity(s.M, 'ampere per metre', 3)} and susceptibility ${s.chi.toPrecision(3)}. The field inside is ${spokenQuantity(s.B, 'tesla', 3)}.`,
    result: `${s.mat.name} at H = ${formatQuantity(s.H, 'A/m', 3)} has M = ${formatQuantity(s.M, 'A/m', 3)}, χ = ${s.chi.toPrecision(3)}, μ_r = ${s.mur.toPrecision(4)} and B = ${formatQuantity(s.B, 'T', 3)}.${ferroNow ? ` Retentivity ${formatQuantity(s.mr, 'A/m', 3)}, coercivity ${formatQuantity(s.hc, 'A/m', 3)}.` : ''}`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;

// fixed pseudo-random orientation of each domain, so the arrows do not jitter between renders
const ANGLES = Array.from({ length: 49 }, (_, i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * Math.PI * 2 - Math.PI);

function Stage({ params, set, control }: StageApi) {
  const s = state(params);
  const T = num(params, 'temp', 300);
  const rising = str(params, 'branch', 'falling') === 'rising';
  const mNorm = s.ferro ? s.M / Math.max(s.ms, 1e-9) : (Math.sign(s.M) || 0) * 0.14;
  const align = Math.min(1, Math.abs(mNorm));
  const maxM = s.ferro ? s.ms : Math.max(Math.abs((s.mat.chi ?? 1e-5) * s.hMax), 1e-9);
  const nTurns = 14;

  // the oscilloscope: normalised B–H trace of the whole loop
  const scr = { x: 560, y: 108, w: 200, h: 170 };
  const sx = (Hv: number) => scr.x + scr.w / 2 + (Hv / s.hMax) * (scr.w / 2 - 10);
  const sy = (Mv: number) => scr.y + scr.h / 2 - (Mv / Math.max(maxM, 1e-9)) * (scr.h / 2 - 12);
  const trace = (rise: boolean) => {
    const pts: string[] = [];
    for (let i = -100; i <= 100; i += 2) {
      const Hv = (i / 100) * s.hMax;
      pts.push(`${sx(Hv).toFixed(1)} ${sy(magnetisation(s.kind, Hv, rise, T).M).toFixed(1)}`);
    }
    return `M ${pts.join(' L ')}`;
  };

  const cx = 400;
  const cy = 228;
  const lens = 92;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <defs>
        <clipPath id="mm-lens"><circle cx={cx} cy={cy} r={lens - 4} /></clipPath>
        <radialGradient id="mm-crt" cx="0.5" cy="0.5" r="0.75">
          <stop offset="0" stopColor="#06231a" />
          <stop offset="1" stopColor="#010a07" />
        </radialGradient>
        <radialGradient id="mm-lensfill" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#1a412f" />
          <stop offset="1" stopColor="#0b1d15" />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill="var(--board)" />
      <rect x={0} y={396} width={W} height={H - 396} fill="url(#lab-bench)" />
      <rect x={0} y={396} width={W} height={3} fill="#889f94" opacity={0.6} />

      {/* the specimen: a closed ring wound with a magnetising coil */}
      <ellipse cx={170} cy={354} rx={88} ry={12} fill="#000" opacity={0.45} filter="url(#lab-soft)" />
      <ellipse cx={170} cy={236} rx={92} ry={92} fill="none" stroke="#2f3a35" strokeWidth={34} />
      <circle cx={170} cy={236} r={92} fill="none" stroke={s.ferro ? '#94a19b' : '#7d8481'} strokeWidth={30} />
      <circle cx={170} cy={236} r={92} fill="none" stroke="#fff" strokeOpacity={0.18} strokeWidth={8} strokeDasharray="1 600" />
      {Array.from({ length: nTurns * 2 }, (_, i) => {
        const a = (i / (nTurns * 2)) * Math.PI * 2;
        const x1 = 170 + Math.cos(a) * 74;
        const y1 = 236 + Math.sin(a) * 74;
        const x2 = 170 + Math.cos(a + 0.12) * 110;
        const y2 = 236 + Math.sin(a + 0.12) * 110;
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="url(#lab-copper)" strokeWidth={4.2} strokeLinecap="round" />;
      })}
      <text x={170} y={226} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={650} fill="#d0dfd8">H = nI</text>
      <text x={170} y={246} textAnchor="middle" style={{ fontSize: 13 }} fontWeight={700} fill="#ffd991" fontFamily="ui-monospace, monospace">{(s.H / 1e3).toFixed(s.hMax < 1e4 ? 2 : 1)} kA/m</text>
      <text x={170} y={360} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#dcebe0">Rowland ring · {s.mat.name}</text>

      {/* the magnified domains */}
      <circle cx={cx} cy={cy} r={lens + 5} fill="url(#lab-brass)" stroke="#6f5320" />
      <circle cx={cx} cy={cy} r={lens} fill="url(#mm-lensfill)" />
      <g clipPath="url(#mm-lens)">
        {ANGLES.map((a0, i) => {
          const col7 = i % 7;
          const row7 = Math.floor(i / 7);
          const x = cx - 78 + col7 * 26;
          const y = cy - 78 + row7 * 26;
          const base = s.ferro ? a0 * (1 - align) : a0 * (1 - Math.abs(mNorm));
          // positive M: arrows to the right; negative: to the left
          const ang = (mNorm >= 0 ? 0 : Math.PI) + base;
          const ca = Math.cos(ang) * 10;
          const sa = Math.sin(ang) * 10;
          const hot = s.ferro ? 0.4 + 0.6 * align : 0.5;
          return (
            <g key={i} opacity={hot}>
              <line x1={x - ca} y1={y - sa} x2={x + ca} y2={y + sa} stroke={s.ferro ? '#ffc65c' : '#8fb4dd'} strokeWidth={2.6} strokeLinecap="round" markerEnd="url(#ray-head-warm)" />
            </g>
          );
        })}
      </g>
      <circle cx={cx} cy={cy} r={lens} fill="url(#lab-glass)" opacity={0.18} />
      <text x={cx} y={cy - lens - 16} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={650} fill="#d0dfd8">atomic moments / domains, magnified</text>
      <text x={cx} y={cy + lens + 24} textAnchor="middle" style={{ fontSize: 13 }} fontWeight={700} fill="#ffd991" fontFamily="ui-monospace, monospace">
        {s.ferro ? `M/Ms = ${(s.M / Math.max(s.ms, 1e-9)).toFixed(2)}` : 'M/Ms ≈ 0'} · μr = {fmt(s.mur)}
      </text>

      {/* the oscilloscope screen showing M against H */}
      <rect x={scr.x - 12} y={scr.y - 12} width={scr.w + 24} height={scr.h + 40} rx={14} fill="url(#lab-ebonite)" stroke="#070d0a" strokeWidth={1.4} />
      <rect x={scr.x} y={scr.y} width={scr.w} height={scr.h} rx={8} fill="url(#mm-crt)" stroke="#0f3b2a" />
      {[1, 2, 3].map((i) => (
        <g key={i}>
          <line x1={scr.x + (i * scr.w) / 4} y1={scr.y} x2={scr.x + (i * scr.w) / 4} y2={scr.y + scr.h} stroke="#1c6a49" strokeOpacity={0.45} />
          <line x1={scr.x} y1={scr.y + (i * scr.h) / 4} x2={scr.x + scr.w} y2={scr.y + (i * scr.h) / 4} stroke="#1c6a49" strokeOpacity={0.45} />
        </g>
      ))}
      <line x1={scr.x} y1={scr.y + scr.h / 2} x2={scr.x + scr.w} y2={scr.y + scr.h / 2} stroke="#2fb67f" strokeOpacity={0.7} />
      <line x1={scr.x + scr.w / 2} y1={scr.y} x2={scr.x + scr.w / 2} y2={scr.y + scr.h} stroke="#2fb67f" strokeOpacity={0.7} />
      <path d={trace(true)} fill="none" stroke="#5dffb0" strokeOpacity={s.ferro ? 0.55 : 0.9} strokeWidth={s.ferro ? 1.6 : 2.4} style={{ filter: 'drop-shadow(0 0 3px #45d68b)' }} />
      {s.ferro ? <path d={trace(false)} fill="none" stroke="#5dffb0" strokeOpacity={0.55} strokeWidth={1.6} style={{ filter: 'drop-shadow(0 0 3px #45d68b)' }} /> : null}
      <circle cx={sx(s.H)} cy={sy(s.M)} r={5.5} fill="#fff" style={{ filter: 'drop-shadow(0 0 6px #b8ffe0)' }} />
      <text x={scr.x + scr.w - 6} y={scr.y + scr.h / 2 - 6} textAnchor="end" style={{ fontSize: 11.5 }} fill="#5dffb0" fontFamily="ui-monospace, monospace">H</text>
      <text x={scr.x + scr.w / 2 + 6} y={scr.y + 14} style={{ fontSize: 11.5 }} fill="#5dffb0" fontFamily="ui-monospace, monospace">M</text>
      <text x={scr.x + scr.w / 2} y={scr.y + scr.h + 20} textAnchor="middle" style={{ fontSize: 12 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
        {s.ferro ? `H ${rising ? 'rising' : 'falling'} · Mr = ${(s.mr / 1e3).toPrecision(3)} kA/m` : 'M = χH — a straight line'}
      </text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eef4f1">
        {s.mat.name}
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
        χ = {fmt(s.chi)} · B = {formatQuantity(s.B, 'T', 3)} · T = {T.toFixed(0)} K{s.mat.ms !== undefined && T >= T_CURIE ? ' (above Curie point)' : ''}
      </text>

      <Knob spec={control('h', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={90} y={424} radius={18} label="Applied field H as a percentage of the sweep" />
      <StageSegmented spec={control('material', 'segmented')} params={params} onChange={(k, v) => set(k, v)} x={400} y={436} segmentWidth={88} />
    </svg>
  );
}

export default function MagneticMaterialsExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const s = state(params);
        return (
          <>
            <ViewPill label="M" value={(s.M / 1e3).toPrecision(3)} unit="kA/m" />
            <ViewPill label="χ" value={s.chi.toPrecision(3)} unit="" />
          </>
        );
      }}
      notebook={({ params: p }) => {
        const s = state(p);
        return {
          title: 'Observation table — magnetisation of the specimen',
          graph: { x: 'h', y: 'm', fit: false },
          columns: [
            col('h', 'H', 'kA m⁻¹', 3),
            col('m', 'M', 'kA m⁻¹', 3),
            col('b', 'B', 'mT', 3),
            col('chi', 'χ = M/H', '', 3, true)
          ],
          capture: () => ({ h: s.H / 1e3, m: s.M / 1e3, b: s.B * 1e3, chi: 0 }),
          derive: (row) => ({ ...row, chi: Math.abs(Number(row.h)) > 1e-12 ? Number(row.m) / Number(row.h) : Number.NaN }),
          extraFoot: [{ label: 'Hysteresis', value: 'Record the same H on the rising and the falling branch — M differs for a ferromagnet.' }],
          captureHint: 'Change H, the branch or the specimen before each reading.'
        };
      }}
    />
  );
}

export { definition, education };
