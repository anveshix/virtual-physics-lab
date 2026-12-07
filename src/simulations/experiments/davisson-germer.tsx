import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { BenchBoard } from '@/components/instruments/BenchBoard';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { col, num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './davisson-germer.meta';

export { meta };

const D_NI = 0.091; // nm, nickel lattice spacing used in the 1927 experiment
const H_OVER_SQRT2ME = 1.226; // nm·√V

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
  accent: '#c9a7ff',
  controls: [
    { kind: 'slider', key: 'v', label: 'Accelerating voltage V', symbol: 'V', unit: 'V', min: 20, max: 120, step: 1, initial: 54, precision: 0, stage: { x: 160, y: 424, length: 0 } },
    { kind: 'slider', key: 'phi', label: 'Scattering angle φ', symbol: 'φ', unit: '°', min: 30, max: 90, step: 1, initial: 50, precision: 0, stage: { x: 400, y: 424, length: 0 } },
    { kind: 'slider', key: 'w', label: 'Peak width', symbol: 'Δ', unit: 'V', min: 4, max: 20, step: 1, initial: 10, precision: 0, hint: 'Width of the intensity peak in volts: it depends on crystal quality and beam spread' }
  ],
  defaults: { v: 54, phi: 50, w: 10 }
};

const education: EducationPack = {
  theory: [
    'De Broglie proposed that a particle of momentum p has a wavelength λ = h/p. An electron accelerated through a potential difference V has kinetic energy eV, so p = √(2meV) and λ = h/√(2meV). For V in volts and λ in nanometres this is λ ≈ 1.226/√V nm; at 54 V the wavelength is about 0.167 nm.',
    'Davisson and Germer fired an electron beam at a nickel crystal and measured the number of electrons scattered into a detector at a fixed angle. A crystal acts as a diffraction grating for waves whose wavelength is comparable to the spacing of its atomic planes. Constructive interference from successive planes occurs when nλ = 2d sin θ, where θ is the glancing angle between the beam and the planes.',
    'The scattering angle φ and the glancing angle are related by θ = (180° − φ)/2 = 90° − φ/2. For φ = 50° and d = 0.091 nm, the first maximum (n = 1) occurs at about 54–55 V, where the de Broglie wavelength matches 2d sin θ. The observed peak confirmed the wave nature of electrons.'
  ],
  formulas: [
    { tex: '\\lambda = \\frac{h}{p} = \\frac{h}{\\sqrt{2meV}}', caption: 'de Broglie wavelength of an electron accelerated through V.' },
    { tex: '\\lambda \\approx \\frac{1.226}{\\sqrt{V}}\\ \\text{nm}', caption: 'Numerical form with V in volts.' },
    { tex: 'n\\lambda = 2d\\sin\\theta', caption: 'Bragg condition for diffraction from a set of planes.' },
    { tex: '\\theta = 90^\\circ - \\frac{\\phi}{2}', caption: 'Glancing angle from the scattering angle φ.' }
  ],
  variables: [
    { symbol: 'V', name: 'Accelerating voltage', unit: 'V' },
    { symbol: 'λ', name: 'de Broglie wavelength', unit: 'nm' },
    { symbol: 'd', name: 'Spacing of the nickel planes', unit: 'nm', note: '0.091 nm' },
    { symbol: 'φ', name: 'Scattering angle', unit: '°' },
    { symbol: 'θ', name: 'Glancing angle to the planes', unit: '°' }
  ],
  procedure: [
    'Set the scattering angle φ = 50° and the accelerating voltage to 20 V.',
    'Increase V in steps of 2 V and record the scattered current at the detector.',
    'Plot the current against V and identify the voltage at which it is a maximum.',
    'Calculate the de Broglie wavelength at that voltage using λ = 1.226/√V nm.',
    'Calculate λ from the Bragg condition λ = 2d sin θ and compare with the value from step 4.',
    'Repeat at another scattering angle and check that the peak voltage changes as predicted.'
  ],
  precautions: [
    'Carry out the experiment in a good vacuum so that the electrons are not scattered by gas molecules.',
    'Keep the crystal clean; surface oxide spoils the diffraction pattern.',
    'Use a stable accelerating supply, since the peak position depends on V.'
  ],
  sourcesOfError: [
    'Spread of energies in the electron beam, which broadens the peak.',
    'Imperfect alignment of the crystal face with the beam.',
    'Approximate lattice spacing of the crystal surface.'
  ],
  tips: [
    'The peak position depends on the angle: a larger φ moves the peak to a lower voltage.',
    'The wavelength of 54 V electrons (about 0.167 nm) is comparable to the atomic spacing, which is why a crystal diffracts them.'
  ],
  viva: [
    { q: 'What is the de Broglie wavelength?', a: 'λ = h/p, the wavelength associated with a moving particle of momentum p.' },
    { q: 'Why was nickel used?', a: 'It gives a clean, single-crystal surface whose atomic planes produce a strong diffraction peak for electrons.' },
    { q: 'What does the Davisson–Germer experiment prove?', a: 'That electrons have wave properties, confirming de Broglie’s hypothesis.' },
    { q: 'How does the wavelength change if V is increased?', a: 'It decreases, as λ is proportional to 1/√V.' },
    { q: 'Why does a heavy particle show a much shorter wavelength?', a: 'For the same kinetic energy its momentum is larger, so λ = h/p is smaller.' }
  ],
  resultTemplate:
    'The scattered electron intensity peaked at about 54 V for a scattering angle of 50°, where the de Broglie wavelength agreed with the Bragg condition.'
};

