import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { spokenQuantity } from '@/utils/format';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './radioactive-decay.meta';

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
  accent: '#45d68b',
  controls: [
    { kind: 'slider', key: 'th', label: 'Half-life T½', symbol: 'T½', unit: 's', min: 1, max: 60, step: 0.5, initial: 10, precision: 1, stage: { x: 160, y: 424, length: 0 } },
    { kind: 'slider', key: 't', label: 'Elapsed time t', symbol: 't', unit: 's', min: 0, max: 120, step: 0.5, initial: 15, precision: 1, stage: { x: 400, y: 424, length: 0 } },
    { kind: 'slider', key: 'n0', label: 'Initial nuclei N₀', symbol: 'N₀', unit: '×10³', min: 1, max: 100, step: 1, initial: 20, precision: 0, stage: { x: 640, y: 424, length: 0 } }
  ],
  defaults: { th: 10, t: 15, n0: 20 }
};

const education: EducationPack = {
  theory: [
    'Radioactive decay is a random process: each unstable nucleus has the same chance per unit time of decaying, and no outside influence — temperature, pressure or chemical state — changes it. So in a short time dt the number that decay is proportional to the number N present, dN = −λN dt. The constant λ is the decay constant.',
    'Integrating gives the exponential law N = N₀e^(−λt). The half-life T½ is the time in which half of the nuclei decay; after each further half-life the number is halved again, so N = N₀/2^(t/T½). T½ = ln 2/λ = 0.693/λ. The mean life τ = 1/λ is the average lifetime of a nucleus.',
    'The activity A = λN is the number of decays per second, measured in becquerel (1 Bq = 1 decay per second). It falls with the same exponential law as N. A graph of ln N against t is a straight line of slope −λ, which is how λ and so the half-life are found from measurements.'
  ],
  formulas: [
    { tex: '\\frac{dN}{dt} = -\\lambda N, \\qquad N = N_0 e^{-\\lambda t}', caption: 'Law of radioactive decay.' },
    { tex: 'T_{1/2} = \\frac{\\ln 2}{\\lambda} = 0.693\\,\\tau, \\qquad \\tau = \\frac{1}{\\lambda}', caption: 'Half-life and mean life.' },
    { tex: 'N = \\frac{N_0}{2^{\\,t/T_{1/2}}}', caption: 'The same law in terms of half-lives.' },
    { tex: 'A = \\lambda N = A_0 e^{-\\lambda t}, \\qquad \\ln N = \\ln N_0 - \\lambda t', caption: 'Activity, and the straight-line form used for graphs.' }
  ],
  variables: [
    { symbol: '\\lambda', name: 'Decay constant', unit: 's⁻¹' },
    { symbol: 'T_{1/2}', name: 'Half-life', unit: 's', note: 'ln 2 / λ' },
    { symbol: '\\tau', name: 'Mean life', unit: 's', note: '1/λ' },
    { symbol: 'N', name: 'Number of undecayed nuclei', unit: '—' },
    { symbol: 'A', name: 'Activity', unit: 'Bq', note: 'λN, decays per second' }
  ],
  procedure: [
    'Set the half-life and the initial number of nuclei N₀.',
    'Move the time to 0 and note N = N₀ with all nuclei undecayed.',
    'Increase t in equal steps and record the number remaining at each time.',
    'Plot N against t and check that the curve falls by half in every interval T½.',
    'Calculate ln N for each reading and plot it against t.',
    'Find the slope of the straight line; its magnitude is λ. Compare T½ = 0.693/λ with the value set.'
  ],
  precautions: [
    'Subtract the background count rate in a real experiment.',
    'Count for long enough that the statistical scatter (about √N) is small.',
    'Handle real radioactive sources only with tongs and for the shortest time.'
  ],
  sourcesOfError: [
    'Statistical fluctuation, because decay is random.',
    'Background radiation counted along with the source.',
    'Dead time of the counter at high count rates.'
  ],
  tips: [
    'After 10 half-lives only about 0.1 % remains.',
    'At t = τ the number has fallen to 1/e, about 37 %.'
  ],
  viva: [
    { q: 'What is the half-life?', a: 'The time in which half of the radioactive nuclei in a sample decay.' },
    { q: 'How are the half-life and decay constant related?', a: 'T½ = ln 2/λ = 0.693/λ.' },
    { q: 'Does temperature change the decay rate?', a: 'No. Radioactive decay is a nuclear process and does not depend on temperature, pressure or chemical form.' },
    { q: 'What is activity and what is its unit?', a: 'The number of disintegrations per second, A = λN; the unit is the becquerel.' },
    { q: 'What is the mean life?', a: 'The average lifetime of a nucleus, τ = 1/λ, which is 1.44 times the half-life.' }
  ],
  resultTemplate:
    'The number of undecayed nuclei fell exponentially; ln N against t was a straight line of slope −λ, and T½ = 0.693/λ agreed with the half-life of the sample.'
};

