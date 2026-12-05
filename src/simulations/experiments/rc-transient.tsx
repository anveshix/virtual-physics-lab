import type { EducationPack, ExperimentDefinition, ParamValues } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { ViewPill, SvgDefs } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { BatteryCell, Lead, MeterFace, Resistor, TwoWayKey } from '@/components/instruments/Instruments';
import { PotentialKey, potentialScale } from '@/components/instruments/potential';
import { rcCharge, rcDischarge } from '@/physics-engine/circuits';
import { mergeIssues, validatePositive } from '@/physics-engine/validation';
import { spokenQuantity, formatQuantity } from '@/utils/format';
import { col, num, ro, str, timeConstantFromRows } from './_shared';
import { Knob, StageSegmented, type StageApi } from '@/components/controls/StageKit';

import { meta } from './rc-transient.meta';
import { FLOW_DISCLOSURE } from '@/lab/motion';

export { meta };

const definition: ExperimentDefinition = {
  id: meta.id, slug: meta.slug, title: meta.title, shortTitle: meta.shortTitle, aim: meta.aim,
  unit: meta.unit, chapter: meta.chapter, kind: meta.kind, difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle, accent: '#9d8cff',
  controls: [
    { kind: 'slider', key: 'emf', label: 'Supply voltage', symbol: 'V_0', unit: 'V', min: 1, max: 12, step: 0.5, initial: 6, precision: 1, onStage: true },
    { kind: 'slider', key: 'r', label: 'Resistance', symbol: 'R', unit: 'kΩ', min: 1, max: 200, step: 1, initial: 47, precision: 0, scale: 'log', onStage: true },
    { kind: 'slider', key: 'c', label: 'Capacitance', symbol: 'C', unit: 'µF', min: 1, max: 500, step: 1, initial: 100, precision: 0, scale: 'log', onStage: true },
    { kind: 'slider', key: 't', label: 'Time since the key was thrown', symbol: 't', unit: 's', min: 0, max: 60, step: 0.1, initial: 5, precision: 1, onStage: true },
    { kind: 'segmented', key: 'mode', label: 'Key position', initial: 'charge', options: [{ value: 'charge', label: 'Charge' }, { value: 'discharge', label: 'Discharge' }] }
  ],
  defaults: { emf: 6, r: 47, c: 100, t: 5, mode: 'charge' }
};

const education: EducationPack = {
  theory: [
    'When a capacitor is connected through a resistor to a source, charge does not appear on its plates instantly. The current is limited by the resistor, and as charge builds up the potential difference across the capacitor opposes the source, so the current falls. The result is an exponential approach to the supply voltage rather than a jump.',
    'The product RC has the dimensions of time and is called the time constant of the circuit. In one time constant the capacitor charges to about 63.2% of the supply voltage, and in five time constants it is within 1% of it — which is why 5RC is taken as the practical settling time.',
    'On discharge the same product governs the decay: the voltage falls to 1/e, about 36.8%, of its initial value in one time constant. The two curves are mirror images about the half-supply line only when the circuit is symmetric.',
    'Because the current is the rate of change of charge, the current curve is a decaying exponential in both cases, largest at the instant the key is thrown and falling to zero as the capacitor reaches its final state.'
  ],
  formulas: [
    { tex: 'V = V_0\\left(1 - e^{-t/RC}\\right)', caption: 'Growth of voltage across a charging capacitor.' },
    { tex: 'V = V_0 e^{-t/RC}', caption: 'Decay of voltage across a discharging capacitor.' },
    { tex: '\\tau = RC', caption: 'Time constant of the circuit.' },
    { tex: 'I = \\frac{V_0}{R}e^{-t/RC}', caption: 'Current at any instant during charging.' },
    { tex: 'U = \\frac{1}{2}CV^2', caption: 'Energy stored in the capacitor.' }
  ],
  variables: [
    { symbol: 'V_0', name: 'Supply voltage', unit: 'V' },
    { symbol: 'V', name: 'Voltage across the capacitor', unit: 'V' },
    { symbol: 'R', name: 'Series resistance', unit: 'Ω' },
    { symbol: 'C', name: 'Capacitance', unit: 'F' },
    { symbol: '\\tau', name: 'Time constant', unit: 's', note: 'τ = RC' },
    { symbol: 'q', name: 'Charge on the capacitor', unit: 'C' }
  ],
  procedure: [
    'Connect the capacitor in series with the resistor and a voltmeter across the capacitor.',
    'Throw the key to the charging position and start the stopwatch at the same instant.',
    'Note the voltmeter reading every few seconds until it stops changing.',
    'Throw the key to the discharging position and repeat the readings.',
    'Plot V against t for both cases.',
    'Read off the time at which V reaches 0.632V₀ on the charging curve — that time is the time constant.',
    'Compare it with the product of the marked values of R and C.'
  ],
  precautions: [
    'Discharge the capacitor fully before starting a fresh charging run.',
    'Use a high-resistance voltmeter; a low-resistance one discharges the capacitor as it measures.',
    'Start the stopwatch at the instant the key is thrown, not afterwards.',
    'Observe the polarity marked on an electrolytic capacitor — reversing it destroys the capacitor.'
  ],
  sourcesOfError: [
    'The voltmeter draws current and so shortens the apparent time constant.',
    'Leakage across the dielectric of a real capacitor.',
    'Reaction time in starting the stopwatch and reading the meter together.',
    'The marked capacitance of an electrolytic capacitor can be 20% away from its true value.'
  ],
  tips: [
    'Set t equal to R×C and confirm the reading is 63.2% of the supply — that is the definition of the time constant.',
    'Multiply R by ten and watch the whole curve stretch by the same factor.'
  ],
  viva: [
    { q: 'What is the time constant of an RC circuit?', a: 'The product RC — the time in which the capacitor charges to 63.2% of the applied voltage, or discharges to 36.8% of its initial voltage.' },
    { q: 'Why does the charging current decrease with time?', a: 'The growing potential difference across the capacitor opposes the source, so the net voltage driving current through the resistor falls.' },
    { q: 'How long does a capacitor take to charge fully?', a: 'Strictly it never does; in practice after about five time constants it is within 1% of the supply voltage.' },
    { q: 'Does the time constant depend on the supply voltage?', a: 'No. It depends only on R and C.' },
    { q: 'What is the energy stored in a charged capacitor?', a: 'U = ½CV², which is half the energy drawn from the source; the other half is dissipated in the resistor.' }
  ],
  resultTemplate:
    'The voltage across the capacitor grows and decays exponentially, and the time at which it reaches 63.2% of the supply equals the product RC.'
};

