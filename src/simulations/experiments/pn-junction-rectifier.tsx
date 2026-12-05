import type { EducationPack, ExperimentDefinition, ParamValues } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs } from '@/components/shell/Viewport';
import { useState } from 'react';
import type { SegmentedControl } from '@/types/lab';
import { DiodeSvg, Lead, Resistor } from '@/components/instruments/Instruments';
import { PotentialKey, potentialScale } from '@/components/instruments/potential';
import { col, num, ro, singleSeriesGraph, str } from './_shared';
import { Knob, StageSegmented, type StageApi } from '@/components/controls/StageKit';

import { meta } from './pn-junction-rectifier.meta';
import { FLOW_DISCLOSURE } from '@/lab/motion';

export { meta };

/** Forward voltage drop of a conducting silicon PN junction, in volts — the standard NCERT approximation. */
const DIODE_DROP = 0.7;

const MODES = [
  { value: 'half', label: 'Half-wave (single diode)' },
  { value: 'full', label: 'Full-wave (centre-tap, two diodes)' }
];

const definition: ExperimentDefinition = {
  id: meta.id, slug: meta.slug, title: meta.title, shortTitle: meta.shortTitle, aim: meta.aim,
  unit: meta.unit, chapter: meta.chapter, kind: meta.kind, difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle, accent: '#5aa9ff',
  controls: [
    { kind: 'slider', key: 'v0', label: 'Input amplitude', symbol: 'V_0', unit: 'V', min: 1, max: 20, step: 0.5, initial: 10, hint: 'Peak of the AC input from the transformer secondary', stage: { x: 8, y: 8, length: 24 } },
    { kind: 'select', key: 'mode', label: 'Rectifier', initial: 'half', options: MODES }
  ],
  defaults: { v0: 10, mode: 'half' }
};

const education: EducationPack = {
  theory: [
    'A PN junction conducts current in one direction only: forward bias (p-side positive) lets current flow once the junction voltage exceeds about 0.7 V for silicon, while reverse bias blocks it almost completely. This asymmetry is the basis of rectification — converting an alternating current into a direct one.',
    'In a half-wave rectifier a single diode is placed in series with the load. It conducts during the positive half-cycle of the input and blocks during the negative half-cycle, so the load sees only the positive lobes of the wave with gaps between them.',
    'A full-wave centre-tap rectifier uses two diodes fed from opposite ends of a centre-tapped secondary. One diode conducts on each half-cycle, so the load receives a positive pulse on every half-cycle of the input — twice the pulses of the half-wave circuit, and a much smoother output.',
    'Neither output is pure DC — both are a series of pulses with an AC component riding on a DC average. A capacitor filter (not modelled here) smooths this further by charging on each pulse and discharging slowly between them.'
  ],
  formulas: [
    { tex: 'V_{out} = V_{in} - V_{diode}\\ \\text{when conducting, else } 0', caption: 'Diode drop model used here (0.7 V, silicon).' },
    { tex: 'V_{dc} = \\frac{V_m}{\\pi}\\ (\\text{half}),\\ \\ \\frac{2V_m}{\\pi}\\ (\\text{full})', caption: 'DC (average) output voltage.' },
    { tex: 'V_{rms} = \\frac{V_m}{2}\\ (\\text{half}),\\ \\ \\frac{V_m}{\\sqrt{2}}\\ (\\text{full})', caption: 'RMS output voltage.' },
    { tex: '\\gamma = \\sqrt{\\left(\\frac{V_{rms}}{V_{dc}}\\right)^2 - 1}', caption: 'Ripple factor — how far the output is from pure DC.' }
  ],
  variables: [
    { symbol: 'V_0', name: 'Input peak amplitude', unit: 'V' },
    { symbol: 'V_m', name: 'Peak output after the diode drop', unit: 'V' },
    { symbol: 'V_{dc}', name: 'DC (average) output', unit: 'V' },
    { symbol: 'V_{rms}', name: 'RMS output', unit: 'V' },
    { symbol: '\\gamma', name: 'Ripple factor', unit: '—' },
    { symbol: 'PIV', name: 'Peak inverse voltage on the blocking diode', unit: 'V' }
  ],
  procedure: [
    'Set the rectifier to half-wave and note how the output waveform only fills every other half-cycle.',
    'Switch to full-wave and see the gaps close up — a pulse now appears on every half-cycle.',
    'Increase the input amplitude and confirm the DC output rises in proportion, offset by the fixed 0.7 V diode drop.',
    'Compare the ripple factor of the two modes — full-wave is always smoother.',
    'Read off the peak inverse voltage the blocking diode must withstand in each mode.'
  ],
  precautions: [
    'A real diode also has a small reverse leakage current and a maximum PIV rating it must not exceed — exceeding it destroys the diode.',
    'This model omits a smoothing capacitor; a practical DC supply always filters the rectifier output further.',
    'The 0.7 V drop assumes a silicon diode at typical operating current; germanium diodes drop closer to 0.3 V.'
  ],
  tips: ['A full-wave rectifier’s ripple factor (≈0.48) is roughly half that of a half-wave rectifier (≈1.21) — this is why almost every practical DC supply uses full-wave or bridge rectification.'],
  viva: [
    { q: 'Why does a PN junction rectify an alternating current?', a: 'Because it conducts current in one direction (forward bias) and blocks it in the other (reverse bias), so only one polarity of the input reaches the load.' },
    { q: 'What is the ripple factor and why does full-wave rectification give a smaller one?', a: 'It measures the AC content remaining in the output relative to its DC average; full-wave rectification fills in the gaps left by half-wave rectification, so its output is closer to steady DC.' },
    { q: 'What is peak inverse voltage?', a: 'The maximum reverse voltage that appears across a non-conducting diode in the circuit — the diode must be rated to withstand at least this much.' },
    { q: 'Why does a centre-tap full-wave rectifier need two diodes?', a: 'Each diode handles one half-cycle, conducting current from its half of the centre-tapped secondary to the same load in the same direction.' },
    { q: 'What removes the remaining ripple in a practical DC power supply?', a: 'A filter, typically a capacitor across the load, which charges on each pulse and discharges slowly between pulses.' }
  ],
  resultTemplate: 'The diode passes only the half-cycles for which it is forward biased, giving a pulsed unidirectional output; full-wave rectification halves the ripple factor of half-wave rectification for the same input.'
};

