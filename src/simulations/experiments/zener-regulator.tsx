import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { MeterFace, Resistor } from '@/components/instruments/Instruments';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './zener-regulator.meta';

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
  accent: '#ffb347',
  controls: [
    { kind: 'slider', key: 'vin', label: 'Input voltage Vᵢₙ', symbol: 'Vᵢₙ', unit: 'V', min: 6, max: 20, step: 0.5, initial: 12, precision: 1, stage: { x: 160, y: 424, length: 0 } },
    { kind: 'slider', key: 'rs', label: 'Series resistance Rₛ', symbol: 'Rₛ', unit: 'Ω', min: 50, max: 500, step: 10, initial: 220, precision: 0, stage: { x: 400, y: 424, length: 0 } },
    { kind: 'slider', key: 'rl', label: 'Load resistance Rʟ', symbol: 'Rʟ', unit: 'Ω', min: 100, max: 2000, step: 10, initial: 680, precision: 0, scale: 'log', stage: { x: 640, y: 424, length: 0 } },
    { kind: 'slider', key: 'vz', label: 'Zener voltage Vᴢ', symbol: 'Vᴢ', unit: 'V', min: 3.3, max: 12, step: 0.1, initial: 5.1, precision: 1, hint: 'Breakdown voltage marked on the diode' }
  ],
  defaults: { vin: 12, rs: 220, rl: 680, vz: 5.1 }
};

const education: EducationPack = {
  theory: [
    'A Zener diode is a silicon diode built to break down in reverse bias at a sharp, well-defined voltage Vᴢ without being destroyed, provided the current is limited. Once the breakdown has started, the voltage across it stays almost constant over a wide range of current. This constant voltage is used to make a reference that does not depend on the supply.',
    'In the regulator a series resistor Rₛ is connected from the unregulated supply to the Zener diode, and the load Rʟ is across the diode. The Zener is reverse biased and conducts only when the source would otherwise try to raise the voltage above Vᴢ. The Zener current is I_Z = (Vᵢₙ − Vᴢ)/Rₛ − Vᴢ/Rʟ, and it must stay between a minimum (to keep the diode in breakdown) and a maximum (set by its power rating).',
    'Line regulation is the change of output voltage per volt change of input; load regulation is the change of output with load current. Both are small while the Zener is conducting, because its current absorbs the variation. If the input falls so far that I_Z would become negative, the diode switches off and the output simply follows the input divided by the potential divider: regulation is lost.'
  ],
  formulas: [
    { tex: 'I_Z = \\frac{V_{in} - V_Z}{R_S} - \\frac{V_Z}{R_L}', caption: 'Zener current, from Kirchhoff’s current law at the output node.' },
    { tex: 'V_{out} = V_Z \\quad \\text{(regulated, } I_Z > 0\\text{)}', caption: 'The Zener holds the load voltage.' },
    { tex: 'V_{out} = V_{in}\\frac{R_L}{R_S + R_L} \\quad \\text{(not regulated)}', caption: 'Potential divider when the Zener is off.' },
    { tex: 'I_{Z,\\min} < I_Z < I_{Z,\\max}', caption: 'Operating window of the Zener diode.' }
  ],
  variables: [
    { symbol: 'V_{in}', name: 'Unregulated input voltage', unit: 'V' },
    { symbol: 'V_Z', name: 'Zener breakdown voltage', unit: 'V' },
    { symbol: 'R_S', name: 'Series resistance', unit: 'Ω', note: 'Limits the Zener current' },
    { symbol: 'R_L', name: 'Load resistance', unit: 'Ω' },
    { symbol: 'I_Z', name: 'Zener current', unit: 'mA' }
  ],
  procedure: [
    'Set Vᴢ = 5.1 V, Rₛ = 220 Ω and Rʟ = 680 Ω, with Vᵢₙ = 12 V; note the output voltage.',
    'Vary Vᵢₙ from 6 V to 20 V and record Vₒᵤₜ at each value; plot Vₒᵤₜ against Vᵢₙ.',
    'Find the smallest Vᵢₙ at which the output is still regulated (the knee of the graph).',
    'Set Vᵢₙ = 12 V and vary Rʟ; record Vₒᵤₜ and I_Z to show load regulation.',
    'Calculate I_Z from the formula and check it lies inside the window of the diode.',
    'Compare the measured output with Vᴢ and state the regulation.'
  ],
  precautions: [
    'Never let the Zener current exceed its power rating: check P = V_Z I_Z before increasing the input.',
    'Connect the Zener in reverse bias with the correct polarity; forward bias gives only about 0.7 V.',
    'Use a series resistor of the calculated value; without it the Zener is destroyed.'
  ],
  sourcesOfError: [
    'The dynamic resistance of the Zener, which makes Vₒᵤₜ rise slightly with I_Z.',
    'Tolerance of the marked Vᴢ and of the resistors.',
    'Heating of the diode, which changes Vᴢ slightly.'
  ],
  tips: [
    'The knee of the Vₒᵤₜ–Vᵢₙ graph is where I_Z falls to zero; the minimum input for regulation is roughly Vᴢ + I_{Z,min}Rₛ.',
    'A heavy load draws current away from the Zener; if Rʟ becomes too small, I_Z drops below its minimum and regulation fails.'
  ],
  viva: [
    { q: 'What is a Zener diode?', a: 'A diode designed to operate in reverse breakdown at a specific, stable voltage Vᴢ without damage.' },
    { q: 'Why is a series resistor needed?', a: 'To limit the current through the Zener so that its power rating is not exceeded.' },
    { q: 'What is line regulation?', a: 'The change of output voltage for a given change of input voltage; it is small when the Zener is conducting.' },
    { q: 'When does regulation fail?', a: 'When the input is too low or the load too heavy, so that the Zener current falls to zero.' },
    { q: 'Which direction is a Zener connected?', a: 'Reverse biased, cathode to the positive side of the supply.' }
  ],
  resultTemplate:
    'The output voltage stayed at the Zener voltage over the regulated range of input voltage and load, and it fell to the potential divider value below the knee.'
};

