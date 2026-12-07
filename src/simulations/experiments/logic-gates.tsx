import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './logic-gates.meta';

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
  accent: '#7fe0ff',
  controls: [
    { kind: 'slider', key: 'a', label: 'Input A (0 or 1)', symbol: 'A', unit: '', min: 0, max: 1, step: 1, initial: 1, precision: 0, stage: { x: 200, y: 424, length: 0 } },
    { kind: 'slider', key: 'b', label: 'Input B (0 or 1)', symbol: 'B', unit: '', min: 0, max: 1, step: 1, initial: 0, precision: 0, stage: { x: 600, y: 424, length: 0 } }
  ],
  defaults: { a: 1, b: 0 }
};

const education: EducationPack = {
  theory: [
    'Digital circuits use two levels only: 1 (high, a voltage near the supply) and 0 (low, near earth). A logic gate is a circuit whose output is a fixed Boolean function of its inputs, so its behaviour is completely described by a truth table listing the output for every combination of inputs.',
    'The basic gates are AND (output 1 only when all inputs are 1), OR (output 1 when any input is 1), and NOT (output the inverse of the input). Combining them gives NAND (the inverse of AND) and NOR (the inverse of OR), and XOR (1 when the inputs differ). Diodes and transistors make these gates: a diode conducting or not conducting gives AND or OR, a transistor used as a switch gives NOT.',
    'NAND and NOR are universal: any other gate, and any Boolean function, can be built from NAND gates alone or NOR gates alone. For example NOT A = A NAND A, and A AND B = (A NAND B) NAND (A NAND B). This is why integrated circuits are built mostly from NAND or NOR gates.'
  ],
  formulas: [
    { tex: 'Y_{AND} = A\\cdot B, \\qquad Y_{OR} = A + B, \\qquad Y_{NOT} = \\overline{A}', caption: 'Basic gates in Boolean algebra.' },
    { tex: 'Y_{NAND} = \\overline{A B}, \\qquad Y_{NOR} = \\overline{A + B}', caption: 'Inverted gates.' },
    { tex: 'Y_{XOR} = A\\oplus B = A\\overline{B} + \\overline{A}B', caption: 'Exclusive OR: 1 when the inputs are different.' },
    { tex: '\\overline{A}= A \\,\\text{NAND}\\, A', caption: 'NOT built from NAND (universality).' }
  ],
  variables: [
    { symbol: 'A, B', name: 'Inputs', unit: '0 or 1' },
    { symbol: 'Y', name: 'Output of a gate', unit: '0 or 1' },
    { symbol: '\\cdot, +, \\oplus', name: 'AND, OR and XOR operations', unit: '—' },
    { symbol: '\\overline{X}', name: 'Complement (NOT) of X', unit: '—' }
  ],
  procedure: [
    'Connect the inputs A and B to switches (or the logic-input pins) that give 0 V for 0 and +5 V for 1.',
    'Set A = 0 and B = 0; read each gate output on its LED or meter and record it.',
    'Repeat for A = 0, B = 1; then A = 1, B = 0; then A = 1, B = 1.',
    'Complete the truth table for AND, OR, NAND, NOR and XOR.',
    'Compare each recorded row with the table in the theory section.',
    'Build NOT from a NAND gate by joining its two inputs and check the result.'
  ],
  precautions: [
    'Do not connect an output directly to the supply or to earth; use the specified logic level.',
    'Keep unused inputs of a multi-input gate at their specified level; never leave them floating.',
    'Use the supply voltage specified for the logic family (usually 5 V).'
  ],
  sourcesOfError: [
    'Loose connections, which leave an input floating at an intermediate level.',
    'Propagation delay, so the output changes a little after the inputs change.',
    'Logic levels outside the defined ranges, which may give an unreliable output.'
  ],
  tips: [
    'NAND is the most useful: it is 0 only when every input is 1.',
    'XOR is 1 only when the inputs differ; it is the basis of binary addition.'
  ],
  viva: [
    { q: 'What is a logic gate?', a: 'A circuit that gives a fixed output for each combination of its binary inputs, described by a truth table.' },
    { q: 'What is the output of a NAND gate for inputs 1 and 1?', a: '0, because NAND is the inverse of AND.' },
    { q: 'Why are NAND and NOR called universal gates?', a: 'Any logic function can be built from NAND gates alone, or from NOR gates alone.' },
    { q: 'What does the XOR gate output?', a: '1 when the two inputs are different, and 0 when they are the same.' },
    { q: 'How is a NOT gate made from a NAND gate?', a: 'Connect both inputs of the NAND gate together to the signal; the output is the inverse of the input.' }
  ],
  resultTemplate:
    'The measured outputs of AND, OR, NAND, NOR and XOR gates agreed with their truth tables for all four combinations of inputs.'
};

