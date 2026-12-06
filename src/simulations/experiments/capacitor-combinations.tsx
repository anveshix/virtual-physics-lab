import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { BatteryCell, Lead } from '@/components/instruments/Instruments';
import { PotentialKey, potentialScale } from '@/components/instruments/potential';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { quantityParts } from '@/utils/format';
import { col, num, ro, str, singleSeriesGraph } from './_shared';
import { FLOW_DISCLOSURE } from '@/lab/motion';
import { Knob, StageSegmented, type StageApi } from '@/components/controls/StageKit';

import { meta } from './capacitor-combinations.meta';

export { meta };

type Mode = 'series' | 'parallel' | 'mixed';
const MODE_NO: Record<Mode, number> = { series: 1, parallel: 2, mixed: 3 };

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
  accent: '#25d0ee',
  controls: [
    { kind: 'slider', key: 'c1', label: 'Capacitor C₁', symbol: 'C_1', unit: 'μF', min: 1, max: 20, step: 0.5, initial: 4, precision: 1, stage: { x: 70, y: 424, length: 0 } },
    { kind: 'slider', key: 'c2', label: 'Capacitor C₂', symbol: 'C_2', unit: 'μF', min: 1, max: 20, step: 0.5, initial: 6, precision: 1, stage: { x: 170, y: 424, length: 0 } },
    { kind: 'slider', key: 'c3', label: 'Capacitor C₃', symbol: 'C_3', unit: 'μF', min: 1, max: 20, step: 0.5, initial: 12, precision: 1, stage: { x: 270, y: 424, length: 0 } },
    {
      kind: 'segmented',
      key: 'mode',
      label: 'Arrangement',
      initial: 'series',
      options: [
        { value: 'series', label: 'Series' },
        { value: 'parallel', label: 'Parallel' },
        { value: 'mixed', label: 'Mixed' }
      ],
      stage: { x: 520, y: 432, length: 0 }
    },
    { kind: 'slider', key: 'V', label: 'Battery V', symbol: 'V', unit: 'V', min: 1, max: 24, step: 0.5, initial: 12, precision: 1, stage: { x: 740, y: 424, length: 0 } }
  ],
  defaults: { c1: 4, c2: 6, c3: 12, mode: 'series', V: 12 }
};

