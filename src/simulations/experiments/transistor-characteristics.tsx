import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './transistor-characteristics.meta';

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
  accent: '#ff9d6a',
  controls: [
    { kind: 'slider', key: 'ib', label: 'Base current Iʙ', symbol: 'Iʙ', unit: 'μA', min: 0, max: 100, step: 5, initial: 40, precision: 0, stage: { x: 110, y: 424, length: 0 } },
    { kind: 'slider', key: 'beta', label: 'Current gain β', symbol: 'β', unit: '', min: 50, max: 300, step: 5, initial: 120, precision: 0, stage: { x: 290, y: 424, length: 0 } },
    { kind: 'slider', key: 'vcc', label: 'Supply voltage V_CC', symbol: 'V_CC', unit: 'V', min: 5, max: 15, step: 0.5, initial: 12, precision: 1, stage: { x: 470, y: 424, length: 0 } },
    { kind: 'slider', key: 'rc', label: 'Collector resistor Rᴄ', symbol: 'Rᴄ', unit: 'kΩ', min: 0.5, max: 5, step: 0.1, initial: 2, precision: 1, stage: { x: 650, y: 424, length: 0 } }
  ],
  defaults: { ib: 40, beta: 120, vcc: 12, rc: 2 }
};

const education: EducationPack = {
  theory: [
    'In an NPN transistor the base-emitter junction is forward biased (about 0.7 V in silicon) and the base-collector junction reverse biased. A small base current Iʙ injected into the base controls a much larger collector current I_C, because most electrons that cross the thin base are swept on into the collector. The current gain is β = I_C/I_B, typically 50 to 300.',
    'The output characteristic is the graph of I_C against V_CE at a fixed I_B. For small V_CE the curve rises steeply (saturation region); beyond about 1 V it is nearly flat (active region), showing that the collector current hardly depends on V_CE. With I_B = 0 the collector current is only the leakage, so the transistor is cut off.',
    'The load line is the straight line V_CE = V_CC − I_C R_C drawn on the characteristics. Where it crosses the curve for the chosen I_B is the operating point (Q-point). A transistor used as a switch is driven between cut-off and saturation; one used as an amplifier is biased so that the Q-point lies in the middle of the active region.'
  ],
  formulas: [
    { tex: 'I_E = I_B + I_C, \\qquad I_C = \\beta I_B', caption: 'Current relations in the common-emitter mode.' },
    { tex: 'V_{CE} = V_{CC} - I_C R_C', caption: 'Load line of the collector circuit.' },
    { tex: '\\beta = \\frac{\\Delta I_C}{\\Delta I_B}\\Big|_{V_{CE}}', caption: 'Current gain measured from the characteristics.' },
    { tex: 'I_{C,sat} \\approx \\frac{V_{CC}}{R_C}', caption: 'Largest collector current, reached in saturation.' }
  ],
  variables: [
    { symbol: 'I_B', name: 'Base current', unit: 'μA' },
    { symbol: 'I_C', name: 'Collector current', unit: 'mA' },
    { symbol: 'V_{CE}', name: 'Collector-emitter voltage', unit: 'V' },
    { symbol: '\\beta', name: 'Current gain', unit: '—', note: 'I_C / I_B' },
    { symbol: 'R_C', name: 'Collector resistor', unit: 'kΩ' }
  ],
  procedure: [
    'Connect the NPN transistor in common-emitter mode with the base supply and collector supply as shown.',
    'Set I_B = 0 and note the collector current; this is the leakage (cut-off).',
    'Set I_B to a fixed value and vary V_CE in steps from 0 to about 10 V, recording I_C each time.',
    'Repeat for several values of I_B and plot the output characteristics.',
    'Draw the load line through (V_CC, 0) and (0, V_CC/R_C) and locate the operating point.',
    'Calculate β = I_C/I_B at the operating point and compare with the value marked on the transistor.'
  ],
  precautions: [
    'Keep the base current small; a transistor overheats if I_C is too large.',
    'Check the polarity of the supplies: the emitter-base junction must be forward biased.',
    'Measure with meters of suitable range; the base current is only microamperes.'
  ],
  sourcesOfError: [
    'Variation of β from one transistor to another and with temperature.',
    'The meters’ internal resistances, which change the voltages slightly.',
    'Reading the knee of the curves by eye.'
  ],
  tips: [
    'β is not a constant: it varies with I_C, so the spacing of the output curves is not exactly uniform.',
    'For a switch, make I_B large enough that β I_B > V_CC/R_C so the transistor saturates.'
  ],
  viva: [
    { q: 'What is the current gain of a transistor?', a: 'β = I_C/I_B; a small base current controls a much larger collector current.' },
    { q: 'Why is the base made thin and lightly doped?', a: 'So that most electrons crossing the base reach the collector, giving a high current gain.' },
    { q: 'What is the load line?', a: 'The line V_CE = V_CC − I_C R_C; the operating point is where it meets the characteristic for the chosen base current.' },
    { q: 'What are the regions of operation?', a: 'Cut-off (I_B = 0), active (the amplifier region) and saturation (V_CE small, switch on).' },
    { q: 'Which junction is forward biased in an NPN transistor?', a: 'The emitter-base junction; the base-collector junction is reverse biased.' }
  ],
  resultTemplate:
    'The output characteristics rose steeply at small V_CE and became flat in the active region; the operating point gave β = I_C/I_B close to the marked value.'
};