/* ------------------------------------------------------------------- model */

const bit = (v: number) => (v >= 0.5 ? 1 : 0);

interface Lg {
  a: number;
  b: number;
  and: number;
  or: number;
  nand: number;
  nor: number;
  xor: number;
  not: number;
}

function lg(params: ParamValues): Lg {
  const a = bit(num(params, 'a', 1));
  const b = bit(num(params, 'b', 0));
  return { a, b, and: a & b, or: a | b, nand: 1 - (a & b), nor: 1 - (a | b), xor: a ^ b, not: 1 - a };
}

const ROWS: [number, number][] = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1]
];

function compute(params: ParamValues): ModelOutput {
  const d = lg(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('a', 'Input A', num(params, 'a', 1), 0, 1),
    validateRange('b', 'Input B', num(params, 'b', 0), 0, 1)
  );
  const outs: { key: 'and' | 'or' | 'nand' | 'nor' | 'xor'; label: string; color: string }[] = [
    { key: 'and', label: 'AND', color: '#7fe0ff' },
    { key: 'or', label: 'OR', color: '#45d68b' },
    { key: 'nand', label: 'NAND', color: '#ffb347' },
    { key: 'nor', label: 'NOR', color: '#ff9ba8' },
    { key: 'xor', label: 'XOR', color: '#c9a7ff' }
  ];
  const series = outs.map((o) => ({
    key: o.key,
    label: o.label,
    color: o.color,
    points: ROWS.map(([a, b], i) => {
      const v = lg({ a, b });
      return { x: i, y: v[o.key] };
    })
  }));
  return {
    issues,
    readouts: [
      ro('and', 'AND', d.and, '', 0, { sub: `A·B` }),
      ro('or', 'OR', d.or, '', 0, { sub: `A + B` }),
      ro('nand', 'NAND', d.nand, '', 0, { sub: `NOT(A·B)` }),
      ro('nor', 'NOR', d.nor, '', 0, { sub: `NOT(A + B)` }),
      ro('xor', 'XOR', d.xor, '', 0, { sub: `A ⊕ B` }),
      ro('not', 'NOT A', d.not, '', 0, { sub: `inverse of A` })
    ],
    graph: {
      title: 'Output of each gate for the four input rows',
      xLabel: 'row (AB = 00, 01, 10, 11)',
      yLabel: 'output',
      series,
      markers: [{ x: d.a * 2 + d.b, y: d.and, label: `AB = ${d.a}${d.b}`, color: '#ffc65c' }],
      live: { x: d.a * 2 + d.b, y: d.and }
    },
    description: `With A = ${d.a} and B = ${d.b}: AND gives ${d.and}, OR gives ${d.or}, NAND gives ${d.nand}, NOR gives ${d.nor}, XOR gives ${d.xor}, and NOT A gives ${d.not}.`,
    result: `A = ${d.a}, B = ${d.b}: AND ${d.and}, OR ${d.or}, NAND ${d.nand}, NOR ${d.nor}, XOR ${d.xor}, NOT A ${d.not}.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const TX = 110;
const COLS = ['AND', 'OR', 'NAND', 'NOR', 'XOR'];

function Led({ x, y, on, color }: { x: number; y: number; on: boolean; color: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={11} fill={on ? color : '#1b2a3b'} stroke={on ? '#fff' : '#33465c'} strokeWidth={on ? 1.4 : 1} opacity={on ? 1 : 0.9} />
      {on && <circle cx={x} cy={y} r={16} fill={color} opacity={0.18} />}
    </g>
  );
}

function Stage({ params, set, control }: StageApi) {
  const d = lg(params);
  const cur = d.a * 2 + d.b;
  const colour = ['#7fe0ff', '#45d68b', '#ffb347', '#ff9ba8', '#c9a7ff'];
  const vals = (a: number, b: number) => {
    const v = lg({ a, b });
    return [v.and, v.or, v.nand, v.nor, v.xor];
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={292} rx={12} />
      {/* truth table */}
      <text x={TX - 62} y={116} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">A</text>
      <text x={TX - 22} y={116} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">B</text>
      {COLS.map((c, j) => (
        <text key={c} x={TX + 62 + j * 92} y={116} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={650} fill={colour[j]}>{c}</text>
      ))}
      {ROWS.map(([a, b], i) => {
        const y = 140 + i * 30;
        const on = i === cur;
        const v = vals(a, b);
        return (
          <g key={i}>
            {on && <rect x={TX - 78} y={y - 18} width={560} height={26} rx={5} fill="#ffc65c" fillOpacity={0.14} stroke="#ffc65c" strokeOpacity={0.6} />}
            <text x={TX - 62} y={y} style={{ fontSize: 13 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{a}</text>
            <text x={TX - 22} y={y} style={{ fontSize: 13 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{b}</text>
            {v.map((o, j) => (
              <text key={j} x={TX + 62 + j * 92} y={y} textAnchor="middle" style={{ fontSize: 13 }} fontWeight={on ? 700 : 400} fill={o ? colour[j] : '#6b7d91'} fontFamily="ui-monospace, monospace">{o}</text>
            ))}
          </g>
        );
      })}

      {/* live outputs */}
      <text x={60} y={278} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Outputs for A = {d.a}, B = {d.b}</text>
      {[
        { l: 'AND', v: d.and, c: colour[0] },
        { l: 'OR', v: d.or, c: colour[1] },
        { l: 'NAND', v: d.nand, c: colour[2] },
        { l: 'NOR', v: d.nor, c: colour[3] },
        { l: 'XOR', v: d.xor, c: colour[4] },
        { l: 'NOT A', v: d.not, c: '#9fb3c8' }
      ].map((g, j) => {
        const x = 110 + j * 110;
        return (
          <g key={g.l}>
            <Led x={x} y={312} on={g.v === 1} color={g.c} />
            <text x={x} y={342} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#eaf1f8">{g.l}</text>
            <text x={x} y={360} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">= {g.v}</text>
          </g>
        );
      })}

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        A = {d.a} · B = {d.b} → row {cur + 1} of the truth table
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        XOR = A ⊕ B = {d.xor} · NAND = NOT(A·B) = {d.nand}
      </text>

      <Knob spec={control('a', 'slider')} params={params} onChange={(k, v) => set(k, bit(Number(v)))} x={200} y={424} radius={16} label="Input A (0 or 1)" />
      <Knob spec={control('b', 'slider')} params={params} onChange={(k, v) => set(k, bit(Number(v)))} x={600} y={424} radius={16} label="Input B (0 or 1)" />
    </svg>
  );
}

export default function LogicGatesExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = lg(params);
        return (
          <>
            <ViewPill label="AND" value={String(d.and)} unit="" />
            <ViewPill label="XOR" value={String(d.xor)} unit="" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = lg(p);
        const matches = rows.filter((r) => Number(r.and) === ((Number(r.a) & Number(r.b)) as number)).length;
        return {
          title: 'Observation table — logic gates',
          graph: { x: 'row', y: 'and', fit: false },
          columns: [col('a', 'A', '', 0), col('b', 'B', '', 0), col('and', 'AND', '', 0), col('or', 'OR', '', 0), col('nand', 'NAND', '', 0), col('nor', 'NOR', '', 0), col('xor', 'XOR', '', 0)],
          capture: () => ({ a: d.a, b: d.b, and: d.and, or: d.or, nand: d.nand, nor: d.nor, xor: d.xor }),
          comparison: { label: 'Rows of AND matching its truth table', unit: '', experimental: matches, theoretical: rows.length, precision: 0 },
          captureHint: 'Record all four rows (00, 01, 10, 11) to complete the truth table.'
        };
      }}
    />
  );
}

export { definition, education };
