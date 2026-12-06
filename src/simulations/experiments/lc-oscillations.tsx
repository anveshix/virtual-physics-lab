import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { SolenoidSvg } from '@/components/instruments/Instruments';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { spokenQuantity } from '@/utils/format';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './lc-oscillations.meta';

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
    { kind: 'slider', key: 'l', label: 'Inductance L', symbol: 'L', unit: 'mH', min: 10, max: 500, step: 5, initial: 100, precision: 0, stage: { x: 110, y: 424, length: 0 } },
    { kind: 'slider', key: 'c', label: 'Capacitance C', symbol: 'C', unit: 'μF', min: 1, max: 50, step: 0.5, initial: 10, precision: 1, stage: { x: 290, y: 424, length: 0 } },
    { kind: 'slider', key: 'r', label: 'Resistance R', symbol: 'R', unit: 'Ω', min: 0, max: 20, step: 0.5, initial: 10, precision: 1, stage: { x: 470, y: 424, length: 0 } },
    { kind: 'slider', key: 't', label: 'Time t', symbol: 't', unit: 'ms', min: 0, max: 40, step: 0.1, initial: 0.8, precision: 1, stage: { x: 650, y: 424, length: 0 } },
    { kind: 'slider', key: 'v0', label: 'Initial capacitor voltage', symbol: 'V₀', unit: 'V', min: 1, max: 20, step: 1, initial: 10, precision: 0, hint: 'The capacitor is charged to this voltage and then connected to the inductor at t = 0' }
  ],
  defaults: { l: 100, c: 10, r: 10, t: 0.8, v0: 10 }
};

const education: EducationPack = {
  theory: [
    'A capacitor charged to Q₀ and then connected across an inductor discharges, but the current cannot jump: the inductor opposes the change by induction. The current builds up, the capacitor empties, and the energy that was in the electric field of the capacitor, q²/2C, passes into the magnetic field of the inductor, ½Li².',
    'When the capacitor is empty the current is largest and the inductor keeps it flowing, recharging the capacitor with the opposite polarity. The energy flows back into the electric field and the cycle repeats. The charge obeys L d²q/dt² + q/C = 0, the equation of simple harmonic motion with ω₀ = 1/√LC; q plays the part of displacement, i of velocity, L of mass, and 1/C of the spring constant.',
    'With no resistance the oscillation would continue for ever and the total energy ½Li² + q²/2C would be constant. In any real circuit the resistance R dissipates energy as heat, so the amplitude decays as e^(−Rt/2L) — the oscillations are damped. A radio transmitter replaces this lost energy to keep its oscillations going.'
  ],
  formulas: [
    { tex: '\\omega_0 = \\frac{1}{\\sqrt{LC}}, \\qquad f_0 = \\frac{1}{2\\pi\\sqrt{LC}}', caption: 'Natural angular frequency and frequency of the LC circuit.' },
    { tex: 'q = Q_0\\cos\\omega_0 t, \\qquad i = -\\frac{dq}{dt} = Q_0\\omega_0\\sin\\omega_0 t', caption: 'Charge and current without damping.' },
    { tex: 'U_E = \\frac{q^{2}}{2C}, \\quad U_B = \\frac{1}{2}Li^{2}, \\quad U_E + U_B = \\frac{Q_0^{2}}{2C}', caption: 'Energy in the capacitor and the inductor; the total is constant when R = 0.' },
    { tex: 'q = Q_0 e^{-Rt/2L}\\cos\\omega_d t', caption: 'Damped oscillation with ω_d = √(ω₀² − (R/2L)²).' }
  ],
  variables: [
    { symbol: 'L', name: 'Inductance', unit: 'H' },
    { symbol: 'C', name: 'Capacitance', unit: 'F' },
    { symbol: 'q, i', name: 'Charge on the capacitor and current', unit: 'C, A' },
    { symbol: 'f_0', name: 'Natural frequency', unit: 'Hz', note: '1/(2π√LC)' },
    { symbol: 'U_E, U_B', name: 'Electric and magnetic energy', unit: 'J' }
  ],
  procedure: [
    'Charge the capacitor to a known voltage and then connect it across the inductor.',
    'Observe the charge and current on an oscilloscope across a small series resistor.',
    'Measure the period T from the trace.',
    'Repeat with different values of L and C and calculate √(LC) for each.',
    'Plot T against √(LC); the slope should be 2π.',
    'Raise R and observe how quickly the oscillations die away.'
  ],
  precautions: [
    'Use a capacitor of the correct polarity and voltage rating.',
    'Keep the series resistance as small as possible so that the damping is slight.',
    'Use a low-capacitance probe so that it does not alter the circuit.'
  ],
  sourcesOfError: [
    'The resistance of the coil, which damps the oscillations and slightly lengthens the period.',
    'Stray capacitance of the leads and the oscilloscope.',
    'The capacitor and coil values differing from their marked values.'
  ],
  tips: [
    'Charge q is largest when the current is zero, and the current is largest when q = 0: they are a quarter of a period apart.',
    'The graph shows U_E and U_B exchanging, while their sum stays constant if R = 0 and decays if R > 0.'
  ],
  viva: [
    { q: 'What is the frequency of oscillation of an LC circuit?', a: 'f = 1/(2π√LC), where L and C are in henry and farad.' },
    { q: 'Which mechanical system is it analogous to?', a: 'A mass on a spring: L corresponds to the mass, 1/C to the spring constant, q to displacement and i to velocity.' },
    { q: 'Where is the energy when the current is maximum?', a: 'Entirely in the magnetic field of the inductor; the capacitor is momentarily uncharged.' },
    { q: 'Why do the oscillations die away in a real circuit?', a: 'The resistance converts electrical energy to heat; the amplitude falls as e^(−Rt/2L).' },
    { q: 'How would you double the frequency?', a: 'Reduce L or C to a quarter of its value, since f is proportional to 1/√(LC).' }
  ],
  resultTemplate:
    'The period of the LC oscillations was measured for several values of L and C; T/√(LC) was close to 2π, confirming f = 1/(2π√LC).'
};