function computeMetrics(v0: number, mode: string) {
  const vm = Math.max(0, v0 - DIODE_DROP);
  const half = mode === 'half';
  const vdc = half ? vm / Math.PI : (2 * vm) / Math.PI;
  const vrms = half ? vm / 2 : vm / Math.SQRT2;
  const rippleFactor = vdc > 0 ? Math.sqrt(Math.max((vrms / vdc) ** 2 - 1, 0)) : 0;
  const piv = half ? v0 : 2 * v0;
  return { vm, vdc, vrms, rippleFactor, piv };
}

/** Instantaneous rectified output for a sinusoidal input of amplitude v0, at phase (radians). */
function outputAt(v0: number, mode: string, phaseRad: number): number {
  const vin = v0 * Math.sin(phaseRad);
  const half = mode === 'half';
  const rectified = half ? vin : Math.abs(vin);
  return rectified > DIODE_DROP ? rectified - DIODE_DROP : 0;
}

function compute(params: ParamValues): ModelOutput {
  const v0 = num(params, 'v0', 10);
  const mode = str(params, 'mode', 'half');
  const half = mode === 'half';
  const m = computeMetrics(v0, mode);

  const points: { x: number; y: number }[] = [];
  for (let deg = 0; deg <= 720; deg += 6) {
    points.push({ x: deg, y: outputAt(v0, mode, (deg * Math.PI) / 180) });
  }
  const livePhaseDeg = 90;
  const liveOutput = outputAt(v0, mode, (livePhaseDeg * Math.PI) / 180);

  return {
    readouts: [
      ro('v0', 'Input peak V₀', v0, 'V', 2),
      ro('vm', 'Output peak Vₘ', m.vm, 'V', 2, { sub: `after ${DIODE_DROP} V diode drop` }),
      ro('vdc', 'DC output V_dc', m.vdc, 'V', 3),
      ro('vrms', 'RMS output V_rms', m.vrms, 'V', 3),
      ro('gamma', 'Ripple factor γ', m.rippleFactor, '', 3, { tone: m.rippleFactor < 1 ? 'normal' : 'alert' }),
      ro('piv', 'Peak inverse voltage', m.piv, 'V', 2),
      ro('mode', 'Circuit', 0, '', 0, { text: half ? 'HALF-WAVE' : 'FULL-WAVE', tone: 'normal' })
    ],
    graph: singleSeriesGraph({
      title: 'Rectified output against input phase', xLabel: 'ωt (degrees)', yLabel: 'V_out (V)',
      seriesLabel: 'V_out', color: '#5aa9ff', points, live: { x: livePhaseDeg, y: liveOutput },
      guides: [{ axis: 'y', value: m.vdc, label: 'V_dc', color: '#ffc65c' }]
    }),
    description: `A ${v0.toFixed(1)} V peak sine input through a ${half ? 'single diode' : 'centre-tap pair of diodes'} gives a DC output of ${m.vdc.toFixed(2)} V with a ripple factor of ${m.rippleFactor.toFixed(2)}.`,
    result: `${half ? 'Half-wave' : 'Full-wave'} rectification of a ${v0.toFixed(1)} V peak input: V_dc = ${m.vdc.toFixed(3)} V, V_rms = ${m.vrms.toFixed(3)} V, ripple factor γ = ${m.rippleFactor.toFixed(3)}, PIV = ${m.piv.toFixed(2)} V.`
  };
}