/* ------------------------------------------------------------------- model */

const KNEE = 0.25;

/** Collector current (A) on the characteristic for base current ib (A) at collector-emitter voltage vce. */
function icCurve(ib: number, beta: number, vce: number): number {
  return beta * ib * (1 - Math.exp(-Math.max(vce, 0) / KNEE));
}

interface Tr {
  ib: number;
  beta: number;
  vcc: number;
  rc: number;
  ic: number;
  vce: number;
  gain: number;
  mode: string;
  icSat: number;
}

function tr(params: ParamValues): Tr {
  const ib = num(params, 'ib', 40) * 1e-6;
  const beta = num(params, 'beta', 120);
  const vcc = num(params, 'vcc', 12);
  const rc = num(params, 'rc', 2) * 1e3;
  const icSat = vcc / rc;
  let best = { vce: vcc, ic: 0, err: Number.POSITIVE_INFINITY };
  for (let k = 0; k <= 800; k += 1) {
    const vce = (vcc * k) / 800;
    const ic = icCurve(ib, beta, vce);
    const load = (vcc - vce) / rc;
    const err = Math.abs(ic - load);
    if (err < best.err) best = { vce, ic, err };
  }
  const ic = best.ic;
  const vce = best.vce;
  const mode = ib <= 0 ? 'cut-off' : vce < 0.5 ? 'saturation' : 'active';
  return { ib, beta, vcc, rc, ic, vce, gain: ib > 0 ? ic / ib : 0, mode, icSat };
}