/* ------------------------------------------------------------------- model */

interface Lc {
  l: number;
  c: number;
  r: number;
  t: number;
  q0: number;
  v0: number;
  alpha: number;
  w0: number;
  wd: number;
  f0: number;
  period: number;
  q: number;
  i: number;
  ue: number;
  ub: number;
  u0: number;
}

function lc(params: ParamValues, tOverride?: number): Lc {
  const l = num(params, 'l', 100) * 1e-3;
  const c = num(params, 'c', 10) * 1e-6;
  const r = num(params, 'r', 10);
  const v0 = num(params, 'v0', 10);
  const t = (tOverride ?? num(params, 't', 0.8) * 1e-3);
  const alpha = r / (2 * l);
  const w0 = 1 / Math.sqrt(l * c);
  const wd = Math.sqrt(Math.max(w0 * w0 - alpha * alpha, 1e-6));
  const q0 = c * v0;
  const decay = Math.exp(-alpha * t);
  const q = q0 * decay * (Math.cos(wd * t) + (alpha / wd) * Math.sin(wd * t));
  const i = q0 * decay * (w0 * w0 / wd) * Math.sin(wd * t);
  return {
    l, c, r, t, q0, v0, alpha, w0, wd,
    f0: w0 / (2 * Math.PI),
    period: (2 * Math.PI) / wd,
    q, i,
    ue: (q * q) / (2 * c),
    ub: 0.5 * l * i * i,
    u0: (q0 * q0) / (2 * c)
  };
}

