import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { MeterFace, Resistor, SolenoidSvg } from '@/components/instruments/Instruments';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './lcr-series.meta';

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
  accent: '#9d8cff',
  controls: [
    { kind: 'slider', key: 'r', label: 'Resistance R', symbol: 'R', unit: 'Ω', min: 5, max: 200, step: 1, initial: 100, precision: 0, stage: { x: 110, y: 424, length: 0 } },
    { kind: 'slider', key: 'l', label: 'Inductance L', symbol: 'L', unit: 'mH', min: 10, max: 500, step: 5, initial: 100, precision: 0, stage: { x: 290, y: 424, length: 0 } },
    { kind: 'slider', key: 'c', label: 'Capacitance C', symbol: 'C', unit: 'μF', min: 1, max: 50, step: 0.5, initial: 10, precision: 1, stage: { x: 470, y: 424, length: 0 } },
    { kind: 'slider', key: 'f', label: 'Frequency f', symbol: 'f', unit: 'Hz', min: 20, max: 2000, step: 1, initial: 200, precision: 0, scale: 'log', stage: { x: 650, y: 424, length: 0 } },
    { kind: 'slider', key: 'v', label: 'Source rms voltage', symbol: 'V', unit: 'V', min: 1, max: 50, step: 1, initial: 10, precision: 0, hint: 'Root-mean-square voltage of the supply' }
  ],
  defaults: { r: 100, l: 100, c: 10, f: 200, v: 10 }
};

const education: EducationPack = {
  theory: [
    'In a series LCR circuit the same current flows through all three elements, so it is the phasor of reference. The voltage across the resistor V_R = IR is in phase with the current; across the inductor V_L = IX_L leads it by 90°; across the capacitor V_C = IX_C lags it by 90°. The supply voltage is their phasor sum, V = I√(R² + (X_L − X_C)²) = IZ.',
    'The reactances depend on frequency: X_L = ωL grows with f, X_C = 1/ωC falls. At low frequency the capacitor dominates and the current leads the voltage; at high frequency the inductor dominates and the current lags. At the resonant frequency f₀ = 1/(2π√LC) the two reactances are equal, they cancel, Z falls to its minimum R, the current is largest and in phase with the voltage, and the power factor is 1.',
    'The sharpness of the resonance is the quality factor Q = ω₀L/R = 1/(ω₀CR). A small R gives a tall, narrow peak and a high Q; a large R gives a low, broad one. At resonance V_L and V_C are each Q times the supply voltage — they can exceed it, yet they are opposite in phase and cancel. Radio tuners use exactly this selectivity to pick one station out of many.'
  ],
  formulas: [
    { tex: 'X_L = \\omega L, \\quad X_C = \\frac{1}{\\omega C}, \\quad Z = \\sqrt{R^{2} + (X_L - X_C)^{2}}', caption: 'Reactances and impedance of the series circuit.' },
    { tex: '\\tan\\phi = \\frac{X_L - X_C}{R}, \\qquad \\cos\\phi = \\frac{R}{Z}', caption: 'Phase angle of the voltage over the current, and the power factor.' },
    { tex: 'I_{rms} = \\frac{V_{rms}}{Z}, \\qquad P = V_{rms} I_{rms}\\cos\\phi = I_{rms}^{2} R', caption: 'Current and average power.' },
    { tex: 'f_0 = \\frac{1}{2\\pi\\sqrt{LC}}, \\qquad Q = \\frac{\\omega_0 L}{R}', caption: 'Resonant frequency and quality factor.' }
  ],
  variables: [
    { symbol: 'Z', name: 'Impedance', unit: 'Ω', note: 'Minimum (= R) at resonance' },
    { symbol: 'X_L, X_C', name: 'Inductive and capacitive reactance', unit: 'Ω', note: 'ωL and 1/ωC' },
    { symbol: '\\phi', name: 'Phase angle of V over I', unit: '°', note: 'Positive when inductive' },
    { symbol: 'f_0', name: 'Resonant frequency', unit: 'Hz', note: '1/(2π√LC)' },
    { symbol: 'Q', name: 'Quality factor', unit: '—', note: 'Sharpness of the resonance' }
  ],
  procedure: [
    'Set R = 20 Ω, L = 100 mH, C = 10 μF, V = 10 V; compute f₀ from the formula.',
    'Vary the frequency from 40 Hz upward, recording the current at each setting.',
    'Take readings closely spaced near the peak, then well above it.',
    'Plot the current against frequency and find the frequency of the maximum; compare with f₀.',
    'Raise R to 60 Ω and note that the peak falls and widens while f₀ is unchanged.',
    'At resonance read V_L and V_C and compare each with the supply voltage.'
  ],
  precautions: [
    'Keep the supply voltage constant while the frequency is changed.',
    'Use an ammeter of low resistance and a meter that works at the frequencies used.',
    'Avoid exceeding the voltage rating of the capacitor: at resonance V_C can be several times the supply.',
    'Do not touch the circuit when the supply is on.'
  ],
  sourcesOfError: [
    'The resistance of the inductor coil, which adds to R.',
    'Inaccurate calibration of the signal generator.',
    'The loading of the circuit by the meter.'
  ],
  tips: [
    'Below resonance the current leads and the phasor V_C − V_L points down; above it the current lags and the phasor points up.',
    'The width of the peak at 1/√2 of its height is f₀/Q.'
  ],
  viva: [
    { q: 'What is resonance in a series LCR circuit?', a: 'When X_L = X_C the impedance is a minimum, equal to R, the current is a maximum and in phase with the voltage.' },
    { q: 'What is the resonant frequency?', a: 'f₀ = 1/(2π√LC), where L and C are in henry and farad.' },
    { q: 'What does the quality factor tell you?', a: 'How sharp the resonance is: Q = ω₀L/R. A large Q means a narrow, tall peak.' },
    { q: 'Can the voltage across the capacitor exceed the supply voltage?', a: 'Yes, near resonance by a factor Q, but the voltages across L and C are opposite in phase and cancel in the total.' },
    { q: 'What is the power factor and when is it 1?', a: 'cos φ = R/Z; it is 1 at resonance and for a purely resistive circuit.' }
  ],
  resultTemplate:
    'The current in the series LCR circuit reached its maximum at the resonant frequency, in agreement with f₀ = 1/(2π√LC), and the peak became lower and broader as R increased.'
};

