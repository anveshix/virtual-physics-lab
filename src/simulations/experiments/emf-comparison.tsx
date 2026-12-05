import type { EducationPack, ExperimentDefinition, ParamValues } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs } from '@/components/shell/Viewport';
import { BatteryCell, Lead, MeterFace, MetreBridgeWire, Switch } from '@/components/instruments/Instruments';
import { PotentialKey, potentialScale } from '@/components/instruments/potential';
import { num, ro, meanOf } from './_shared';
import { DragX, type StageApi } from '@/components/controls/StageKit';

import { meta } from './emf-comparison.meta';
import { FLOW_DISCLOSURE } from '@/lab/motion';

export { meta };

const definition: ExperimentDefinition = {
  id: meta.id, slug: meta.slug, title: meta.title, shortTitle: meta.shortTitle, aim: meta.aim,
  unit: meta.unit, chapter: meta.chapter, kind: meta.kind, difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle, accent: '#25d0ee', practicalNo: meta.practicalNo,
  controls: [
    { kind: 'slider', key: 'emf1', label: 'EMF of cell E₁', symbol: '\\varepsilon_1', unit: 'V', min: 1.0, max: 2.5, step: 0.01, initial: 1.5, precision: 2 },
    { kind: 'slider', key: 'emf2', label: 'EMF of cell E₂', symbol: '\\varepsilon_2', unit: 'V', min: 1.0, max: 2.5, step: 0.01, initial: 1.2, precision: 2 },
    { kind: 'slider', key: 'driver', label: 'Driver cell emf', symbol: '\\varepsilon_D', unit: 'V', min: 2.6, max: 8, step: 0.1, initial: 4, precision: 1 },
    { kind: 'slider', key: 'l1', label: 'Balance length for E₁', symbol: 'l_1', unit: 'cm', min: 10, max: 100, step: 0.5, initial: 80, precision: 1 },
    { kind: 'slider', key: 'l2', label: 'Balance length for E₂', symbol: 'l_2', unit: 'cm', min: 10, max: 100, step: 0.5, initial: 64, precision: 1 }
  ],
  defaults: { emf1: 1.5, emf2: 1.2, driver: 4, l1: 80, l2: 64 }
};

const education: EducationPack = {
  theory: [
    'A potentiometer measures an emf by balancing it against a known potential drop along a uniform wire. At the balance point the galvanometer shows null deflection, so no current is drawn from the cell under test and its true emf, not its terminal voltage, is measured.',
    'Because the wire is uniform, the potential drop is directly proportional to its length. Two cells balanced against the same wire therefore give balance lengths in the ratio of their emfs.',
    'A driver cell of higher emf than either test cell maintains a steady current through the wire, and a rheostat keeps that current constant so that both measurements use the same potential gradient.'
  ],
  formulas: [
    { tex: '\\frac{\\varepsilon_1}{\\varepsilon_2} = \\frac{l_1}{l_2}', caption: 'Comparison of two emfs.' },
    { tex: '\\varepsilon = k l', caption: 'emf equals potential gradient times balance length.' },
    { tex: 'k = \\frac{\\varepsilon_D}{L}', caption: 'Potential gradient for a uniform wire.' }
  ],
  variables: [
    { symbol: 'l_1', name: 'Balance length for E₁', unit: 'cm' },
    { symbol: 'l_2', name: 'Balance length for E₂', unit: 'cm' },
    { symbol: 'k', name: 'Potential gradient', unit: 'V/cm' },
    { symbol: '\\varepsilon', name: 'EMF', unit: 'V' }
  ],
  procedure: [
    'Connect the driver cell, rheostat and key in series with the potentiometer wire and set a steady current.',
    'Connect cell E₁ through the two-way key and slide the jockey until the galvanometer shows null deflection. Record l₁.',
    'Switch the two-way key to cell E₂, keeping the driver current unchanged, and record l₂.',
    'Repeat the pair of readings several times and compute ε₁/ε₂ = l₁/l₂.'
  ],
  precautions: ['The driver emf must exceed both test emfs.', 'The rheostat must not be disturbed between the two readings.', 'The positive terminals of both cells go to the positive end of the wire.', 'Tap the jockey instead of sliding it.'],
  tips: ['If no null point is found, the driver current is too low or the cell connections are reversed.'],
  viva: [
    { q: 'Why does a potentiometer measure emf rather than terminal voltage?', a: 'At null deflection no current flows through the cell, so there is no internal drop to subtract.' },
    { q: 'Why must the driver emf be larger than both test emfs?', a: 'Otherwise the total potential drop along the wire is less than the cell emf and no balance point exists.' },
    { q: 'Why must the rheostat stay fixed between the two readings?', a: 'So that the potential gradient k is the same for both cells and cancels in the ratio.' },
    { q: 'What is the advantage over a voltmeter?', a: 'A voltmeter draws current and reads V = ε − Ir, which is always less than the emf.' }
  ],
  resultTemplate: 'The ratio of the emfs of the two cells is ε₁/ε₂ = l₁/l₂ = … .'
};