const education: EducationPack = {
  theory: [
    'Capacitors joined end to end form a series chain. The same charge Q sits on every capacitor, because the plates between neighbours are isolated and can only shift charge among themselves. The battery voltage divides in proportion to 1/C, so the smallest capacitor takes the largest share, and the equivalent capacitance is smaller than the smallest one.',
    'Capacitors joined across the same two points are in parallel. They share one potential difference V, each stores Q = CV, and the total charge is the sum. The equivalent capacitance is simply ΣC, larger than any of them — adding area to the plates.',
    'A mixed arrangement is solved in steps: collapse each parallel group into one capacitor, then treat the result as a series chain. The energy stored is U = ½ C_eq V² in every case, and it equals the sum of the energies of the individual capacitors.'
  ],
  formulas: [
    { tex: '\\frac{1}{C_{eq}} = \\frac{1}{C_1}+\\frac{1}{C_2}+\\frac{1}{C_3}', caption: 'Series: the same charge Q on each.' },
    { tex: 'C_{eq} = C_1 + C_2 + C_3', caption: 'Parallel: the same potential difference V across each.' },
    { tex: 'C_{eq} = \\frac{C_1 (C_2 + C_3)}{C_1 + C_2 + C_3}', caption: 'C₁ in series with the parallel pair C₂ ‖ C₃.' },
    { tex: 'U = \\tfrac{1}{2} C_{eq} V^{2} = \\tfrac{1}{2} Q V', caption: 'Energy stored by the whole combination.' }
  ],
  variables: [
    { symbol: 'C_{eq}', name: 'Equivalent capacitance', unit: 'F', note: '1 μF = 10⁻⁶ F' },
    { symbol: 'Q', name: 'Charge drawn from the battery', unit: 'C', note: 'Q = C_eq V' },
    { symbol: 'V_1, V_2, V_3', name: 'Potential difference across each capacitor', unit: 'V', note: 'Add to V in series' },
    { symbol: 'U', name: 'Energy stored', unit: 'J', note: '½ C V²' }
  ],
  procedure: [
    'Choose Series, set C₁ = 4, C₂ = 6, C₃ = 12 μF and V = 12 V; note C_eq and the voltage across each capacitor.',
    'Check that the three voltages add up to the battery voltage and that the charge is the same on each.',
    'Switch to Parallel and note that the voltages are equal while the charges differ.',
    'Switch to the mixed arrangement and verify C_eq with the formula.',
    'Record each arrangement in the notebook and compare the measured C_eq = Q/V with the formula.'
  ],
  precautions: [
    'Real capacitors must be discharged before they are rearranged; a charged capacitor can give a shock.',
    'Observe the polarity of electrolytic capacitors.',
    'Do not exceed the voltage rating of any capacitor, especially the smallest one in a series chain.',
    'Use consistent units — microfarads with volts give microcoulombs.'
  ],
  sourcesOfError: [
    'Leakage current across a real dielectric.',
    'Stray capacitance of the leads and the board.',
    'Tolerance on the marked values, which may be ±10 % or more.'
  ],
  tips: [
    'In series the smallest capacitor carries the largest voltage; in parallel the largest carries the largest charge.',
    'Make all three equal: series gives C/3, parallel gives 3C.'
  ],
  viva: [
    { q: 'Why is the equivalent capacitance of a series chain smaller than the smallest capacitor?', a: 'It is like increasing the separation of the plates: the voltages add while the charge stays the same, so Q/V is reduced.' },
    { q: 'What is common to capacitors in series, and what to those in parallel?', a: 'Series: the same charge. Parallel: the same potential difference.' },
    { q: 'How does the battery voltage divide in a series chain?', a: 'In inverse proportion to the capacitances, V_i = Q/C_i.' },
    { q: 'Is the energy stored in the combination equal to the sum of the individual energies?', a: 'Yes, in every arrangement; ½ C_eq V² equals Σ ½ C_i V_i².' },
    { q: 'Why must a capacitor be discharged before it is handled?', a: 'It can hold charge and energy long after the supply is removed, and may give a shock.' }
  ],
  resultTemplate:
    'The equivalent capacitance measured as Q/V agreed with the series, parallel and mixed formulas, and the voltage and charge shared out as predicted.'
};

/* ------------------------------------------------------------------- model */

interface Solved {
  ceq: number;
  q: number;
  q1: number;
  q2: number;
  q3: number;
  v1: number;
  v2: number;
  v3: number;
  u: number;
}

/** Capacitances in μF, V in volts; charges in μC, energy in μJ. */
export function solve(mode: Mode, c1: number, c2: number, c3: number, V: number): Solved {
  let ceq: number;
  let v1: number;
  let v2: number;
  let v3: number;
  let q1: number;
  let q2: number;
  let q3: number;
  if (mode === 'parallel') {
    ceq = c1 + c2 + c3;
    v1 = v2 = v3 = V;
    q1 = c1 * V;
    q2 = c2 * V;
    q3 = c3 * V;
    return { ceq, q: ceq * V, q1, q2, q3, v1, v2, v3, u: 0.5 * ceq * V * V };
  }
  if (mode === 'mixed') {
    const c23 = c2 + c3;
    ceq = (c1 * c23) / (c1 + c23);
    q1 = ceq * V;
    v1 = q1 / c1;
    v2 = v3 = V - v1;
    q2 = c2 * v2;
    q3 = c3 * v3;
    return { ceq, q: q1, q1, q2, q3, v1, v2, v3, u: 0.5 * ceq * V * V };
  }
  ceq = 1 / (1 / c1 + 1 / c2 + 1 / c3);
  const q = ceq * V;
  return { ceq, q, q1: q, q2: q, q3: q, v1: q / c1, v2: q / c2, v3: q / c3, u: 0.5 * ceq * V * V };
}

const modeOf = (params: ParamValues): Mode => {
  const m = str(params, 'mode', 'series');
  return m === 'parallel' || m === 'mixed' ? m : 'series';
};
const MODE_LABEL: Record<Mode, string> = { series: 'series', parallel: 'parallel', mixed: 'C₁ in series with C₂ ‖ C₃' };