/* ------------------------------------------------------------------- model */

interface Lcr {
  r: number;
  l: number;
  c: number;
  f: number;
  v: number;
  xl: number;
  xc: number;
  x: number;
  z: number;
  i: number;
  phi: number;
  pf: number;
  p: number;
  f0: number;
  q: number;
  vr: number;
  vl: number;
  vc: number;
}

function lcr(params: ParamValues, fOverride?: number, rOverride?: number): Lcr {
  const r = rOverride ?? num(params, 'r', 20);
  const l = num(params, 'l', 100) * 1e-3;
  const c = num(params, 'c', 10) * 1e-6;
  const f = fOverride ?? num(params, 'f', 100);
  const v = num(params, 'v', 10);
  const w = 2 * Math.PI * f;
  const xl = w * l;
  const xc = 1 / (w * c);
  const x = xl - xc;
  const z = Math.hypot(r, x);
  const i = v / z;
  const phi = (Math.atan2(x, r) * 180) / Math.PI;
  const f0 = 1 / (2 * Math.PI * Math.sqrt(l * c));
  return {
    r, l, c, f, v, xl, xc, x, z, i, phi,
    pf: r / z,
    p: i * i * r,
    f0,
    q: (2 * Math.PI * f0 * l) / r,
    vr: i * r,
    vl: i * xl,
    vc: i * xc
  };
}

