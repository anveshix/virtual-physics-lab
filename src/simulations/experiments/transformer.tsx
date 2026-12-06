import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { Resistor } from '@/components/instruments/Instruments';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './transformer.meta';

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
    { kind: 'slider', key: 'np', label: 'Primary turns Nₚ', symbol: 'Nₚ', unit: 'turns', min: 50, max: 500, step: 10, initial: 200, precision: 0, stage: { x: 110, y: 424, length: 0 } },
    { kind: 'slider', key: 'ns', label: 'Secondary turns Nₛ', symbol: 'Nₛ', unit: 'turns', min: 50, max: 500, step: 10, initial: 400, precision: 0, stage: { x: 290, y: 424, length: 0 } },
    { kind: 'slider', key: 'vp', label: 'Primary voltage Vₚ', symbol: 'Vₚ', unit: 'V', min: 5, max: 120, step: 1, initial: 100, precision: 0, stage: { x: 470, y: 424, length: 0 } },
    { kind: 'slider', key: 'rl', label: 'Load resistance R', symbol: 'R', unit: 'Ω', min: 10, max: 500, step: 5, initial: 100, precision: 0, scale: 'log', stage: { x: 650, y: 424, length: 0 } },
    { kind: 'slider', key: 'rw', label: 'Winding resistance', symbol: 'r', unit: 'Ω', min: 0, max: 20, step: 0.5, initial: 2, precision: 1, hint: 'Total resistance of the copper windings, referred to the secondary' },
    { kind: 'slider', key: 'pfe', label: 'Iron (core) loss', symbol: 'Pfe', unit: 'W', min: 0, max: 20, step: 0.5, initial: 1, precision: 1, hint: 'Eddy-current and hysteresis loss in the core' }
  ],
  defaults: { np: 200, ns: 400, vp: 100, rl: 100, rw: 2, pfe: 1 }
};

const education: EducationPack = {
  theory: [
    'A transformer has two coils wound on a common soft-iron core. An alternating current in the primary sets up a changing flux in the core; almost all of it links the secondary, where it induces an emf by mutual induction. With the same flux through every turn, the voltage per turn is the same in both coils: V_s/V_p = N_s/N_p.',
    'If N_s > N_p the transformer is step-up: the secondary voltage is raised and the current is lowered. If N_s < N_p it is step-down. For an ideal transformer there is no loss, so V_pI_p = V_sI_s and the currents are in the inverse ratio of the turns. A transformer cannot create energy; it changes the voltage at the cost of the current.',
    'A real transformer wastes some power. Copper loss I²r is heat in the resistance of the windings. Iron loss is the heating of the core by eddy currents (reduced by laminating it) and hysteresis (reduced by choosing soft iron). There is also some flux leakage. The efficiency η = P_out/P_in is usually above 95 % and is highest when the load makes the copper loss equal to the iron loss.'
  ],
  formulas: [
    { tex: '\\frac{V_s}{V_p} = \\frac{N_s}{N_p} = \\frac{I_p}{I_s}', caption: 'Ideal transformer: voltage ratio, turns ratio and inverse current ratio.' },
    { tex: 'V_p I_p = V_s I_s', caption: 'Power in equals power out for an ideal transformer.' },
    { tex: '\\eta = \\frac{P_{out}}{P_{in}} = \\frac{V_s I_s}{V_p I_p}', caption: 'Efficiency of a real transformer.' },
    { tex: 'P_{in} = P_{out} + I_s^{2} r + P_{iron}', caption: 'Power balance with copper and iron losses.' }
  ],
  variables: [
    { symbol: 'N_p, N_s', name: 'Turns of primary and secondary', unit: '—' },
    { symbol: 'V_p, V_s', name: 'Primary and secondary rms voltage', unit: 'V' },
    { symbol: 'I_p, I_s', name: 'Primary and secondary rms current', unit: 'A' },
    { symbol: '\\eta', name: 'Efficiency', unit: '%', note: 'P_out/P_in' },
    { symbol: 'r', name: 'Winding resistance', unit: 'Ω', note: 'Source of copper loss' }
  ],
  procedure: [
    'Wind or select the primary and secondary coils and note their numbers of turns.',
    'Connect the primary to the ac supply and measure V_p with an ac voltmeter.',
    'Measure the secondary voltage V_s on open circuit and then with a load connected.',
    'Record V_p, V_s, I_p and I_s for several turns ratios and loads.',
    'Calculate V_s/V_p and compare it with N_s/N_p.',
    'Calculate the efficiency V_sI_s/(V_pI_p) for each load.'
  ],
  precautions: [
    'Use a low alternating voltage; never connect a transformer to a dc source.',
    'Do not touch the terminals when the supply is on, especially the high-voltage side.',
    'Do not overload the secondary: its winding wire is thin and heats.',
    'Use ac meters of the correct range.'
  ],
  sourcesOfError: [
    'The resistance of the windings, which makes the loaded V_s lower than the ideal value.',
    'Flux leakage, so not all the primary flux links the secondary.',
    'Eddy-current and hysteresis losses in the core.'
  ],
  tips: [
    'Load the secondary lightly: V_s/V_p then comes very close to N_s/N_p.',
    'The efficiency is highest near the load at which the copper loss equals the iron loss.'
  ],
  viva: [
    { q: 'What is the principle of a transformer?', a: 'Mutual induction: a changing current in the primary induces an emf in the secondary.' },
    { q: 'Why can it not work on dc?', a: 'A steady current gives a constant flux, so no emf is induced in the secondary.' },
    { q: 'Why is the core laminated?', a: 'The thin insulated sheets break up the eddy-current paths and reduce the heating of the core.' },
    { q: 'If the voltage is stepped up, what happens to the current?', a: 'It is stepped down in the same ratio, since the power cannot exceed the input.' },
    { q: 'Name the losses in a transformer.', a: 'Copper loss, eddy-current loss, hysteresis loss and flux leakage.' }
  ],
  resultTemplate:
    'The ratio of the secondary to the primary voltage agreed with the turns ratio N_s/N_p, the currents were in the inverse ratio, and the efficiency was less than 100 % because of the copper and iron losses.'
};