function compute(params: ParamValues): ModelOutput {
  const d = tr(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('ib', 'Base current', num(params, 'ib', 40), 0, 100),
    validateRange('beta', 'Current gain', num(params, 'beta', 120), 50, 300),
    validateRange('vcc', 'Supply voltage', d.vcc, 5, 15),
    validateRange('rc', 'Collector resistor', num(params, 'rc', 2), 0.5, 5)
  );
  if (d.ic > 0.02) {
    issues.push({ field: 'ib', severity: 'warning', message: 'Collector current above 20 mA — check the power rating of the transistor.' });
  }
  const curves = [0, 20, 40, 60, 80].map((m) => ({
    key: `ib${m}`,
    label: `Iʙ = ${m} μA`,
    color: m === 0 ? '#8497ad' : '#ff9d6a',
    points: Array.from({ length: 61 }, (_, k) => {
      const vce = (d.vcc * k) / 60;
      return { x: vce, y: icCurve(m * 1e-6, d.beta, vce) * 1e3 };
    })
  }));
  const load = Array.from({ length: 61 }, (_, k) => {
    const vce = (d.vcc * k) / 60;
    return { x: vce, y: ((d.vcc - vce) / d.rc) * 1e3 };
  });
  return {
    issues,
    readouts: [
      ro('ic', 'Collector current I_C', d.ic * 1e3, 'mA', 3),
      ro('vce', 'Collector-emitter V_CE', d.vce, 'V', 3, { sub: d.mode }),
      ro('gain', 'Current gain I_C/I_B', d.gain, '', 3),
      ro('icsat', 'Saturation current V_CC/R_C', d.icSat * 1e3, 'mA', 3),
      ro('pc', 'Collector dissipation', d.ic * d.vce * 1e3, 'mW', 3)
    ],
    graph: {
      title: 'Output characteristics and load line',
      xLabel: 'V_CE (V)',
      yLabel: 'I_C (mA)',
      series: [...curves, { key: 'load', label: 'load line', color: '#9fe6ff', points: load, dashed: true }],
      markers: [{ x: d.vce, y: d.ic * 1e3, label: 'Q', color: '#45d68b' }],
      live: { x: d.vce, y: d.ic * 1e3 }
    },
    description: `An NPN transistor with a base current of ${(d.ib * 1e6).toFixed(0)} microamperes and gain ${d.beta.toFixed(0)} has a collector current of ${(d.ic * 1e3).toFixed(2)} milliamperes at V_CE = ${d.vce.toFixed(2)} volts, which is in the ${d.mode} region.`,
    result: `I_C = ${(d.ic * 1e3).toFixed(3)} mA at V_CE = ${d.vce.toFixed(3)} V; I_C/I_B = ${d.gain.toFixed(1)} (${d.mode}).`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const PX0 = 430;
const PX1 = 720;
const PYB = 280;
const PYT = 120;
const ICMAX = 30;
const VMAX = 12;
const mx = (v: number) => PX0 + (v / VMAX) * (PX1 - PX0);
const my = (ma: number) => PYB - (ma / ICMAX) * (PYB - PYT);

function Stage({ params, set, control }: StageApi) {
  const d = tr(params);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={262} rx={12} />
      {/* common-emitter schematic */}
      <g fill="none" className="lead">
        <path d="M 180 112 V 146" />
        <path d="M 180 180 V 194" />
        <path d="M 96 216 H 160" />
        <path d="M 180 238 V 258" />
      </g>
      <text x={190} y={124} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">V_CC = {d.vcc.toFixed(1)} V</text>
      <rect x={172} y={146} width={16} height={34} rx={3} fill="#2d3b4c" stroke="#9fb0c2" />
      <text x={200} y={168} style={{ fontSize: 12 }} fill="#ffd991" fontFamily="ui-monospace, monospace">Rᴄ = {(d.rc / 1e3).toFixed(1)} kΩ</text>
      <circle cx={180} cy={216} r={22} fill="none" stroke="#9fb0c2" strokeWidth={1.6} />
      <line x1={160} y1={204} x2={160} y2={228} stroke="#e8eef6" strokeWidth={3} />
      <line x1={160} y1={210} x2={180} y2={194} stroke="#9fb0c2" strokeWidth={1.6} />
      <line x1={160} y1={222} x2={180} y2={238} stroke="#9fb0c2" strokeWidth={1.6} />
      <path d="M 170 230 L 176 236 L 168 238 Z" fill="#ffb347" />
      <text x={208} y={200} style={{ fontSize: 12 }} fill="#9fe6ff">C</text>
      <text x={208} y={244} style={{ fontSize: 12 }} fill="#ffb347">E</text>
      <text x={60} y={200} style={{ fontSize: 12.5 }} fill="#ffb347" fontFamily="ui-monospace, monospace">Iʙ = {(d.ib * 1e6).toFixed(0)} μA</text>
      <text x={60} y={286} style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">I_C = {(d.ic * 1e3).toFixed(2)} mA</text>
      <text x={60} y={306} style={{ fontSize: 12.5 }} fill="#9fe6ff" fontFamily="ui-monospace, monospace">V_CE = {d.vce.toFixed(2)} V</text>
      <text x={60} y={326} style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">β = {d.gain.toFixed(1)} ({d.mode})</text>

      {/* output characteristics */}
      <g stroke="#4b5f76" strokeWidth={1.2}>
        <line x1={PX0} y1={PYB} x2={PX1} y2={PYB} />
        <line x1={PX0} y1={PYT - 6} x2={PX0} y2={PYB} />
      </g>
      {[0, 10, 20, 30].map((v) => (
        <text key={v} x={PX0 - 8} y={my(v) + 4} textAnchor="end" style={{ fontSize: 11.5 }} fill="#9fb3c8">{v}</text>
      ))}
      {[0, 4, 8, 12].map((v) => (
        <text key={v} x={mx(v)} y={PYB + 16} textAnchor="middle" style={{ fontSize: 11.5 }} fill="#9fb3c8">{v}</text>
      ))}
      <text x={PX1} y={PYB + 32} textAnchor="end" style={{ fontSize: 12 }} fill="#c9d7e6">V_CE (V)</text>
      <text x={PX0 + 4} y={PYT - 12} style={{ fontSize: 12 }} fill="#c9d7e6">I_C (mA)</text>
      {[0, 20, 40, 60, 80].map((m) => {
        const pts = Array.from({ length: 41 }, (_, k) => {
          const v = (VMAX * k) / 40;
          const ic = icCurve(m * 1e-6, d.beta, v) * 1e3;
          return `${k === 0 ? 'M' : 'L'} ${mx(v).toFixed(1)} ${my(Math.min(ic, ICMAX)).toFixed(1)}`;
        }).join(' ');
        return <path key={m} d={pts} fill="none" stroke={m === 0 ? '#8497ad' : '#ff9d6a'} strokeWidth={m === Math.round(d.ib * 1e6 / 20) * 20 ? 2.8 : 1.4} />;
      })}
      <line x1={mx(0)} y1={my(d.vcc / d.rc * 1e3)} x2={mx(d.vcc)} y2={my(0)} stroke="#9fe6ff" strokeDasharray="5 4" strokeWidth={1.4} />
      <circle cx={mx(d.vce)} cy={my(Math.min(d.ic * 1e3, ICMAX))} r={6} fill="#45d68b" stroke="#fff" strokeWidth={1.4} />
      <text x={mx(d.vce) + 10} y={my(d.ic * 1e3) - 8} style={{ fontSize: 12 }} fill="#45d68b">Q</text>

      <text x={PX0} y={PYB + 52} style={{ fontSize: 12 }} fill="#9fb3c8">Iʙ steps 0–80 μA; bold curve = chosen Iʙ</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        I_C = {(d.ic * 1e3).toFixed(2)} mA · V_CE = {d.vce.toFixed(2)} V · {d.mode}
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        β = I_C/I_B = {d.gain.toFixed(1)} · I_C,sat = V_CC/R_C = {(d.icSat * 1e3).toFixed(2)} mA
      </text>

      <Knob spec={control('ib', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={110} y={424} radius={16} label="Base current Iʙ" />
      <Knob spec={control('beta', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={290} y={424} radius={16} label="Current gain β" />
      <Knob spec={control('vcc', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={470} y={424} radius={16} label="Supply voltage V_CC" />
      <Knob spec={control('rc', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={650} y={424} radius={16} label="Collector resistor Rᴄ" />
    </svg>
  );
}

export default function TransistorCharacteristicsExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = tr(params);
        return (
          <>
            <ViewPill label="I_C" value={(d.ic * 1e3).toFixed(2)} unit="mA" />
            <ViewPill label="β" value={d.gain.toFixed(0)} unit="" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = tr(p);
        return {
          title: 'Observation table — transistor gain',
          graph: { x: 'ib', y: 'ic', fit: true },
          columns: [col('ib', 'I_B', 'μA', 0), col('vce', 'V_CE', 'V', 2), col('ic', 'I_C', 'mA', 3), col('gain', 'β = I_C/I_B', '', 1, true)],
          capture: () => ({ ib: d.ib * 1e6, vce: d.vce, ic: d.ic * 1e3, gain: 0 }),
          derive: (row) => ({ ...row, gain: Number(row.ib) > 0 ? Number(row.ic) / (Number(row.ib) * 1e-3) : 0 }),
          comparison: { label: 'Current gain β (mean of readings)', unit: '', experimental: rows.length ? rows.reduce((a, r) => a + Number(r.ic) / (Number(r.ib) * 1e-3), 0) / rows.length : Number.NaN, theoretical: d.beta, precision: 1 },
          captureHint: 'Change I_B between readings at a fixed V_CE in the active region; β = ΔI_C/ΔI_B.'
        };
      }}
    />
  );
}

export { definition, education };