const INSTANT: SegmentedControl = {
  kind: 'segmented',
  key: 'instant',
  label: 'Show the leads at',
  initial: 'pos',
  options: [
    { value: 'pos', label: 'Positive peak' },
    { value: 'neg', label: 'Negative peak' }
  ]
};

/** x for a phase in degrees inside a scope that starts at x0. */
const scopeX = (x0: number, deg: number) => x0 + (deg / 360) * 270;

function Stage({ params, set, control }: StageApi) {
  const v0 = num(params, 'v0', 10);
  const mode = str(params, 'mode', 'half');
  const half = mode === 'half';
  const m = computeMetrics(v0, mode);
  // Which instant the lead colours describe — a view choice, not a parameter.
  const [instant, setInstant] = useState('pos');
  const pos = instant === 'pos';
  const deg = pos ? 90 : 270;

  const inputPath = Array.from({ length: 121 }, (_, i) => {
    const d = i * 3;
    const y = 85 - (v0 / 20) * 38 * Math.sin((d * Math.PI) / 180);
    return `${i === 0 ? 'M' : 'L'}${scopeX(30, d).toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
  const outputPath = Array.from({ length: 121 }, (_, i) => {
    const d = i * 3;
    const y = 120 - (outputAt(v0, mode, (d * Math.PI) / 180) / 20) * 70;
    return `${i === 0 ? 'M' : 'L'}${scopeX(340, d).toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');

  // Node potentials at the chosen peak, measured from the return node (the
  // bottom of the secondary, or its centre tap for full-wave).
  const top = pos ? v0 : -v0;
  const bottom = half ? 0 : -top;
  const out = outputAt(v0, mode, (deg * Math.PI) / 180);
  const d1On = top > DIODE_DROP;
  const d2On = !half && bottom > DIODE_DROP;
  const on = out > 0;
  const P = potentialScale([v0, -v0]);
  const T = 165; // top rail
  const B = 250; // bottom end of the secondary
  const leads: { d: string; v: number; flow: number }[] = [
    { d: `M90 ${T} H160`, v: top, flow: d1On ? 1 : 0 },
    { d: `M220 ${T} H400`, v: out, flow: on ? 1 : 0 },
    half
      ? { d: `M472 ${T} H540 V${B} H90`, v: 0, flow: on ? 1 : 0 }
      : { d: `M472 ${T} H540 V285 H60 V207 H90`, v: 0, flow: on ? 1 : 0 }
  ];
  if (!half) {
    leads.push(
      { d: `M90 ${B} H160`, v: bottom, flow: d2On ? 1 : 0 },
      { d: `M220 ${B} H330 V${T}`, v: out, flow: d2On ? 1 : 0 }
    );
  }
  const coil = `M90 ${T} ${Array.from({ length: 6 }, () => 'a7 7.1 0 0 1 0 14.17').join(' ')}`;

  return (
    <svg viewBox="0 0 640 340" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <text x={320} y={24} textAnchor="middle" style={{ fontSize: 13 }} fill="#eaf1f8" fontWeight={600}>
        {half ? 'Half-wave rectifier' : 'Full-wave (centre-tap) rectifier'} — V_dc = {m.vdc.toFixed(2)} V
      </text>

      {/* Scopes: the input across the secondary and the output across R. */}
      <rect x={20} y={38} width={290} height={94} fill="#0d1621" stroke="#26374a" rx={6} />
      <line x1={30} y1={85} x2={300} y2={85} stroke="#293a4e" strokeWidth={1} />
      <path d={inputPath} fill="none" stroke="#ffc65c" strokeWidth={2} />
      <text x={28} y={52} style={{ fontSize: 12.5 }} fill="#5e7189">input V_in · peak {v0.toFixed(1)} V</text>
      <rect x={330} y={38} width={290} height={94} fill="#0d1621" stroke="#26374a" rx={6} />
      <line x1={340} y1={120} x2={610} y2={120} stroke="#293a4e" strokeWidth={1} />
      <path d={outputPath} fill="none" stroke="#5aa9ff" strokeWidth={2} />
      <text x={338} y={52} style={{ fontSize: 12.5 }} fill="#5e7189">output V_out across R</text>
      {[30, 340].map((x0) => (
        <line key={x0} x1={scopeX(x0, deg)} y1={58} x2={scopeX(x0, deg)} y2={128} stroke="#eaf1f8" strokeDasharray="2 3" opacity={0.6} />
      ))}

      {/* Circuit: secondary → diode(s) → load → back to the secondary. */}
      <path d={coil} fill="none" stroke="#c9a46a" strokeWidth={2} />
      <text x={78} y={(T + B) / 2 + 4} textAnchor="end" style={{ fontSize: 12.5 }} fill="#8497ad">
        {half ? 'secondary' : ''}
      </text>
      <g transform={`translate(190 ${T})`}>
        <DiodeSvg forward live={d1On} />
      </g>
      <text x={190} y={T - 18} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">D₁</text>
      {half ? null : (
        <>
          <g transform={`translate(190 ${B})`}>
            <DiodeSvg forward live={d2On} />
          </g>
          <text x={190} y={B + 26} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8497ad">D₂</text>
          <text x={56} y={203} textAnchor="end" style={{ fontSize: 12.5 }} fill="#8497ad">tap</text>
        </>
      )}
      <Resistor x={436} y={T} value={1000} label="load R" live={on} />
      {leads.map((l, k) => (
        <Lead key={k} d={l.d} live={l.flow !== 0} flow={l.flow} potential={P(l.v)} width={2.2} />
      ))}
      <text x={436} y={T + 46} textAnchor="middle" style={{ fontSize: 12.5 }} fill={on ? '#5aa9ff' : '#5e7189'}>
        V_out = {out.toFixed(2)} V {on ? '' : '· diode blocks'}
      </text>

      <PotentialKey x={20} y={322} id="rect-potential" />
      <StageSegmented
        spec={INSTANT}
        params={{ instant }}
        onChange={(_, value) => setInstant(String(value))}
        x={440}
        y={318}
        segmentWidth={96}
      />
      <Knob
        spec={control('v0', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={595}
        y={215}
        radius={20}
        label="Input peak amplitude"
      />
    
      <text x={210} y={200} style={{ fontSize: 12.5 }} fill="#4a5b6e">
        {FLOW_DISCLOSURE.slice(0, 38)}
      </text>
      <text x={210} y={212} style={{ fontSize: 12.5 }} fill="#4a5b6e">
        {FLOW_DISCLOSURE.slice(38, 69)}
      </text>
      <text x={210} y={224} style={{ fontSize: 12.5 }} fill="#4a5b6e">
        {FLOW_DISCLOSURE.slice(69)}
      </text>
    </svg>
  );
}

export default function PnJunctionRectifierExperiment() {
  return (
    <PhysicsExperiment
      definition={definition} education={education} compute={compute}
      renderStage={(api) => <Stage {...api} />}
      notebook={({ params: p }) => {
        const v0 = num(p, 'v0', 10);
        const mode = str(p, 'mode', 'half');
        const m = computeMetrics(v0, mode);
        return {
          title: 'Observation table — half-wave vs full-wave rectification',
          columns: [
            col('v0', 'V₀', 'V', 2),
            col('vdc', 'V_dc', 'V', 3),
            col('vrms', 'V_rms', 'V', 3),
            col('gamma', 'γ', '', 3),
            col('piv', 'PIV', 'V', 2)
          ],
          capture: () => ({ v0, vdc: m.vdc, vrms: m.vrms, gamma: m.rippleFactor, piv: m.piv }),
          comparison: {
            label: `Textbook ripple factor (${mode === 'half' ? 'half-wave' : 'full-wave'})`,
            unit: '',
            experimental: m.rippleFactor,
            theoretical: mode === 'half' ? 1.21 : 0.48,
            precision: 2
          },
          captureHint: 'Change the amplitude or the mode, then record the reading.'
        };
      }}
    />
  );
}

export { definition, education };