/* ------------------------------------------------------------------- model */

interface Tx {
  np: number;
  ns: number;
  vp: number;
  rl: number;
  rw: number;
  pfe: number;
  ratio: number;
  vs0: number;
  is: number;
  vs: number;
  ps: number;
  pcu: number;
  pin: number;
  ip: number;
  eta: number;
}

function tx(params: ParamValues, rlOverride?: number, pfeOverride?: number): Tx {
  const np = num(params, 'np', 200);
  const ns = num(params, 'ns', 400);
  const vp = num(params, 'vp', 100);
  const rl = rlOverride ?? num(params, 'rl', 100);
  const rw = num(params, 'rw', 2);
  const pfe = pfeOverride ?? num(params, 'pfe', 1);
  const ratio = ns / np;
  const vs0 = vp * ratio;
  const is = vs0 / (rl + rw);
  const vs = is * rl;
  const ps = vs * is;
  const pcu = is * is * rw;
  const pin = ps + pcu + pfe;
  return { np, ns, vp, rl, rw, pfe, ratio, vs0, is, vs, ps, pcu, pin, ip: pin / vp, eta: pin > 0 ? ps / pin : 0 };
}

function compute(params: ParamValues): ModelOutput {
  const d = tx(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('np', 'Primary turns', d.np, 50, 500),
    validateRange('ns', 'Secondary turns', d.ns, 50, 500),
    validateRange('vp', 'Primary voltage', d.vp, 5, 120),
    validateRange('rl', 'Load resistance', d.rl, 10, 500)
  );
  if (d.vs > 500) {
    issues.push({ field: 'ns', severity: 'warning', message: 'The secondary voltage is dangerously high — a real step-up transformer of this ratio needs proper insulation.' });
  }
  if (d.pin > 2000) {
    issues.push({ field: 'rl', severity: 'warning', message: 'The power is very large for a laboratory transformer — raise the load resistance.' });
  }
  const curve = (pfe: number) => {
    const pts: { x: number; y: number }[] = [];
    for (let k = 0; k <= 120; k += 1) {
      const rl = 10 * Math.pow(50, k / 120);
      pts.push({ x: rl, y: tx(params, rl, pfe).eta * 100 });
    }
    return pts;
  };
  return {
    issues,
    readouts: [
      ro('vs', 'Secondary voltage Vₛ', d.vs, 'V', 3),
      ro('ratio', 'Turns ratio Nₛ/Nₚ', d.ratio, '', 3, { sub: d.ratio > 1.001 ? 'step-up' : d.ratio < 0.999 ? 'step-down' : '1 : 1' }),
      ro('is', 'Secondary current Iₛ', d.is, 'A', 3),
      ro('ip', 'Primary current Iₚ', d.ip, 'A', 3),
      ro('pout', 'Output power', d.ps, 'W', 3),
      ro('loss', 'Total loss', d.pcu + d.pfe, 'W', 3),
      ro('eta', 'Efficiency η', d.eta * 100, '%', 3)
    ],
    graph: {
      title: 'Efficiency against load resistance',
      xLabel: 'R (Ω)',
      yLabel: 'η (%)',
      series: [
        { key: 'eta', label: 'with iron loss', color: '#ffb347', points: curve(d.pfe) },
        { key: 'eta0', label: 'no iron loss', color: '#8497ad', points: curve(0), dashed: true }
      ],
      markers: [{ x: d.rl, y: d.eta * 100, label: `${(d.eta * 100).toFixed(1)} %`, color: '#45d68b' }],
      live: { x: d.rl, y: d.eta * 100 }
    },
    description: `A transformer with ${d.np.toFixed(0)} primary and ${d.ns.toFixed(0)} secondary turns on ${d.vp.toFixed(0)} volt gives ${spokenQuantity(d.vs, 'volt', 3)} across a ${d.rl.toFixed(0)} ohm load. It is a ${d.ratio > 1.001 ? 'step-up' : d.ratio < 0.999 ? 'step-down' : 'one-to-one'} transformer. The secondary current is ${spokenQuantity(d.is, 'ampere', 3)}, the primary current ${spokenQuantity(d.ip, 'ampere', 3)} and the efficiency ${(d.eta * 100).toFixed(1)} percent.`,
    result: `N_s/N_p = ${d.ratio.toFixed(3)}; on load V_s = ${d.vs.toFixed(2)} V (no-load ${d.vs0.toFixed(2)} V). I_s = ${formatQuantity(d.is, 'A', 3)}, I_p = ${formatQuantity(d.ip, 'A', 3)}. P_out = ${d.ps.toFixed(2)} W, copper loss ${d.pcu.toFixed(2)} W, iron loss ${d.pfe.toFixed(2)} W, η = ${(d.eta * 100).toFixed(2)} %.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;

/** Turns drawn on a vertical limb: a back arc behind the core and a bright front arc. */
function Winding({ cx, turns, color }: { cx: number; turns: number; color: string }) {
  const y0 = 130;
  const y1 = 208;
  const pitch = (y1 - y0) / turns;
  const out = [];
  for (let k = 0; k < turns; k += 1) {
    const y = y0 + pitch * (k + 0.5);
    out.push(
      <g key={k}>
        <path d={`M ${cx - 30} ${y} A 30 5 0 0 1 ${cx + 30} ${y}`} fill="none" stroke="#6b3a12" strokeWidth={Math.min(4, pitch * 0.8)} />
        <path d={`M ${cx - 30} ${y} A 30 5 0 0 0 ${cx + 30} ${y}`} fill="none" stroke={color} strokeWidth={Math.min(4, pitch * 0.8)} />
      </g>
    );
  }
  return <g>{out}</g>;
}

function Stage({ params, set, control }: StageApi) {
  const d = tx(params);
  const turnsDrawn = (n: number) => Math.max(5, Math.min(16, Math.round(n / 32)));
  const barMax = 250;
  const scale = barMax / Math.max(d.pin, 1e-9);
  const lossW = d.pcu + d.pfe;
  const kind = d.ratio > 1.001 ? 'step-up' : d.ratio < 0.999 ? 'step-down' : 'one-to-one';

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      {/* wiring */}
      <g fill="none" className="lead">
        <path d="M 130 150 V 134 H 288" />
        <path d="M 130 190 V 204 H 288" />
        <path d="M 512 134 H 584" />
        <path d="M 656 134 H 700 V 204 H 512" />
      </g>
      {/* laminated soft-iron core */}
      <path d="M 300 100 H 500 V 238 H 300 Z M 336 126 V 212 H 464 V 126 Z" fillRule="evenodd" fill="url(#lab-metal)" stroke="#3a4656" strokeWidth={1.5} />
      <path d="M 318 205 V 113 H 482 V 205" fill="none" stroke="#ffc65c" strokeWidth={2} strokeDasharray="6 5" markerEnd="url(#ray-head-warm)" />
      <text x={400} y={156} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffe9c4">flux Φ (ac)</text>
      <text x={400} y={178} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8">iron core</text>
      <Winding cx={318} turns={turnsDrawn(d.np)} color="#ffa24c" />
      <Winding cx={482} turns={turnsDrawn(d.ns)} color="#ff7a3c" />
      {/* source */}
      <circle cx={130} cy={170} r={22} fill="#101a28" stroke="#9fb0c2" strokeWidth={1.6} />
      <path d="M 116 170 Q 123 156 130 170 T 144 170" fill="none" stroke="#ffc65c" strokeWidth={2.4} />
      <text x={130} y={110} textAnchor="middle" style={{ fontSize: 13 }} fontWeight={650} fill="#eaf1f8">V_p = {d.vp.toFixed(0)} V</text>
      <text x={210} y={166} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">I_p = {d.ip.toFixed(2)} A</text>
      <text x={246} y={126} textAnchor="middle" style={{ fontSize: 12 }} fill="#ffb347">N_p = {d.np.toFixed(0)}</text>
      {/* load */}
      <Resistor x={620} y={134} value={d.rl} live />
      <text x={620} y={106} textAnchor="middle" style={{ fontSize: 13 }} fontWeight={650} fill="#eaf1f8">V_s = {d.vs.toFixed(1)} V</text>
      <text x={590} y={190} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">I_s = {d.is.toFixed(2)} A</text>
      <text x={556} y={126} textAnchor="middle" style={{ fontSize: 12 }} fill="#ff9d6a">N_s = {d.ns.toFixed(0)}</text>

      {/* power balance */}
      <text x={60} y={276} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Power balance</text>
      <rect x={130} y={288} width={d.pin * scale} height={16} rx={3} fill="#ffb347" />
      <text x={60} y={301} style={{ fontSize: 12 }} fill="#c9d7e6">P in</text>
      <text x={130 + d.pin * scale + 8} y={301} style={{ fontSize: 12 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{d.pin.toFixed(1)} W</text>
      <rect x={130} y={314} width={d.ps * scale} height={16} rx={3} fill="#45d68b" />
      <text x={60} y={327} style={{ fontSize: 12 }} fill="#c9d7e6">P out</text>
      <text x={130 + d.ps * scale + 8} y={327} style={{ fontSize: 12 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{d.ps.toFixed(1)} W</text>
      <rect x={130} y={340} width={Math.max(2, lossW * scale)} height={16} rx={3} fill="#ff6b6b" />
      <text x={60} y={353} style={{ fontSize: 12 }} fill="#c9d7e6">Losses</text>
      <text x={130 + Math.max(2, lossW * scale) + 8} y={353} style={{ fontSize: 12 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">{lossW.toFixed(2)} W</text>

      <text x={540} y={290} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">Copper loss I_s²r = {d.pcu.toFixed(2)} W</text>
      <text x={540} y={312} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">Iron loss = {d.pfe.toFixed(2)} W</text>
      <text x={540} y={340} style={{ fontSize: 14 }} fontWeight={700} fill="#45d68b" fontFamily="ui-monospace, monospace">η = {(d.eta * 100).toFixed(1)} %</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        V_s/V_p = {(d.vs / d.vp).toFixed(3)} · N_s/N_p = {d.ratio.toFixed(3)}
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        {kind} transformer · I_p/I_s = {(d.ip / d.is).toFixed(3)}
      </text>

      <Knob spec={control('np', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={110} y={424} radius={16} label="Primary turns Nₚ" />
      <Knob spec={control('ns', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={290} y={424} radius={16} label="Secondary turns Nₛ" />
      <Knob spec={control('vp', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={470} y={424} radius={16} label="Primary voltage Vₚ" />
      <Knob spec={control('rl', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={650} y={424} radius={16} label="Load resistance R" />
    </svg>
  );
}

export default function TransformerExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = tx(params);
        return (
          <>
            <ViewPill label="Vₛ" value={d.vs.toFixed(1)} unit="V" />
            <ViewPill label="η" value={(d.eta * 100).toFixed(1)} unit="%" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = tx(p);
        const last = rows.length ? rows[rows.length - 1] : undefined;
        return {
          title: 'Observation table — transformer',
          graph: { x: 'nratio', y: 'ratio', fit: true },
          columns: [
            col('np', 'Nₚ', '', 0),
            col('ns', 'Nₛ', '', 0),
            col('vp', 'Vₚ', 'V', 1),
            col('vs', 'Vₛ', 'V', 2),
            col('nratio', 'Nₛ/Nₚ', '', 3, true),
            col('ratio', 'Vₛ/Vₚ', '', 3, true)
          ],
          capture: () => ({ np: d.np, ns: d.ns, vp: d.vp, vs: d.vs, nratio: 0, ratio: 0 }),
          derive: (row) => ({ ...row, nratio: Number(row.ns) / Number(row.np), ratio: Number(row.vs) / Number(row.vp) }),
          comparison: {
            label: 'Voltage ratio Vₛ/Vₚ',
            unit: '',
            experimental: last ? Number(last.vs) / Number(last.vp) : Number.NaN,
            theoretical: last ? Number(last.ns) / Number(last.np) : d.ratio,
            precision: 3
          },
          captureHint: 'Change the turns between readings; a light load gives V_s/V_p closest to N_s/N_p.'
        };
      }}
    />
  );
}

export { definition, education };