function compute(params: ParamValues): ModelOutput {
  const d = lcr(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('r', 'Resistance', d.r, 5, 200),
    validateRange('l', 'Inductance', d.l * 1e3, 10, 500),
    validateRange('c', 'Capacitance', d.c * 1e6, 1, 50),
    validateRange('f', 'Frequency', d.f, 20, 2000),
    validateRange('v', 'Voltage', d.v, 1, 50)
  );
  if (Math.max(d.vl, d.vc) > 3 * d.v) {
    issues.push({ field: 'f', severity: 'warning', message: 'V_L and V_C are several times the supply voltage near resonance — check the rating of the capacitor.' });
  }
  const lo = Math.max(20, d.f0 * 0.25);
  const hi = Math.min(2000, d.f0 * 3);
  const curve = (r: number) => {
    const pts: { x: number; y: number }[] = [];
    for (let k = 0; k <= 160; k += 1) {
      const f = lo + ((hi - lo) * k) / 160;
      pts.push({ x: f, y: lcr(params, f, r).i * 1e3 });
    }
    return pts;
  };
  const inside = d.f >= lo && d.f <= hi;
  return {
    issues,
    readouts: [
      ro('z', 'Impedance Z', d.z, 'Ω', 3),
      ro('i', 'Current I (rms)', d.i * 1e3, 'mA', 3),
      ro('phi', 'Phase angle φ', d.phi, '°', 3, { sub: d.phi > 1 ? 'current lags' : d.phi < -1 ? 'current leads' : 'in phase' }),
      ro('pf', 'Power factor cos φ', d.pf, '', 3),
      ro('p', 'Average power', d.p * 1e3, 'mW', 3),
      ro('f0', 'Resonant f₀', d.f0, 'Hz', 4),
      ro('q', 'Quality factor Q', d.q, '', 3)
    ],
    graph: {
      title: 'Current against frequency',
      xLabel: 'f (Hz)',
      yLabel: 'I (mA)',
      series: [
        { key: 'r', label: `R = ${d.r.toFixed(0)} Ω`, color: '#9d8cff', points: curve(d.r) },
        { key: 'r2', label: `R = ${(2 * d.r).toFixed(0)} Ω`, color: '#8497ad', points: curve(2 * d.r), dashed: true }
      ],
      markers: inside ? [{ x: d.f, y: d.i * 1e3, label: `${(d.i * 1e3).toFixed(1)} mA`, color: '#ffc65c' }] : [],
      live: inside ? { x: d.f, y: d.i * 1e3 } : undefined
    },
    description: `A series circuit of ${d.r.toFixed(0)} ohm, ${(d.l * 1e3).toFixed(0)} millihenry and ${(d.c * 1e6).toFixed(1)} microfarad on ${d.v.toFixed(0)} volt at ${d.f.toFixed(0)} hertz has an impedance of ${spokenQuantity(d.z, 'ohm', 3)} and carries ${spokenQuantity(d.i, 'ampere', 3)}. The voltage ${d.phi > 1 ? 'leads' : d.phi < -1 ? 'lags' : 'is in phase with'} the current${Math.abs(d.phi) > 1 ? ` by ${Math.abs(d.phi).toFixed(1)} degrees` : ''}. The resonant frequency is ${d.f0.toFixed(1)} hertz.`,
    result: `At f = ${d.f.toFixed(0)} Hz: X_L = ${d.xl.toFixed(1)} Ω, X_C = ${d.xc.toFixed(1)} Ω, Z = ${d.z.toFixed(2)} Ω, I = ${formatQuantity(d.i, 'A', 3)}, φ = ${d.phi.toFixed(1)}° and cos φ = ${d.pf.toFixed(3)}. f₀ = ${d.f0.toFixed(1)} Hz and Q = ${d.q.toFixed(2)}.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const TOP = 148;
const BOT = 222;

function Cap({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="component">
      <line x1={-36} y1={0} x2={-9} y2={0} className="lead" />
      <line x1={9} y1={0} x2={36} y2={0} className="lead" />
      <ellipse cy={26} rx={20} ry={3.5} fill="#000" opacity={0.4} filter="url(#lab-soft)" />
      <rect x={-9} y={-20} width={18} height={40} rx={3} fill="#e6c27a" opacity={0.6} stroke="#8a6b2a" strokeWidth={0.8} />
      <rect x={-13} y={-22} width={5} height={44} rx={1.5} fill="url(#lab-metal)" stroke="#3a4656" />
      <rect x={8} y={-22} width={5} height={44} rx={1.5} fill="url(#lab-metal)" stroke="#3a4656" />
    </g>
  );
}

function Arrow({ x1, y1, x2, y2, color, marker }: { x1: number; y1: number; x2: number; y2: number; color: string; marker: string }) {
  if (Math.hypot(x2 - x1, y2 - y1) < 3) return null;
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={3} markerEnd={`url(#${marker})`} />;
}

function Stage({ params, set, control }: StageApi) {
  const d = lcr(params);
  const resonant = Math.abs(d.f - d.f0) / d.f0 < 0.03;
  // phasor diagram: I along +x, V_L up, V_C down
  const O = { x: 150, y: 346 };
  const s = Math.min(46 / Math.max(d.vl, Math.abs(d.vl - d.vc), 1e-9), 90 / Math.max(d.vr, 1e-9));
  const P = {
    r: { x: O.x + d.vr * s, y: O.y },
    l: { x: O.x + d.vr * s, y: O.y - d.vl * s },
    net: { x: O.x + d.vr * s, y: O.y - (d.vl - d.vc) * s }
  };
  // impedance triangle
  const tO = { x: 480, y: 326 };
  const k = Math.min(40 / Math.max(Math.abs(d.x), 1e-9), 190 / Math.max(d.r, 1e-9), 1.6);
  const tr = { x: tO.x + d.r * k, y: tO.y };
  const tz = { x: tr.x, y: tO.y - d.x * k };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      {/* the circuit: source, R, L, C in series, ammeter on the return lead */}
      <g fill="none" className="lead">
        <path d={`M 82 ${TOP} H 154`} />
        <path d={`M 226 ${TOP} H 282`} />
        <path d={`M 398 ${TOP} H 464`} />
        <path d={`M 536 ${TOP} H 660 V ${BOT} H 648`} />
        <path d={`M 592 ${BOT} H 82 V 212`} />
        <path d={`M 82 168 V ${TOP}`} />
      </g>
      {/* the ac source */}
      <circle cx={82} cy={190} r={22} fill="#101a28" stroke="#9fb0c2" strokeWidth={1.6} />
      <path d="M 68 190 Q 75 176 82 190 T 96 190" fill="none" stroke="#ffc65c" strokeWidth={2.4} />
      <text x={82} y={228} textAnchor="middle" style={{ fontSize: 0 }}> </text>
      <text x={120} y={196} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">{d.v.toFixed(0)} V rms</text>
      <text x={120} y={212} style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">{d.f.toFixed(0)} Hz</text>

      <Resistor x={190} y={TOP} value={d.r} live />
      <text x={190} y={TOP - 30} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">V_R = {d.vr.toFixed(2)} V</text>
      <SolenoidSvg x={300} y={TOP} length={80} radius={15} turns={9} live />
      <text x={340} y={TOP + 34} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">L = {(d.l * 1e3).toFixed(0)} mH</text>
      <text x={340} y={TOP + 50} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffb4bd" fontFamily="ui-monospace, monospace">X_L = {d.xl.toFixed(1)} Ω</text>
      <text x={340} y={TOP - 30} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffb4bd" fontFamily="ui-monospace, monospace">V_L = {d.vl.toFixed(2)} V</text>
      <Cap x={500} y={TOP} />
      <text x={500} y={TOP + 40} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">C = {(d.c * 1e6).toFixed(1)} μF</text>
      <text x={500} y={TOP + 56} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fe6ff" fontFamily="ui-monospace, monospace">X_C = {d.xc.toFixed(1)} Ω</text>
      <text x={500} y={TOP - 30} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fe6ff" fontFamily="ui-monospace, monospace">V_C = {d.vc.toFixed(2)} V</text>
      <MeterFace x={620} y={BOT} deflection={Math.min(1, d.i / Math.max(d.v / d.r, 1e-9))} symbol="A" scale={0.5} value={`${(d.i * 1e3).toFixed(0)} mA`} />

      {/* phasor diagram */}
      <text x={60} y={274} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Phasors (I along →)</text>
      <line x1={50} y1={O.y} x2={300} y2={O.y} stroke="#33465c" strokeDasharray="3 4" />
      <Arrow x1={O.x} y1={O.y} x2={P.r.x} y2={P.r.y} color="#ffd257" marker="ray-head-warm" />
      <Arrow x1={P.r.x} y1={P.r.y} x2={P.l.x} y2={P.l.y} color="#ff9ba8" marker="ray-head-warm" />
      <Arrow x1={P.l.x} y1={P.l.y} x2={P.net.x} y2={P.net.y} color="#7fe0ff" marker="ray-head-cool" />
      <Arrow x1={O.x} y1={O.y} x2={P.net.x} y2={P.net.y} color="#ffffff" marker="ray-head-cool" />
      <text x={60} y={292} style={{ fontSize: 12, fill: "#ffd991" }}>V_R</text>
      <text x={104} y={292} style={{ fontSize: 12, fill: "#ffb4bd" }}>V_L</text>
      <text x={148} y={292} style={{ fontSize: 12, fill: "#9fe6ff" }}>V_C</text>
      <text x={192} y={292} style={{ fontSize: 12 }} fontWeight={700} fill="#fff">V (sum)</text>

      {/* impedance triangle */}
      <text x={440} y={274} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Impedance triangle</text>
      <path d={`M ${tO.x} ${tO.y} L ${tr.x} ${tr.y} L ${tz.x} ${tz.y} Z`} fill="#9d8cff" fillOpacity={0.12} stroke="#b8a8ff" strokeWidth={1.8} />
      <text x={tr.x + 8} y={tO.y + (d.x >= 0 ? 16 : -8)} style={{ fontSize: 12 }} fill="#ffd991">R = {d.r.toFixed(0)} Ω</text>
      <text x={tr.x + 8} y={(tr.y + tz.y) / 2 + 4} style={{ fontSize: 12 }} fill="#9fe6ff">X = {d.x.toFixed(1)} Ω</text>
      <text x={tO.x - 8} y={tO.y + (d.x >= 0 ? -8 : 16)} textAnchor="end" style={{ fontSize: 12 }} fontWeight={700} fill="#fff">Z = {d.z.toFixed(1)} Ω</text>
      <text x={tO.x - 8} y={tO.y + (d.x >= 0 ? -24 : 32)} textAnchor="end" style={{ fontSize: 12 }} fill="#ffe9c4">φ = {d.phi.toFixed(0)}°</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        Z = {d.z.toFixed(1)} Ω · I = {(d.i * 1e3).toFixed(1)} mA · φ = {d.phi.toFixed(1)}°
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill={resonant ? '#45d68b' : '#9fb3c8'} fontFamily="ui-monospace, monospace" fontWeight={resonant ? 700 : 400}>
        {resonant ? 'RESONANCE · X_L = X_C · ' : ''}f₀ = {d.f0.toFixed(1)} Hz · Q = {d.q.toFixed(1)}
      </text>

      <Knob spec={control('r', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={110} y={424} radius={16} label="Resistance R" />
      <Knob spec={control('l', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={290} y={424} radius={16} label="Inductance L" />
      <Knob spec={control('c', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={470} y={424} radius={16} label="Capacitance C" />
      <Knob spec={control('f', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={650} y={424} radius={16} label="Frequency f" />
    </svg>
  );
}

export default function LcrSeriesExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = lcr(params);
        return (
          <>
            <ViewPill label="Z" value={d.z.toFixed(1)} unit="Ω" />
            <ViewPill label="I" value={(d.i * 1e3).toFixed(1)} unit="mA" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = lcr(p);
        const zOf = (row: Record<string, number | string>) => Number(row.v) / (Number(row.i) * 1e-3);
        let best: { f: number; i: number } | null = null;
        for (const r of rows) {
          const i = Number(r.i);
          if (Number.isFinite(i) && (!best || i > best.i)) best = { f: Number(r.f), i };
        }
        return {
          title: 'Observation table — series LCR circuit',
          graph: { x: 'f', y: 'i', fit: false },
          columns: [
            col('f', 'f', 'Hz', 0),
            col('v', 'V (rms)', 'V', 1),
            col('i', 'I (rms)', 'mA', 3),
            col('z', 'Z = V/I', 'Ω', 2, true)
          ],
          capture: () => ({ f: d.f, v: d.v, i: d.i * 1e3, z: 0 }),
          derive: (row) => ({ ...row, z: zOf(row) }),
          comparison: { label: 'Resonant frequency', unit: 'Hz', experimental: best ? best.f : Number.NaN, theoretical: d.f0, precision: 1 },
          extraFoot: [{ label: 'Resonance', value: 'Take readings close together near the peak; the frequency of the largest current is f₀.' }],
          captureHint: 'Change the frequency between readings, keeping R, L, C and V fixed.'
        };
      }}
    />
  );
}

export { definition, education };