function model(params: ParamValues) {
  const v0 = num(params, 'emf', 6);
  const r = num(params, 'r', 47) * 1000;
  const c = num(params, 'c', 100) * 1e-6;
  const t = num(params, 't', 5);
  const charging = str(params, 'mode', 'charge') === 'charge';

  const tau = r * c;
  const voltage = charging ? rcCharge(v0, r, c, t) : rcDischarge(v0, r, c, t);
  const current = charging ? ((v0 - voltage) / r) : -voltage / r;
  const charge = c * voltage;
  const energy = 0.5 * c * voltage * voltage;
  const fraction = v0 === 0 ? 0 : voltage / v0;

  return { v0, r, c, t, charging, tau, voltage, current, charge, energy, fraction };
}

function compute(params: ParamValues): ModelOutput {
  const m = model(params);

  const issues = mergeIssues(
    validatePositive('r', 'Resistance', m.r),
    validatePositive('c', 'Capacitance', m.c)
  );
  if (m.tau > 30) {
    issues.push({
      field: 'c',
      severity: 'info',
      message: `The time constant is ${m.tau.toFixed(1)} s, so the capacitor needs about ${(5 * m.tau).toFixed(0)} s to settle — longer than the 60 s sweep.`
    });
  }

  const charge: { x: number; y: number }[] = [];
  const discharge: { x: number; y: number }[] = [];
  for (let i = 0; i <= 120; i += 1) {
    const t = (i / 120) * 60;
    charge.push({ x: t, y: rcCharge(m.v0, m.r, m.c, t) });
    discharge.push({ x: t, y: rcDischarge(m.v0, m.r, m.c, t) });
  }

  return {
    readouts: [
      ro('v', 'Voltage across C', m.voltage, 'V', 3, { sub: `${(m.fraction * 100).toFixed(1)} % of V₀` }),
      ro('i', 'Current', m.current, 'A', 4, { tone: m.current < 0 ? 'neg' : 'normal' }),
      ro('tau', 'Time constant τ = RC', m.tau, 's', 3, { tone: 'normal' }),
      ro('t', 'Elapsed time t', m.t, 's', 2, { sub: `${(m.tau > 0 ? m.t / m.tau : 0).toFixed(2)} τ` }),
      ro('q', 'Charge q = CV', m.charge, 'C', 3),
      ro('u', 'Energy stored', m.energy, 'J', 4)
    ],
    graph: {
      title: 'Voltage across the capacitor against time',
      xLabel: 't (s)',
      yLabel: 'V (V)',
      series: [
        { key: 'charge', label: 'charging', color: '#25d0ee', points: charge },
        { key: 'discharge', label: 'discharging', color: '#ff6b7d', points: discharge, dashed: true }
      ],
      guides: [
        { axis: 'y', value: 0.632 * m.v0, label: '0.632 V₀', color: '#45d68b' },
        { axis: 'x', value: m.tau, label: 'τ', color: '#ffc65c' }
      ],
      live: { x: m.t, y: m.voltage }
    },
    issues,
    description: `A ${spokenQuantity(m.c, 'farad', 3)} capacitor is ${m.charging ? 'charging through' : 'discharging through'} a ${spokenQuantity(m.r, 'ohm', 3)} resistor from a ${m.v0.toFixed(1)} volt supply. After ${m.t.toFixed(1)} second the capacitor holds ${m.voltage.toFixed(3)} volt.`,
    result: `The time constant is τ = RC = ${m.tau.toFixed(3)} s. At t = ${m.t.toFixed(1)} s the capacitor is at ${m.voltage.toFixed(3)} V, which is ${(m.fraction * 100).toFixed(1)}% of the supply — consistent with ${m.charging ? 'V = V₀(1 − e^(−t/RC)) for charging' : 'V = V₀e^(−t/RC) for discharging'}.`
  };
}