function compute(params: ParamValues): ModelOutput {
  const emf1 = num(params, 'emf1', 1.5);
  const emf2 = num(params, 'emf2', 1.2);
  const driver = num(params, 'driver', 4);
  const l1 = num(params, 'l1', 80);
  const l2 = num(params, 'l2', 64);
  const k = driver / 100;
  const measuredRatio = l1 / l2;
  const trueRatio = emf1 / emf2;
  const expectedL2 = l1 * (emf2 / emf1);
  const points: { x: number; y: number }[] = [];
  for (let l = 10; l <= 100; l += 1) points.push({ x: l, y: l * (emf2 / emf1) });

  return {
    readouts: [
      ro('ratio', 'Measured ratio l₁/l₂', measuredRatio, '\u2014', 4),
      ro('true', 'Actual ratio ε₁/ε₂', trueRatio, '\u2014', 4, { tone: Math.abs(measuredRatio - trueRatio) / trueRatio > 0.02 ? 'alert' : 'normal' }),
      ro('l1', 'Balance length l₁', l1, 'cm', 1),
      ro('l2', 'Balance length l₂', l2, 'cm', 1),
      ro('l2e', 'Expected l₂', expectedL2, 'cm', 1),
      ro('k', 'Potential gradient', k, 'V/cm', 4),
      ro('e1', 'E₁ from k·l₁', k * l1, 'V', 3),
      ro('e2', 'E₂ from k·l₂', k * l2, 'V', 3)
    ],
    graph: {
      title: 'Balance length for E₂ against balance length for E₁',
      xLabel: 'l₁ (cm)', yLabel: 'l₂ (cm)',
      series: [{ key: 'l2', label: 'l₂', color: '#25d0ee', points }]
    },
    live: { x: l1, y: l2 },
    description: `With a potential gradient of ${k.toFixed(4)} volt per centimetre, cell E₁ balances at ${l1.toFixed(1)} cm and cell E₂ at ${l2.toFixed(1)} cm, giving a ratio of ${measuredRatio.toFixed(4)} against the actual ratio of ${trueRatio.toFixed(4)}.`,
    result: `\u03b5\u2081/\u03b5\u2082 = l\u2081/l\u2082 = ${l1.toFixed(1)}/${l2.toFixed(1)} = ${measuredRatio.toFixed(4)}. The actual ratio of the two cells is ${trueRatio.toFixed(4)}, a difference of ${((measuredRatio / trueRatio - 1) * 100).toFixed(2)}%.`,
    issues: Math.abs(measuredRatio - trueRatio) / trueRatio > 0.02
      ? [{ field: 'l2', severity: 'warning', message: `The readings imply a ratio ${(measuredRatio / trueRatio * 100 - 100) >= 0 ? '+' : ''}${((measuredRatio / trueRatio - 1) * 100).toFixed(1)}% away from the actual cells. A balanced reading for E\u2082 would be ${expectedL2.toFixed(1)} cm.` }]
      : []
  };
}