/* ------------------------------------------------------------------- model */

interface Dk {
  th: number;
  t: number;
  n0: number;
  lam: number;
  tau: number;
  n: number;
  a: number;
  a0: number;
  frac: number;
  halves: number;
}

function dk(params: ParamValues, tOverride?: number): Dk {
  const th = num(params, 'th', 10);
  const t = tOverride ?? num(params, 't', 15);
  const n0 = num(params, 'n0', 20) * 1e3;
  const lam = Math.LN2 / th;
  const n = n0 * Math.exp(-lam * t);
  return { th, t, n0, lam, tau: 1 / lam, n, a: lam * n, a0: lam * n0, frac: n / n0, halves: t / th };
}

function compute(params: ParamValues): ModelOutput {
  const d = dk(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('th', 'Half-life', d.th, 1, 60),
    validateRange('t', 'Time', d.t, 0, 120),
    validateRange('n0', 'Initial nuclei', d.n0 / 1e3, 1, 100)
  );
  const tmax = Math.max(6 * d.th, 1);
  const pts: { x: number; y: number }[] = [];
  for (let k = 0; k <= 160; k += 1) {
    const t = (tmax * k) / 160;
    pts.push({ x: t, y: dk(params, t).n });
  }
  const inside = d.t <= tmax;
  return {
    issues,
    readouts: [
      ro('lam', 'Decay constant λ', d.lam, 's⁻¹', 4),
      ro('tau', 'Mean life τ', d.tau, 's', 4),
      ro('n', 'Undecayed nuclei N', d.n, '', 5),
      ro('frac', 'Fraction remaining', d.frac * 100, '%', 4),
      ro('halves', 'Half-lives elapsed', d.halves, '', 3),
      ro('a', 'Activity A', d.a, 'Bq', 4)
    ],
    graph: {
      title: 'Undecayed nuclei against time',
      xLabel: 't (s)',
      yLabel: 'N',
      series: [{ key: 'n', label: 'N = N₀e^(−λt)', color: '#45d68b', points: pts }],
      markers: [1, 2, 3, 4, 5].map((k) => ({ x: k * d.th, y: d.n0 / 2 ** k, label: k === 1 ? 'N₀/2' : `N₀/${2 ** k}`, color: '#8497ad' })),
      live: inside ? { x: d.t, y: d.n } : undefined
    },
    description: `A sample of ${d.n0.toFixed(0)} nuclei with a half-life of ${d.th.toFixed(1)} seconds. After ${d.t.toFixed(1)} seconds, ${d.halves.toFixed(2)} half-lives, ${d.n.toFixed(0)} nuclei remain, ${(d.frac * 100).toFixed(1)} percent. The activity is ${spokenQuantity(d.a, 'becquerel', 3)}.`,
    result: `λ = ln 2/T½ = ${d.lam.toFixed(4)} s⁻¹, τ = ${d.tau.toFixed(2)} s. At t = ${d.t.toFixed(1)} s: N = ${d.n.toFixed(0)} (${(d.frac * 100).toFixed(2)} % of N₀), A = ${d.a.toFixed(1)} Bq.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const COLS = 20;
const ROWS = 8;

function Stage({ params, set, control }: StageApi) {
  const d = dk(params);
  const total = COLS * ROWS;
  const decayed = (1 - d.frac) * total;
  const dots = [];
  for (let i = 0; i < total; i += 1) {
    const rank = ((i * 7919) % total) + 0.5;
    const gone = rank < decayed;
    dots.push(
      <circle key={i} cx={74 + (i % COLS) * 16} cy={108 + Math.floor(i / COLS) * 16} r={5.2} fill={gone ? '#1f5c63' : '#ffb347'} fillOpacity={gone ? 0.55 : 1} stroke={gone ? '#2fa3b0' : '#ffe0a8'} strokeWidth={gone ? 0.8 : 1} />
    );
  }
  const k = Math.floor(d.halves + 1e-9);
  const bars = [0, 1, 2, 3, 4, 5];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      {dots}
      <circle cx={462} cy={112} r={5} fill="#ffb347" />
      <text x={474} y={116} style={{ fontSize: 12.5 }} fill="#eaf1f8">parent nucleus (undecayed)</text>
      <circle cx={462} cy={136} r={5} fill="#1f5c63" stroke="#2fa3b0" />
      <text x={474} y={140} style={{ fontSize: 12.5 }} fill="#eaf1f8">daughter (decayed)</text>
      <text x={462} y={176} style={{ fontSize: 13 }} fill="#ffd991" fontFamily="ui-monospace, monospace">N = {d.n.toFixed(0)}</text>
      <text x={462} y={198} style={{ fontSize: 13 }} fill="#9fe6ff" fontFamily="ui-monospace, monospace">decayed = {(d.n0 - d.n).toFixed(0)}</text>
      <text x={462} y={220} style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">(each dot = {(d.n0 / total).toFixed(0)} nuclei)</text>

      <text x={60} y={274} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Half-life ladder — each step halves the number</text>
      {bars.map((b) => {
        const h = 62 * 2 ** -b;
        const on = b === Math.min(k, 5);
        return (
          <g key={b}>
            <rect x={60 + b * 118} y={368 - h} width={84} height={h} rx={3} fill={on ? '#45d68b' : '#33465c'} />
            <text x={102 + b * 118} y={Math.min(364 - h - 0, 360) - 0} textAnchor="middle" style={{ fontSize: 12 }} fill={on ? '#45d68b' : '#9fb3c8'}>
              {b === 0 ? 'N₀' : `N₀/${2 ** b}`} · {(b * d.th).toFixed(0)} s
            </text>
          </g>
        );
      })}
      <text x={780} y={300} textAnchor="end" style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">A = {d.a.toFixed(0)} Bq</text>
      <text x={780} y={322} textAnchor="end" style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">λ = {d.lam.toFixed(4)} s⁻¹</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        t = {d.t.toFixed(1)} s = {d.halves.toFixed(2)} half-lives
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        N/N₀ = {(d.frac * 100).toFixed(1)} % · τ = {d.tau.toFixed(1)} s
      </text>

      <Knob spec={control('th', 'slider')} params={params} onChange={(kk, v) => set(kk, v)} x={160} y={424} radius={16} label="Half-life T½" />
      <Knob spec={control('t', 'slider')} params={params} onChange={(kk, v) => set(kk, v)} x={400} y={424} radius={16} label="Elapsed time t" />
      <Knob spec={control('n0', 'slider')} params={params} onChange={(kk, v) => set(kk, v)} x={640} y={424} radius={16} label="Initial nuclei N₀" />
    </svg>
  );
}

export default function RadioactiveDecayExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = dk(params);
        return (
          <>
            <ViewPill label="N" value={d.n.toFixed(0)} unit="" />
            <ViewPill label="A" value={d.a.toFixed(0)} unit="Bq" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = dk(p);
        const pts = rows.map((r) => ({ t: Number(r.t), y: Number(r.lnn) })).filter((q) => Number.isFinite(q.t) && Number.isFinite(q.y));
        let slope = Number.NaN;
        if (pts.length >= 2) {
          const mt = pts.reduce((a, q) => a + q.t, 0) / pts.length;
          const my = pts.reduce((a, q) => a + q.y, 0) / pts.length;
          const sxx = pts.reduce((a, q) => a + (q.t - mt) ** 2, 0);
          if (sxx > 0) slope = pts.reduce((a, q) => a + (q.t - mt) * (q.y - my), 0) / sxx;
        }
        return {
          title: 'Observation table — radioactive decay',
          graph: { x: 't', y: 'lnn', fit: true },
          columns: [col('t', 't', 's', 1), col('n', 'N', '', 0), col('lnn', 'ln N', '', 4, true)],
          capture: () => ({ t: d.t, n: Math.round(d.n), lnn: 0 }),
          derive: (row) => ({ ...row, lnn: Math.log(Math.max(Number(row.n), 1)) }),
          comparison: { label: 'Decay constant λ (from slope)', unit: 's⁻¹', experimental: Number.isFinite(slope) ? -slope : Number.NaN, theoretical: d.lam, precision: 4 },
          captureHint: 'Record N at equal time steps, then plot ln N against t; the slope is −λ.'
        };
      }}
    />
  );
}

export { definition, education };