function Stage({ params, set, control }: StageApi) {
  const m = model(params);
  const fill = Math.max(0, Math.min(1, m.fraction));

  const TOP = 210;
  const BOT = 380;
  const LEFT = 150;
  const RIGHT = 660;
  const RES_X = 430;
  const CAP_Y = 300; // lower plate; the upper plate is 14 above
  const BYPASS_X = 270;
  const METER_X = 560;
  const METER_Y = 293;
  const KEY_O = { x: 300, y: BOT };
  const KEY_A = { x: 240, y: BOT };
  const KEY_B = { x: BYPASS_X, y: 340 };
  const I = m.current; // + while charging, − while C discharges
  const live = Math.abs(I) > 1e-9;
  const charge = m.charging ? I : 0;
  const bypass = m.charging ? 0 : I;
  const leads: { d: string; v: number; flow?: number }[] = [
    { d: `M202 ${TOP} H${LEFT} V${BOT} H${KEY_A.x}`, v: m.v0, flow: charge },
    { d: `M${KEY_O.x} ${BOT} H${RES_X - 24}`, v: m.charging ? m.v0 : 0, flow: I },
    { d: `M${RES_X + 24} ${BOT} H${RIGHT} V${CAP_Y}`, v: m.voltage, flow: I },
    { d: `M${RIGHT} 336 H${METER_X} V${METER_Y + 32}`, v: m.voltage, flow: 0 },
    { d: `M${RIGHT} ${CAP_Y - 14} V${TOP} H${BYPASS_X}`, v: 0, flow: I },
    { d: `M${BYPASS_X} ${TOP} H210`, v: 0, flow: charge },
    { d: `M${BYPASS_X} ${TOP} V${KEY_B.y}`, v: 0, flow: bypass },
    { d: `M${RIGHT} 250 H${METER_X} V${METER_Y - 32}`, v: 0, flow: 0 }
  ];
  const P = potentialScale([m.v0, m.voltage, 0]);

  return (
    <svg viewBox="0 0 820 470" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={20} y={110} width={780} height={310} rx={14} />
      <text x={410} y={140} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={600} fill="#eaf1f8">
        RC circuit · {m.charging ? 'charging' : 'discharging'} · τ = {m.tau.toFixed(2)} s
      </text>

      <BatteryCell x={210} y={TOP} emf={m.v0} live={m.charging} label="V₀" />
      <TwoWayKey o={KEY_O} a={KEY_A} b={KEY_B} toA={m.charging} label={m.charging ? 'K → charge' : 'K → discharge'} labelAt={{ x: 272, y: 404 }} />
      <g transform={`translate(${RES_X} ${BOT})`}>
        <Resistor value={formatQuantity(m.r, 'Ω', 3)} label="R" live={live} />
      </g>
      {/* Capacitor with a fill bar showing how charged it actually is. */}
      <g transform={`translate(${RIGHT} ${CAP_Y})`}>
        <ellipse cx={4} cy={26} rx={30} ry={5} fill="#000" opacity={0.5} filter="url(#lab-soft)" />
        {/* Electrolytic can: aluminium end caps, blue sleeve, white polarity stripe, charge glow. */}
        <rect x={-22} y={-40} width={44} height={66} rx={7} fill="#1a4fa0" stroke="#0a1d3d" />
        <rect x={-22} y={-40} width={44} height={66} rx={7} fill="url(#lab-sheen)" opacity={0.55} />
        <rect x={-22} y={-42} width={44} height={8} rx={4} fill="url(#lab-metal-h)" stroke="#07090d" />
        <rect x={-22} y={20} width={44} height={8} rx={4} fill="url(#lab-metal-h)" stroke="#07090d" />
        <rect x={12} y={-32} width={7} height={50} fill="#e8eef6" opacity={0.85} />
        <text x={15.5} y={-8} textAnchor="middle" style={{ fontSize: 12 }} fontWeight={800} fill="#1a2a45">−</text>
        <rect x={-17} y={-30} width={6} height={48} rx={3} fill="#0a1d3d" opacity={0.7} />
        <rect x={-17} y={18 - 48 * fill} width={6} height={48 * fill} rx={3} fill="#6ee7ff" style={{ filter: 'drop-shadow(0 0 5px #6ee7ff)' }} />
        <text x={34} y={-4} style={{ fontSize: 14 }} fill="#a9bbcf">C = {num(params, 'c', 100).toFixed(0)} µF</text>
      </g>
      <text x={METER_X - 40} y={METER_Y + 4} textAnchor="end" style={{ fontSize: 12.5 }} fill="#8497ad">
        V across C
      </text>
      <MeterFace x={METER_X} y={METER_Y} deflection={fill} symbol="V" scale={0.62} value={`${m.voltage.toFixed(2)} V`} />
      {/* One lead per node, coloured by potential. On discharge the key
          swaps the cell for the bypass, so C drives the current back round. */}
      {leads.map((l, i) => (
        <Lead key={i} d={l.d} live={l.flow !== 0} flow={l.flow} potential={P(l.v)} width={2.2} />
      ))}
      <PotentialKey x={540} y={402} id="rc-potential" />
      <text x={410} y={444} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#5e7189">
        {m.charging ? 'V = V₀(1 − e^(−t/RC))' : 'V = V₀e^(−t/RC)'} → {m.voltage.toFixed(3)} V at t = {m.t.toFixed(1)} s = {(m.tau > 0 ? m.t / m.tau : 0).toFixed(2)} τ
      </text>

      <Knob spec={control('emf', 'slider')} params={params} onChange={set} x={120} y={62} radius={19} label="Supply voltage — turn the dial" />
      <Knob spec={control('r', 'slider')} params={params} onChange={set} x={250} y={62} radius={19} label="Series resistance — turn the dial" />
      <Knob spec={control('c', 'slider')} params={params} onChange={set} x={380} y={62} radius={19} label="Capacitance — turn the dial" />
      <Knob spec={control('t', 'slider')} params={params} onChange={set} x={510} y={62} radius={19} label="Stopwatch — turn the dial to step through time" />
      <StageSegmented spec={control('mode', 'segmented')} params={params} onChange={set} x={640} y={62} segmentWidth={88} label="Key position" />
    
      <text x={16} y={458} style={{ fontSize: 12.5 }} fill="#4a5b6e">{FLOW_DISCLOSURE}</text>
    </svg>
  );
}