function compute(params: ParamValues): ModelOutput {
  const d = lc(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('l', 'Inductance', d.l * 1e3, 10, 500),
    validateRange('c', 'Capacitance', d.c * 1e6, 1, 50),
    validateRange('r', 'Resistance', d.r, 0, 20),
    validateRange('t', 'Time', d.t * 1e3, 0, 40),
    validateRange('v0', 'Initial voltage', d.v0, 1, 20)
  );
  const span = 3 * d.period;
  const pts = (pick: (x: Lc) => number) => {
    const out: { x: number; y: number }[] = [];
    for (let k = 0; k <= 200; k += 1) {
      const t = (span * k) / 200;
      out.push({ x: t * 1e3, y: pick(lc(params, t)) * 1e3 });
    }
    return out;
  };
  const inside = d.t <= span;
  return {
    issues,
    readouts: [
      ro('f0', 'Natural frequency f₀', d.f0, 'Hz', 4),
      ro('T', 'Period T', d.period * 1e3, 'ms', 4),
      ro('q', 'Charge q', d.q * 1e6, 'μC', 3),
      ro('i', 'Current i', d.i * 1e3, 'mA', 3),
      ro('ue', 'Electric energy U_E', d.ue * 1e3, 'mJ', 3),
      ro('ub', 'Magnetic energy U_B', d.ub * 1e3, 'mJ', 3),
      ro('u', 'Total energy', (d.ue + d.ub) * 1e3, 'mJ', 3)
    ],
    graph: {
      title: 'Energy in the capacitor and the inductor',
      xLabel: 't (ms)',
      yLabel: 'U (mJ)',
      series: [
        { key: 'ue', label: 'Electric U_E', color: '#7fe0ff', points: pts((x) => x.ue) },
        { key: 'ub', label: 'Magnetic U_B', color: '#ff9ba8', points: pts((x) => x.ub) },
        { key: 'u', label: 'Total', color: '#8497ad', points: pts((x) => x.ue + x.ub), dashed: true }
      ],
      markers: inside ? [{ x: d.t * 1e3, y: d.ue * 1e3, label: 'U_E', color: '#7fe0ff' }, { x: d.t * 1e3, y: d.ub * 1e3, label: 'U_B', color: '#ff9ba8' }] : [],
      live: inside ? { x: d.t * 1e3, y: d.ue * 1e3 } : undefined
    },
    description: `A ${(d.c * 1e6).toFixed(1)} microfarad capacitor charged to ${d.v0.toFixed(0)} volt is connected to a ${(d.l * 1e3).toFixed(0)} millihenry inductor. The circuit oscillates at ${d.f0.toFixed(1)} hertz with a period of ${(d.period * 1e3).toFixed(2)} milliseconds. At ${(d.t * 1e3).toFixed(1)} milliseconds the charge is ${spokenQuantity(d.q, 'coulomb', 3)} and the current ${spokenQuantity(d.i, 'ampere', 3)}.`,
    result: `f₀ = 1/(2π√LC) = ${d.f0.toFixed(2)} Hz, T = ${(d.period * 1e3).toFixed(3)} ms. At t = ${(d.t * 1e3).toFixed(1)} ms: q = ${(d.q * 1e6).toFixed(2)} μC, i = ${(d.i * 1e3).toFixed(2)} mA, U_E = ${(d.ue * 1e3).toFixed(3)} mJ, U_B = ${(d.ub * 1e3).toFixed(3)} mJ.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const TOP = 148;
const BOT = 222;

function Stage({ params, set, control }: StageApi) {
  const d = lc(params);
  const qn = d.q0 > 0 ? Math.max(-1, Math.min(1, d.q / d.q0)) : 0;
  const imax = (d.q0 * d.w0 * d.w0) / d.wd;
  const inorm = imax > 0 ? Math.max(-1, Math.min(1, d.i / imax)) : 0;
  const barMax = 240;
  const sc = barMax / Math.max(d.u0, 1e-12);
  const wUe = Math.max(0, d.ue * sc);
  const wUb = Math.max(0, d.ub * sc);
  const plateL = qn >= 0 ? `rgba(255,120,110,${0.25 + 0.7 * qn})` : `rgba(110,190,255,${0.25 - 0.7 * qn})`;
  const plateR = qn >= 0 ? `rgba(110,190,255,${0.25 + 0.7 * qn})` : `rgba(255,120,110,${0.25 - 0.7 * qn})`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      <g fill="none" className="lead">
        <path d={`M 250 ${TOP} H 342`} />
        <path d={`M 458 ${TOP} H 550`} />
        <path d={`M 250 ${TOP} V ${BOT} H 388`} />
        <path d={`M 550 ${TOP} V ${BOT} H 412`} />
      </g>
      <SolenoidSvg x={360} y={TOP} length={80} radius={15} turns={9} live />
      <text x={400} y={TOP - 28} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">L = {(d.l * 1e3).toFixed(0)} mH</text>
      {/* capacitor: plate shade shows the sign and size of the charge */}
      <rect x={388} y={BOT - 22} width={5} height={44} rx={1.5} fill={plateL} stroke="#9fb0c2" />
      <rect x={407} y={BOT - 22} width={5} height={44} rx={1.5} fill={plateR} stroke="#9fb0c2" />
      <text x={320} y={BOT - 8} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">C = {(d.c * 1e6).toFixed(1)} μF</text>
      <text x={376} y={BOT - 26} textAnchor="end" style={{ fontSize: 12.5 }} fill="#ff9d94">{qn >= 0 ? '+' : '−'}</text>
      <text x={424} y={BOT - 26} style={{ fontSize: 12.5 }} fill="#7fc7ff">{qn >= 0 ? '−' : '+'}</text>
      {/* current arrow */}
      {Math.abs(inorm) > 0.04 && (
        <line x1={550} y1={185 + 22 * inorm} x2={550} y2={185 - 22 * inorm} stroke="#ffd257" strokeWidth={3} markerEnd="url(#ray-head-warm)" />
      )}
      <text x={566} y={190} style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">i = {(d.i * 1e3).toFixed(1)} mA</text>
      <text x={236} y={178} textAnchor="end" style={{ fontSize: 12.5 }} fill="#9fe6ff" fontFamily="ui-monospace, monospace">q = {(d.q * 1e6).toFixed(1)} μC</text>
      <text x={236} y={196} textAnchor="end" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">t = {(d.t * 1e3).toFixed(1)} ms</text>

      {/* energy bars */}
      <text x={60} y={276} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Energy exchange (full bar = initial energy)</text>
      <text x={60} y={304} style={{ fontSize: 12 }} fill="#c9d7e6">Electric U_E</text>
      <rect x={160} y={292} width={wUe} height={16} rx={3} fill="#7fe0ff" />
      <text x={160 + wUe + 8} y={304} style={{ fontSize: 12 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{(d.ue * 1e3).toFixed(2)} mJ</text>
      <text x={60} y={330} style={{ fontSize: 12 }} fill="#c9d7e6">Magnetic U_B</text>
      <rect x={160} y={318} width={wUb} height={16} rx={3} fill="#ff9ba8" />
      <text x={160 + wUb + 8} y={330} style={{ fontSize: 12 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{(d.ub * 1e3).toFixed(2)} mJ</text>
      <text x={60} y={356} style={{ fontSize: 12 }} fill="#c9d7e6">Total</text>
      <rect x={160} y={344} width={Math.max(0, (d.ue + d.ub) * sc)} height={16} rx={3} fill="none" stroke="#8497ad" strokeDasharray="4 3" />
      <text x={160 + Math.max(0, (d.ue + d.ub) * sc) + 8} y={356} style={{ fontSize: 12 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{((d.ue + d.ub) * 1e3).toFixed(2)} mJ</text>

      <text x={560} y={296} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">ω₀ = {d.w0.toFixed(0)} rad/s</text>
      <text x={560} y={318} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">T = {(d.period * 1e3).toFixed(2)} ms</text>
      <text x={560} y={340} style={{ fontSize: 12.5 }} fill={d.r > 0.01 ? '#ffb4bd' : '#45d68b'} fontFamily="ui-monospace, monospace">{d.r > 0.01 ? `damping: e^(−t/${(1e3 / d.alpha).toFixed(0)} ms)` : 'undamped'}</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        f₀ = {d.f0.toFixed(1)} Hz · T = {(d.period * 1e3).toFixed(2)} ms
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        q = {(d.q * 1e6).toFixed(1)} μC · i = {(d.i * 1e3).toFixed(1)} mA
      </text>

      <Knob spec={control('l', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={110} y={424} radius={16} label="Inductance L" />
      <Knob spec={control('c', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={290} y={424} radius={16} label="Capacitance C" />
      <Knob spec={control('r', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={470} y={424} radius={16} label="Resistance R" />
      <Knob spec={control('t', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={650} y={424} radius={16} label="Time t" />
    </svg>
  );
}

export default function LcOscillationsExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = lc(params);
        return (
          <>
            <ViewPill label="f₀" value={d.f0.toFixed(1)} unit="Hz" />
            <ViewPill label="T" value={(d.period * 1e3).toFixed(2)} unit="ms" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = lc(p);
        const ks = rows.map((r) => Number(r.k)).filter((k) => Number.isFinite(k) && k > 0);
        const mean = ks.length ? ks.reduce((a, b) => a + b, 0) / ks.length : Number.NaN;
        const slc = (r: Record<string, number | string>) => Math.sqrt(Number(r.l) * 1e-3 * Number(r.c) * 1e-6) * 1e3;
        return {
          title: 'Observation table — LC oscillations',
          graph: { x: 'slc', y: 'T', fit: true },
          columns: [
            col('l', 'L', 'mH', 0),
            col('c', 'C', 'μF', 1),
            col('T', 'Period T', 'ms', 3),
            col('slc', '√(LC)', 'ms', 4, true),
            col('k', 'T/√(LC)', '', 3, true)
          ],
          capture: () => ({ l: d.l * 1e3, c: d.c * 1e6, T: d.period * 1e3, slc: 0, k: 0 }),
          derive: (row) => ({ ...row, slc: slc(row), k: Number(row.T) / slc(row) }),
          comparison: { label: 'T/√(LC)', unit: '', experimental: mean, theoretical: 2 * Math.PI, precision: 3 },
          captureHint: 'Change L or C between readings and keep R small so that the damping is slight.'
        };
      }}
    />
  );
}

export { definition, education };