function compute(params: ParamValues): ModelOutput {
  const mode = modeOf(params);
  const c1 = num(params, 'c1', 4);
  const c2 = num(params, 'c2', 6);
  const c3 = num(params, 'c3', 12);
  const V = num(params, 'V', 12);
  const s = solve(mode, c1, c2, c3, V);

  const issues: ValidationIssue[] = mergeIssues(
    validateRange('c1', 'C₁', c1, 1, 20),
    validateRange('c2', 'C₂', c2, 1, 20),
    validateRange('c3', 'C₃', c3, 1, 20),
    validateRange('V', 'Battery voltage', V, 1, 24)
  );

  const points: { x: number; y: number }[] = [];
  for (let c = 1; c <= 20.0001; c += 0.5) points.push({ x: c, y: solve(mode, c1, c, c3, V).ceq });

  return {
    issues,
    readouts: [
      ro('ceq', 'Equivalent C', s.ceq, 'μF', 3),
      ro('q', 'Charge from battery', s.q, 'μC', 3),
      ro('u', 'Energy stored', s.u, 'μJ', 3),
      ro('v1', 'V across C₁', s.v1, 'V', 3),
      ro('v2', 'V across C₂', s.v2, 'V', 3),
      ro('v3', 'V across C₃', s.v3, 'V', 3)
    ],
    graph: singleSeriesGraph({
      title: `Equivalent capacitance against C₂ (${MODE_LABEL[mode]})`,
      xLabel: 'C₂ (μF)',
      yLabel: 'C_eq (μF)',
      seriesLabel: 'C_eq',
      points,
      live: { x: c2, y: s.ceq },
      markers: [{ x: c2, y: s.ceq, label: `${s.ceq.toFixed(2)} μF`, color: '#ffc65c' }]
    }),
    description: `Capacitors of ${c1.toFixed(1)}, ${c2.toFixed(1)} and ${c3.toFixed(1)} microfarad connected in ${MODE_LABEL[mode]} across ${V.toFixed(1)} volts have an equivalent capacitance of ${s.ceq.toFixed(2)} microfarad. The battery supplies ${s.q.toFixed(1)} microcoulomb and the combination stores ${s.u.toFixed(1)} microjoule.`,
    result: `In the ${MODE_LABEL[mode]} arrangement C_eq = ${s.ceq.toFixed(3)} μF, the charge drawn from the ${V.toFixed(1)} V battery is ${s.q.toFixed(2)} μC and the energy stored is ${s.u.toFixed(2)} μJ; the voltages across C₁, C₂ and C₃ are ${s.v1.toFixed(2)}, ${s.v2.toFixed(2)} and ${s.v3.toFixed(2)} V.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const TOP = 180;
const BOT = 348;
const MID = (TOP + BOT) / 2;

/** One capacitor: two foil plates around a film dielectric, labelled with its charge. */
function Cap({
  x,
  y,
  vertical,
  name,
  c,
  v,
  q,
  qMax
}: {
  x: number;
  y: number;
  vertical: boolean;
  name: string;
  c: number;
  v: number;
  q: number;
  qMax: number;
}) {
  const glow = Math.min(1, q / Math.max(qMax, 1e-9));
  return (
    <g>
      <g transform={`translate(${x} ${y}) rotate(${vertical ? 90 : 0}) scale(1.3)`}>
        <ellipse cy={26} rx={30} ry={4} fill="#000" opacity={0.35} filter="url(#lab-soft)" />
        {/* the film body: dielectric glowing amber as it charges */}
        <rect x={-9} y={-22} width={18} height={44} rx={3} fill="#e6c27a" opacity={0.25 + 0.55 * glow} stroke="#8a6b2a" strokeWidth={0.8} />
        <rect x={-13} y={-24} width={5} height={48} rx={1.5} fill="url(#lab-metal)" stroke="#3a4656" />
        <rect x={8} y={-24} width={5} height={48} rx={1.5} fill="url(#lab-metal)" stroke="#3a4656" />
        <rect x={-12} y={-23} width={1.6} height={46} fill="#fff" opacity={0.5} />
        <rect x={9} y={-23} width={1.6} height={46} fill="#fff" opacity={0.5} />
      </g>
      <g transform={`translate(${vertical ? x + 34 : x} ${vertical ? y - 16 : y - 78})`}>
        <text textAnchor={vertical ? 'start' : 'middle'} style={{ fontSize: 13.5 }} fontWeight={700} fill="#eaf1f8">
          {name} = {c.toFixed(1)} μF
        </text>
        <text y={17} textAnchor={vertical ? 'start' : 'middle'} style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">
          {v.toFixed(2)} V
        </text>
        <text y={33} textAnchor={vertical ? 'start' : 'middle'} style={{ fontSize: 12.5 }} fill="#9fe6ff" fontFamily="ui-monospace, monospace">
          {q.toFixed(1)} μC
        </text>
      </g>
    </g>
  );
}

function Stage({ params, set, control }: StageApi) {
  const mode = modeOf(params);
  const c1 = num(params, 'c1', 4);
  const c2 = num(params, 'c2', 6);
  const c3 = num(params, 'c3', 12);
  const V = num(params, 'V', 12);
  const s = solve(mode, c1, c2, c3, V);
  const P = potentialScale([0, V]);
  const qMax = Math.max(s.q1, s.q2, s.q3, 1e-9);
  const flow = s.q > 0 ? s.q / 60 : undefined;
  const lead = (d: string, volts: number, key: string) => (
    <Lead key={key} d={d} live flow={flow} width={2.6} potential={P(volts)} />
  );

  const wires: React.ReactNode[] = [lead(`M 140 ${BOT} H 70 V ${TOP}`, V, 'a')];
  const caps: React.ReactNode[] = [];

  if (mode === 'series') {
    const xs = [250, 410, 570];
    wires.push(lead(`M 70 ${TOP} H ${xs[0] - 18}`, V, 'b'));
    wires.push(lead(`M ${xs[0] + 18} ${TOP} H ${xs[1] - 18}`, V - s.v1, 'c'));
    wires.push(lead(`M ${xs[1] + 18} ${TOP} H ${xs[2] - 18}`, V - s.v1 - s.v2, 'd'));
    wires.push(lead(`M ${xs[2] + 18} ${TOP} H 730 V ${BOT} H 200`, 0, 'e'));
    caps.push(
      <Cap key="1" x={xs[0]} y={TOP} vertical={false} name="C₁" c={c1} v={s.v1} q={s.q1} qMax={qMax} />,
      <Cap key="2" x={xs[1]} y={TOP} vertical={false} name="C₂" c={c2} v={s.v2} q={s.q2} qMax={qMax} />,
      <Cap key="3" x={xs[2]} y={TOP} vertical={false} name="C₃" c={c3} v={s.v3} q={s.q3} qMax={qMax} />
    );
  } else if (mode === 'parallel') {
    const xs = [250, 440, 630];
    wires.push(lead(`M 70 ${TOP} H ${xs[2]}`, V, 'b'));
    wires.push(lead(`M 200 ${BOT} H ${xs[2]}`, 0, 'c'));
    xs.forEach((x, i) => {
      wires.push(lead(`M ${x} ${TOP} V ${MID - 18}`, V, `t${i}`), lead(`M ${x} ${MID + 18} V ${BOT}`, 0, `u${i}`));
    });
    caps.push(
      <Cap key="1" x={xs[0]} y={MID} vertical name="C₁" c={c1} v={s.v1} q={s.q1} qMax={qMax} />,
      <Cap key="2" x={xs[1]} y={MID} vertical name="C₂" c={c2} v={s.v2} q={s.q2} qMax={qMax} />,
      <Cap key="3" x={xs[2]} y={MID} vertical name="C₃" c={c3} v={s.v3} q={s.q3} qMax={qMax} />
    );
  } else {
    const xs = [240, 440, 630];
    wires.push(lead(`M 70 ${TOP} H ${xs[0] - 18}`, V, 'b'));
    wires.push(lead(`M ${xs[0] + 18} ${TOP} H ${xs[2]}`, V - s.v1, 'c'));
    wires.push(lead(`M 200 ${BOT} H ${xs[2]}`, 0, 'd'));
    [xs[1], xs[2]].forEach((x, i) => {
      wires.push(lead(`M ${x} ${TOP} V ${MID - 18}`, V - s.v1, `t${i}`), lead(`M ${x} ${MID + 18} V ${BOT}`, 0, `u${i}`));
    });
    caps.push(
      <Cap key="1" x={xs[0]} y={TOP} vertical={false} name="C₁" c={c1} v={s.v1} q={s.q1} qMax={qMax} />,
      <Cap key="2" x={xs[1]} y={MID} vertical name="C₂" c={c2} v={s.v2} q={s.q2} qMax={qMax} />,
      <Cap key="3" x={xs[2]} y={MID} vertical name="C₃" c={c3} v={s.v3} q={s.q3} qMax={qMax} />
    );
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={86} width={740} height={312} rx={14} />
      {wires}
      <BatteryCell x={170} y={BOT} emf={V} live label="Battery" />
      {caps}
      <PotentialKey x={480} y={378} id="cap-potential" />
      <text x={400} y={36} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        C<tspan baselineShift="sub" style={{ fontSize: 12 }}>eq</tspan> = {s.ceq.toFixed(2)} μF · Q = {s.q.toFixed(1)} μC
      </text>
      <text x={400} y={62} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        {MODE_LABEL[mode]} · U = ½ C V² = {s.u.toFixed(1)} μJ
      </text>
      <Knob spec={control('c1', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={70} y={424} radius={16} label="Capacitance C1" />
      <Knob spec={control('c2', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={170} y={424} radius={16} label="Capacitance C2" />
      <Knob spec={control('c3', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={270} y={424} radius={16} label="Capacitance C3" />
      <StageSegmented spec={control('mode', 'segmented')} params={params} onChange={(k, v) => set(k, v)} x={520} y={436} segmentWidth={96} />
      <text x={16} y={474} style={{ fontSize: 12.5 }} fill="#4a5b6e">{FLOW_DISCLOSURE}</text>
      <Knob spec={control('V', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={740} y={424} radius={16} label="Battery voltage" />
    </svg>
  );
}

export default function CapacitorCombinationsExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const s = solve(modeOf(params), num(params, 'c1', 4), num(params, 'c2', 6), num(params, 'c3', 12), num(params, 'V', 12));
        return (
          <>
            <ViewPill label="C eq" {...quantityParts(s.ceq * 1e-6, 'F', 3)} />
            <ViewPill label="Q" {...quantityParts(s.q * 1e-6, 'C', 3)} />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const mode = modeOf(p);
        const s = solve(mode, num(p, 'c1', 4), num(p, 'c2', 6), num(p, 'c3', 12), num(p, 'V', 12));
        const modeFrom = (row: Record<string, number | string>): Mode =>
          Number(row.mode) === 2 ? 'parallel' : Number(row.mode) === 3 ? 'mixed' : 'series';
        const theory = (row: Record<string, number | string>) =>
          solve(modeFrom(row), Number(row.c1), Number(row.c2), Number(row.c3), Number(row.V)).ceq;
        const exp = rows.map((r) => Number(r.q) / Number(r.V)).filter((v) => Number.isFinite(v));
        const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : Number.NaN);
        return {
          title: 'Observation table — equivalent capacitance',
          graph: { x: 'ceqT', y: 'ceq', fit: true, slope: '1' },
          columns: [
            col('mode', 'arrangement (1 series, 2 parallel, 3 mixed)', '', 0),
            col('c1', 'C₁', 'μF', 1),
            col('c2', 'C₂', 'μF', 1),
            col('c3', 'C₃', 'μF', 1),
            col('V', 'V', 'V', 1),
            col('q', 'Q drawn', 'μC', 2),
            col('ceq', 'C_eq = Q/V', 'μF', 3, true),
            col('ceqT', 'C_eq (formula)', 'μF', 3, true)
          ],
          capture: () => ({
            mode: MODE_NO[mode],
            c1: num(p, 'c1', 4),
            c2: num(p, 'c2', 6),
            c3: num(p, 'c3', 12),
            V: num(p, 'V', 12),
            q: s.q,
            ceq: 0,
            ceqT: 0
          }),
          derive: (row) => ({ ...row, ceq: Number(row.q) / Number(row.V), ceqT: theory(row) }),
          comparison: {
            label: 'Equivalent capacitance',
            unit: 'μF',
            experimental: mean(exp),
            theoretical: mean(rows.map(theory)),
            precision: 3
          },
          extraFoot: [{ label: 'Series rule', value: 'The voltages across the capacitors add up to the battery voltage.' }],
          captureHint: 'Record each arrangement with different capacitor values.'
        };
      }}
    />
  );
}

export { definition, education };