export default function RcTransientExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const m = model(params);
        return (
          <>
            <ViewPill label="V" value={m.voltage.toFixed(3)} unit="V" />
            <ViewPill label="τ" value={m.tau.toFixed(2)} unit="s" />
          </>
        );
      }}
      notebook={({ params: p }) => {
        const m = model(p);
        return {
          title: 'Observation table — voltage against time',
          graph: { x: 't', y: 'v', fit: false },
          columns: [
            col('mode', 'Phase', '', 0),
            col('t', 't', 's', 2),
            col('v', 'V', 'V', 3),
            col('frac', 'V/V₀', '—', 3, true)
          ],
          capture: () => ({ mode: m.charging ? 'charging' : 'discharging', t: m.t, v: m.voltage, frac: 0, v0: m.v0 }),
          derive: (row) => ({ ...row, frac: Number(row.v) / Number(row.v0) }),
          comparison: {
            label: 'time constant',
            unit: 's',
            experimental: Number.NaN,
            // τ = −t/ln y from each reading.
            fromRows: (rows) =>
              timeConstantFromRows(rows, (r) => (r.mode === 'charging' ? 1 - Number(r.frac) : Number(r.frac))),
            theoretical: m.r * m.c,
            precision: 3
          },
          captureHint: 'Step the stopwatch and record a reading every few seconds.'
        };
      }}
    />
  );
}

export { definition, education };