/* ------------------------------------------------------------------- model */

interface Dg {
  v: number;
  phi: number;
  w: number;
  lam: number;
  theta: number;
  vPeak: number;
  lamBragg: number;
  intensity: number;
}

function theta(phi: number): number {
  return 90 - phi / 2;
}

function dg(params: ParamValues, vOverride?: number): Dg {
  const v = vOverride ?? num(params, 'v', 54);
  const phi = num(params, 'phi', 50);
  const w = num(params, 'w', 10);
  const th = theta(phi);
  const lamBragg = 2 * D_NI * Math.sin((th * Math.PI) / 180);
  const vPeak = (H_OVER_SQRT2ME / lamBragg) ** 2;
  const lam = H_OVER_SQRT2ME / Math.sqrt(v);
  const intensity = Math.exp(-(((v - vPeak) / w) ** 2));
  return { v, phi, w, lam, theta: th, vPeak, lamBragg, intensity };
}

function compute(params: ParamValues): ModelOutput {
  const d = dg(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('v', 'Accelerating voltage', d.v, 20, 120),
    validateRange('phi', 'Scattering angle', d.phi, 30, 90),
    validateRange('w', 'Peak width', d.w, 4, 20)
  );
  const curve = Array.from({ length: 101 }, (_, k) => {
    const v = 20 + (100 * k) / 100;
    return { x: v, y: dg(params, v).intensity * 100 };
  });
  return {
    issues,
    readouts: [
      ro('lam', 'de Broglie λ at V', d.lam, 'nm', 4),
      ro('lamB', 'Bragg λ = 2d sin θ', d.lamBragg, 'nm', 4),
      ro('vp', 'Predicted peak voltage', d.vPeak, 'V', 3),
      ro('th', 'Glancing angle θ', d.theta, '°', 3),
      ro('I', 'Relative intensity', d.intensity * 100, '%', 3)
    ],
    graph: {
      title: 'Scattered electron intensity against voltage',
      xLabel: 'V (V)',
      yLabel: 'intensity (%)',
      series: [{ key: 'I', label: `φ = ${d.phi.toFixed(0)}°`, color: '#c9a7ff', points: curve }],
      markers: [{ x: d.vPeak, y: 100, label: `peak ${d.vPeak.toFixed(1)} V`, color: '#45d68b' }],
      live: { x: d.v, y: d.intensity * 100 }
    },
    description: `At an accelerating voltage of ${d.v.toFixed(0)} volts the electron wavelength is ${d.lam.toFixed(3)} nanometres. With the scattering angle at ${d.phi.toFixed(0)} degrees the Bragg condition predicts a peak at ${d.vPeak.toFixed(1)} volts, and the relative intensity here is ${(d.intensity * 100).toFixed(0)} percent.`,
    result: `λ(${d.v.toFixed(0)} V) = ${d.lam.toFixed(4)} nm; Bragg λ = 2d sin θ = ${d.lamBragg.toFixed(4)} nm at θ = ${d.theta.toFixed(1)}°; predicted peak V = ${d.vPeak.toFixed(2)} V.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const CX = 330;
const CY = 166;

function Stage({ params, set, control }: StageApi) {
  const d = dg(params);
  const rad = (a: number) => (a * Math.PI) / 180;
  const beamLen = 58;
  const detR = 58;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <BenchBoard x={30} y={84} width={740} height={168} rx={12} />
      {/* electron gun */}
      <rect x={120} y={CY - 14} width={42} height={28} rx={5} fill="#1b2a3b" stroke="#9fb0c2" />
      <text x={141} y={CY + 4} textAnchor="middle" style={{ fontSize: 11 }} fill="#c9d7e6">gun</text>
      <line x1={162} y1={CY} x2={CX - 10} y2={CY} stroke="#9fe6ff" strokeWidth={2} markerEnd="url(#ray-head-cool)" />
      {/* nickel target */}
      <rect x={CX - 10} y={CY - 40} width={20} height={80} rx={3} fill="#8b97a8" stroke="#c9d7e6" />
      {[0, 1, 2, 3, 4].map((k) => (
        <line key={k} x1={CX - 10} y1={CY - 32 + k * 16} x2={CX + 10} y2={CY - 32 + k * 16} stroke="#4b5f76" strokeWidth={1} />
      ))}
      <text x={CX} y={CY + 60} textAnchor="middle" style={{ fontSize: 12 }} fill="#c9d7e6">Ni crystal</text>
      {/* detector arc and scattered beam at angle φ */}
      <path d={`M ${CX + detR * Math.cos(rad(20))} ${CY + detR * Math.sin(rad(20))} A ${detR} ${detR} 0 0 1 ${CX + detR * Math.cos(rad(100))} ${CY + detR * Math.sin(rad(100))}`} fill="none" stroke="#33465c" strokeDasharray="3 4" />
      <line x1={CX} y1={CY} x2={CX + beamLen * Math.cos(rad(d.phi))} y2={CY + beamLen * Math.sin(rad(d.phi))} stroke="#ffd257" strokeWidth={2} strokeDasharray="5 4" />
      <circle cx={CX + detR * Math.cos(rad(d.phi))} cy={CY + detR * Math.sin(rad(d.phi))} r={8} fill={`rgba(201,167,255,${0.2 + 0.8 * d.intensity})`} stroke="#c9a7ff" />
      <text x={CX + 60} y={CY + 40} style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">φ = {d.phi.toFixed(0)}°</text>
      <text x={CX + 16} y={CY - 26} style={{ fontSize: 12 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">θ = {d.theta.toFixed(0)}°</text>
      <text x={120} y={CY - 34} style={{ fontSize: 12.5 }} fill="#9fe6ff" fontFamily="ui-monospace, monospace">V = {d.v.toFixed(0)} V</text>
      <text x={120} y={CY + 52} style={{ fontSize: 12.5 }} fill="#c9d7e6" fontFamily="ui-monospace, monospace">λ = {d.lam.toFixed(3)} nm</text>

      {/* intensity against voltage */}
      <text x={420} y={276} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Intensity against accelerating voltage</text>
      <line x1={440} y1={340} x2={760} y2={340} stroke="#4b5f76" />
      <line x1={440} y1={340} x2={440} y2={288} stroke="#4b5f76" />
      <path
        d={Array.from({ length: 101 }, (_, k) => {
          const v = 20 + k;
          const x = 440 + ((v - 20) / 100) * 320;
          const y = 340 - dg(params, v).intensity * 50;
          return `${k === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        }).join(' ')}
        fill="none"
        stroke="#c9a7ff"
        strokeWidth={2}
      />
      <line x1={440 + ((d.vPeak - 20) / 100) * 320} y1={288} x2={440 + ((d.vPeak - 20) / 100) * 320} y2={340} stroke="#45d68b" strokeDasharray="4 3" />
      <circle cx={440 + ((d.v - 20) / 100) * 320} cy={340 - d.intensity * 50} r={5} fill="#ffc65c" />
      <text x={760} y={356} textAnchor="end" style={{ fontSize: 12 }} fill="#9fb3c8">V (V)</text>
      <text x={440} y={356} style={{ fontSize: 12 }} fill="#9fb3c8">20</text>

      <text x={60} y={276} style={{ fontSize: 12.5 }} fontWeight={650} fill="#c9d7e6">Bragg check: nλ = 2d sin θ</text>
      <text x={60} y={300} style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">2d sin θ = {d.lamBragg.toFixed(4)} nm</text>
      <text x={60} y={322} style={{ fontSize: 12.5 }} fill="#eaf1f8" fontFamily="ui-monospace, monospace">predicted peak V = {d.vPeak.toFixed(1)} V</text>
      <text x={60} y={344} style={{ fontSize: 12 }} fill="#9fb3c8">d = 0.091 nm (nickel)</text>

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eaf1f8">
        V = {d.v.toFixed(0)} V · λ = {d.lam.toFixed(3)} nm · intensity {(d.intensity * 100).toFixed(0)} %
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        peak at {d.vPeak.toFixed(1)} V for φ = {d.phi.toFixed(0)}°
      </text>

      <Knob spec={control('v', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={160} y={424} radius={16} label="Accelerating voltage V" />
      <Knob spec={control('phi', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={400} y={424} radius={16} label="Scattering angle φ" />
      <Knob spec={control('w', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={640} y={424} radius={16} label="Peak width" />
    </svg>
  );
}

export default function DavissonGermerExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const d = dg(params);
        return (
          <>
            <ViewPill label="λ" value={d.lam.toFixed(3)} unit="nm" />
            <ViewPill label="V peak" value={d.vPeak.toFixed(1)} unit="V" />
          </>
        );
      }}
      notebook={({ params: p, rows }) => {
        const d = dg(p);
        let best: { v: number; i: number } | null = null;
        for (const r of rows) {
          const i = Number(r.i);
          if (Number.isFinite(i) && (!best || i > best.i)) best = { v: Number(r.v), i };
        }
        return {
          title: 'Observation table — electron diffraction',
          graph: { x: 'v', y: 'i', fit: false },
          columns: [col('v', 'V', 'V', 0), col('i', 'Scattered current', 'a.u.', 2), col('lam', 'λ = 1.226/√V', 'nm', 4, true)],
          capture: () => ({ v: d.v, i: d.intensity * 100, lam: 0 }),
          derive: (row) => ({ ...row, lam: H_OVER_SQRT2ME / Math.sqrt(Number(row.v)) }),
          comparison: { label: 'Voltage of maximum current', unit: 'V', experimental: best ? best.v : Number.NaN, theoretical: d.vPeak, precision: 1 },
          captureHint: 'Step V in small increments near the expected peak and note where the scattered current is largest.'
        };
      }}
    />
  );
}

export { definition, education };