/* ------------------------------------------------------------------- model */

const RZ = 8;
const IZ_MIN = 0.005;
const IZ_MAX = 0.04;

interface Zr {
  vin: number;
  rs: number;
  rl: number;
  vz: number;
  iz: number;
  vout: number;
  vunreg: number;
  regulated: boolean;
  pz: number;
}

function zr(params: ParamValues, vinOverride?: number, rlOverride?: number): Zr {
  const vin = vinOverride ?? num(params, 'vin', 12);
  const rs = num(params, 'rs', 220);
  const rl = rlOverride ?? num(params, 'rl', 680);
  const vz = num(params, 'vz', 5.1);
  const vunreg = (vin * rl) / (rs + rl);
  const iz0 = (vin - vz) / rs - vz / rl;
  const izLin = iz0 / (1 + RZ / rs + RZ / rl);
  const regulated = izLin > IZ_MIN && izLin < IZ_MAX;
  const iz = regulated ? izLin : 0;
  const vout = regulated ? vz + RZ * izLin : vunreg;
  return { vin, rs, rl, vz, iz, vout, vunreg, regulated: izLin > 0, pz: vz * iz };
}

function compute(params: ParamValues): ModelOutput {
  const d = zr(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('vin', 'Input voltage', d.vin, 6, 20),
    validateRange('rs', 'Series resistance', d.rs, 50, 500),
    validateRange('rl', 'Load resistance', d.rl, 100, 2000),
    validateRange('vz', 'Zener voltage', d.vz, 3.3, 12)
  );
  if (d.vin <= d.vz) {
    issues.push({ field: 'vin', severity: 'warning', message: 'The input is not above the Zener voltage, so the diode cannot break down.' });
  }
  if (d.regulated && d.pz > 0.5) {
    issues.push({ field: 'rs', severity: 'warning', message: 'Zener power is high — increase Rₛ or use a higher-rated diode.' });
  }
  const pts = Array.from({ length: 81 }, (_, k) => {
    const vin = 6 + (14 * k) / 80;
    return { x: vin, y: zr(params, vin).vout };
  });
  const unreg = Array.from({ length: 81 }, (_, k) => {
    const vin = 6 + (14 * k) / 80;
    return { x: vin, y: (vin * d.rl) / (d.rs + d.rl) };
  });
  return {
    issues,
    readouts: [
      ro('vout', 'Output voltage Vₒᵤₜ', d.vout, 'V', 3, { sub: d.regulated ? 'regulated' : 'not regulated' }),
      ro('iz', 'Zener current I_Z', d.iz * 1e3, 'mA', 3),
      ro('il', 'Load current', (d.vout / d.rl) * 1e3, 'mA', 3),
      ro('pz', 'Zener dissipation', d.pz * 1e3, 'mW', 3),
      ro('vunreg', 'Unregulated voltage', d.vunreg, 'V', 3)
    ],
    graph: {
      title: 'Output voltage against input voltage',
      xLabel: 'Vᵢₙ (V)',
      yLabel: 'Vₒᵤₜ (V)',
      series: [
        { key: 'reg', label: 'with Zener', color: '#ffb347', points: pts },
        { key: 'div', label: 'no Zener (divider)', color: '#8497ad', points: unreg, dashed: true }
      ],
      markers: [{ x: d.vin, y: d.vout, label: `${d.vout.toFixed(2)} V`, color: '#45d68b' }],
      live: { x: d.vin, y: d.vout }
    },
    description: `A ${d.vz.toFixed(1)} volt Zener diode with a ${d.rs.toFixed(0)} ohm series resistor and a ${d.rl.toFixed(0)} ohm load on a ${d.vin.toFixed(1)} volt input gives an output of ${d.vout.toFixed(2)} volts, ${d.regulated ? 'so the output is regulated' : 'so the output is not regulated'}.`,
    result: `Vₒᵤₜ = ${d.vout.toFixed(3)} V (${d.regulated ? 'regulated' : 'not regulated'}); I_Z = ${(d.iz * 1e3).toFixed(2)} mA; P_Z = ${(d.pz * 1e3).toFixed(1)} mW.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;

function Stage({ params, set, control }: StageApi) {
  const d = zr(params);
  const sup = d.regulated ? 'regulated' : 'not regulated';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      <g fill="none" className="lead">
        <path d="M 110 120 V 230 H 620 V 120 H 530" />
        <path d="M 110 120 H 260" />
        <path d="M 340 120 H 420 V 155" />
        <path d="M 420 195 V 230" />
        <path d="M 420 120 H 530" />
      </g>
      <text x={110} y={106} textAnchor="start" style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">Vᵢₙ = {d.vin.toFixed(1)} V</text>
      <Resistor x={300} y={120} value={d.rs} live />
      <text x={300} y={100} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">Rₛ = {d.rs.toFixed(0)} Ω</text>
      {/* zener diode, reverse biased: bar on the cathode side (top) */}
      <g transform="translate(420 175) rotate(90)">
        <line x1={-20} y1={0} x2={-6} y2={0} stroke="#9fb0c2" strokeWidth={2} />
        <line x1={6} y1={0} x2={20} y2={0} stroke="#9fb0c2" strokeWidth={2} />
        <path d="M -6 -10 L -6 10 L 6 0 Z" fill={d.regulated ? '#ffb347' : '#33465c'} stroke="#ffe0a8" strokeWidth={1.2} />
        <path d="M 6 -10 L 6 10" stroke="#ffe0a8" strokeWidth={2.2} />
      </g>
      <text x={442} y={178} style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">Vᴢ = {d.vz.toFixed(1)} V</text>
      <Resistor x={570} y={120} value={d.rl} live />
      <text x={570} y={100} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fe6ff" fontFamily="ui-monospace, monospace">Rʟ = {d.rl.toFixed(0)} Ω</text>
      <MeterFace x={690} y={176} deflection={Math.min(1, d.vout / Math.max(d.vin, 1e-9))} symbol="V" scale={0.5} value={`${d.vout.toFixed(2)} V`} />

      <text x={60} y={276} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Zener current and dissipation</text>
      <text x={60} y={300} style={{ fontSize: 12.5 }} fill="#c9d7e6">I_Z window: 5 mA – 40 mA</text>
      <rect x={60} y={312} width={360} height={14} rx={7} fill="#1b2a3b" stroke="#33465c" />
      <rect x={60} y={312} width={Math.max(0, Math.min(360, (d.iz / IZ_MAX) * 360))} height={14} rx={7} fill={d.regulated ? '#ffb347' : '#33465c'} />
      <line x1={60 + (IZ_MIN / IZ_MAX) * 360} y1={306} x2={60 + (IZ_MIN / IZ_MAX) * 360} y2={332} stroke="#45d68b" strokeWidth={1.5} />
      <text x={60} y={344} style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">I_Z = {(d.iz * 1e3).toFixed(1)} mA</text>
      <text x={60} y={366} style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">P_Z = {(d.pz * 1e3).toFixed(1)} mW</text>

      <text x={460} y={300} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">Vᵢₙ − Vₒᵤₜ across Rₛ = {(d.vin - d.vout).toFixed(2)} V</text>
      <text x={460} y={322} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">Load current = {((d.vout / d.rl) * 1e3).toFixed(2)} mA</text>
      <text x={460} y={344} style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">Unregulated divider = {d.vunreg.toFixed(2)} V</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        Vₒᵤₜ = {d.vout.toFixed(2)} V · {sup}
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        Vᵢₙ = {d.vin.toFixed(1)} V · Vᴢ = {d.vz.toFixed(1)} V
      </text>

      <Knob spec={control('vin', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={160} y={424} radius={16} label="Input voltage Vᵢₙ" />
      <Knob spec={control('rs', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={400} y={424} radius={16} label="Series resistance Rₛ" />
      <Knob spec={control('rl', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={640} y={424} radius={16} label="Load resistance Rʟ" />
    </svg>
  );
}

export default function ZenerRegulatorExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = zr(params);
        return (
          <>
            <ViewPill label="Vₒᵤₜ" value={d.vout.toFixed(2)} unit="V" />
            <ViewPill label="I_Z" value={(d.iz * 1e3).toFixed(1)} unit="mA" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = zr(p);
        return {
          title: 'Observation table — Zener regulator',
          graph: { x: 'vin', y: 'vout', fit: false },
          columns: [col('vin', 'Vᵢₙ', 'V', 2), col('rl', 'Rʟ', 'Ω', 0), col('vout', 'Vₒᵤₜ', 'V', 3)],
          capture: () => ({ vin: d.vin, rl: d.rl, vout: d.vout }),
          comparison: { label: 'Output against Zener voltage', unit: 'V', experimental: rows.length ? Number(rows[rows.length - 1].vout) : Number.NaN, theoretical: d.vz, precision: 2 },
          captureHint: 'Vary Vᵢₙ or Rʟ between readings; with the Zener regulating, Vₒᵤₜ stays at Vᴢ.'
        };
      }}
    />
  );
}

export { definition, education };