function Stage({ params, set, control }: StageApi) {
  const emf1 = num(params, 'emf1', 1.5);
  const emf2 = num(params, 'emf2', 1.2);
  const driver = num(params, 'driver', 4);
  const l1 = num(params, 'l1', 80);
  const l2 = num(params, 'l2', 64);
  const wireOk = driver > Math.max(emf1, emf2);
  const k = driver / 100; // V per cm along the wire
  // The galvanometer compares E₁ (key thrown to E₁) with the wire at the jockey; ±8 cm is full scale.
  const off = (emf1 - k * l1) / (k * 8);
  const deflection = Math.max(-1, Math.min(1, off));
  const nulled = Math.abs(off) < 0.02;
  const iG = nulled ? 0 : -off;

  const WIRE_Y = 282;
  const A = 120;
  const jx = A + (l1 / 100) * 620;
  const vA = 100 * k;
  const P = potentialScale([vA, 0]);
  const leads: { d: string; v: number; flow: number }[] = [
    // Driver loop: + → A … wire … B → K₁ → −.
    { d: `M${A} ${WIRE_Y} V420 H228`, v: vA, flow: -1 },
    { d: 'M288 420 H354', v: 0, flow: -1 },
    { d: `M406 420 H740 V${WIRE_Y}`, v: 0, flow: -1 },
    // Cell loop: both + terminals to A; the two-way key picks which − goes to G and the jockey.
    { d: `M${A} ${WIRE_Y} V150 H150`, v: vA, flow: 0 },
    { d: 'M150 150 H178', v: vA, flow: 0 },
    { d: 'M150 150 V96 H178', v: vA, flow: 0 },
    { d: 'M238 150 H320', v: vA - emf1, flow: iG },
    { d: 'M238 96 H320', v: vA - emf2, flow: 0 },
    { d: 'M400 123 H442', v: vA - emf1, flow: iG },
    { d: `M470 151 V214 H${jx} V${WIRE_Y - 30}`, v: vA - k * l1, flow: iG }
  ];

  return (
    <svg viewBox="0 0 900 520" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <text x={450} y={34} textAnchor="middle" style={{ fontSize: 14 }} fill="#eaf1f8" fontWeight={600}>
        Potentiometer comparison of two cells
      </text>
      <MetreBridgeWire x={A} y={WIRE_Y} length={620} jockeyCm={l1} live={wireOk} showScale />
      <text x={A - 8} y={WIRE_Y + 4} textAnchor="end" style={{ fontSize: 12.5 }} fill="#8497ad">A</text>
      <text x={748} y={WIRE_Y + 4} style={{ fontSize: 12.5 }} fill="#8497ad">B</text>
      <g transform={`translate(${A + (l2 / 100) * 620} 0)`}>
        <line x1={0} y1={WIRE_Y - 8} x2={0} y2={WIRE_Y - 30} stroke="#9d8cff" strokeWidth={2} strokeDasharray="4 3" />
        <text y={WIRE_Y - 40} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9d8cff" fontFamily="ui-monospace, monospace">l₂ = {l2.toFixed(1)}</text>
      </g>
      <text x={jx + 10} y={WIRE_Y - 34} textAnchor="start" style={{ fontSize: 12.5 }} fill="#ffc65c" fontFamily="ui-monospace, monospace">
        l₁ = {l1.toFixed(1)}
      </text>

      {/* Driver loop below the wire. */}
      <BatteryCell x={258} y={420} emf={driver} live={wireOk} label="driver" />
      <Switch x={380} y={420} closed live label={'K\u2081'} />

      {/* The two cells, with a two-way key thrown to E₁. */}
      <BatteryCell x={208} y={150} emf={emf1} live label="E₁" />
      <BatteryCell x={208} y={96} emf={emf2} live label="E₂" />
      <circle cx={320} cy={150} r={4} fill="#ffc65c" />
      <circle cx={320} cy={96} r={4} fill="#4a5c72" />
      <circle cx={400} cy={123} r={4} fill="#ffc65c" />
      <line x1={400} y1={123} x2={320} y2={150} stroke="#ffc65c" strokeWidth={2.4} strokeLinecap="round" />
      <text x={360} y={190} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">two-way key → E₁</text>
      {leads.map((l, n) => (
        <Lead key={n} d={l.d} live={l.flow !== 0} flow={l.flow} potential={P(l.v)} width={2.2} />
      ))}
      <MeterFace x={470} y={123} scale={0.55} deflection={deflection} symbol="G" zeroCentre value={nulled ? 'null' : `${(deflection * 30).toFixed(0)} div`} />
      <text x={470} y={170} textAnchor="middle" style={{ fontSize: 12.5 }} fill={nulled ? '#45d68b' : '#ffc65c'}>
        {nulled ? 'null deflection' : 'move the jockey to the null'}
      </text>
      <text x={450} y={490} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8fa3b8">
        ε₁/ε₂ = l₁/l₂ = {l1.toFixed(1)}/{l2.toFixed(1)} = {(l1 / l2).toFixed(4)} · gradient {k.toFixed(4)} V/cm
      </text>
      <PotentialKey x={620} y={470} id="emf-potential" />
      <text x={16} y={510} style={{ fontSize: 12.5 }} fill="#4a5b6e">{FLOW_DISCLOSURE}</text>
      {/* Two jockeys on the potentiometer wire: one for each cell. */}
      <DragX
        spec={control('l1', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={120}
        y={324}
        length={620}
        mapping={{ toValue: (dx) => (dx / 620) * 100, invert: (cm) => 120 + (cm / 100) * 620 }}
        label="Balance length l₁ for E₁ — drag the jockey"
      />
      <DragX
        spec={control('l2', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={120}
        y={360}
        length={620}
        mapping={{ toValue: (dx) => (dx / 620) * 100, invert: (cm) => 120 + (cm / 100) * 620 }}
        label="Balance length l₂ for E₂ — drag the jockey"
      />
        </svg>
  );
}

export default function EmfComparisonExperiment() {
  return (
    <PhysicsExperiment
      definition={definition} education={education} compute={compute}
      renderStage={(api) => <Stage {...api} />}
      notebook={({ params: p }) => {
        const l1 = num(p, 'l1', 80);
        const l2 = num(p, 'l2', 64);
        const emf1 = num(p, 'emf1', 1.5);
        const emf2 = num(p, 'emf2', 1.2);
        return {
          title: 'Observation table — comparison of EMFs',
          columns: [
            { key: 'l1', label: 'l₁', unit: 'cm', precision: 1 },
            { key: 'l2', label: 'l₂', unit: 'cm', precision: 1 },
            { key: 'ratio', label: 'l₁/l₂', unit: '—', precision: 4, derived: true }
          ],
          capture: () => ({ l1, l2, ratio: 0 }),
          derive: (row) => ({ ...row, ratio: Number(row.l1) / Number(row.l2) }),
          comparison: { label: 'ε₁/ε₂', unit: '—', experimental: Number.NaN, fromRows: meanOf('ratio'), theoretical: emf1 / emf2, precision: 4 }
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
