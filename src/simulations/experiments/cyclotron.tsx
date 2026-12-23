import { useMemo, useRef } from 'react';
import { useRafLoop, useReducedMotion } from '@/hooks/useAnimation';
import type { EducationPack, ExperimentDefinition, ParamValues } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs } from '@/components/shell/Viewport';
import { CONSTANTS } from '@/physics-engine/constants';
import { cyclotronFrequency, cyclotronMaxEnergy, gyroradius } from '@/physics-engine/magnetism';
import { jToEv } from '@/physics-engine/units';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { col, num, ro } from './_shared';
import { Knob, StageSwitch, type StageApi } from '@/components/controls/StageKit';
import { Cyclotron3D, type NucleusKind } from '@/components/instruments/Cyclotron3D';

import { meta } from './cyclotron.meta';

export { meta };

const PARTICLES = [
  { value: 'proton', label: 'Proton', m: CONSTANTS.M_P, q: CONSTANTS.E_CHARGE },
  { value: 'deuteron', label: 'Deuteron', m: 2 * CONSTANTS.M_P, q: CONSTANTS.E_CHARGE },
  { value: 'alpha', label: 'Alpha particle', m: 4 * CONSTANTS.M_P, q: 2 * CONSTANTS.E_CHARGE },
  { value: 'electron', label: 'Electron (non-relativistic limit)', m: CONSTANTS.M_E, q: CONSTANTS.E_CHARGE }
];

const definition: ExperimentDefinition = {
  id: meta.id, slug: meta.slug, title: meta.title, shortTitle: meta.shortTitle, aim: meta.aim,
  unit: meta.unit, chapter: meta.chapter, kind: meta.kind, difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle, accent: '#9d8cff',
  controls: [
    {
      kind: 'segmented', key: 'view', label: 'View', initial: '2d',
      options: [
        { value: '2d', label: '2D top view' },
        { value: '3d', label: '3D cutaway' }
      ],
      hint: 'The 2D top view shows the whole spiral; the 3D cutaway removes a wedge of the chamber so you can see the dees, the gap and the ion inside.'
    },
    { kind: 'slider', key: 'b', label: 'Magnetic field', symbol: 'B', unit: 'T', min: 0.1, max: 3, step: 0.05, initial: 1, precision: 2 },
    { kind: 'slider', key: 'vGap', label: 'Gap voltage', symbol: 'V', unit: 'kV', min: 1, max: 100, step: 1, initial: 20 },
    {
      kind: 'slider', key: 'fRF', label: 'RF coarse tuning', symbol: 'f', unit: 'MHz', min: 0, max: 60, step: 1, initial: 15, precision: 0,
      hint: 'The oscillator frequency in whole megahertz. Set it to the cyclotron frequency qB/2πm, then trim the decimal part with the fine tuning.'
    },
    {
      kind: 'slider', key: 'fFine', label: 'RF fine tuning', symbol: 'Δf', unit: 'MHz', min: 0, max: 0.99, step: 0.01, initial: 0.25, precision: 2,
      hint: 'The decimal part of the oscillator frequency, in steps of 10 kHz. Resonance is only about 1 % wide, so this is the control that finds it.'
    },
    { kind: 'slider', key: 'rDee', label: 'Dee radius', symbol: 'R', unit: 'cm', min: 10, max: 80, step: 1, initial: 40, stage: { x: 3, y: 17, length: 20 } },
    { kind: 'select', key: 'particle', label: 'Particle', initial: 'proton', options: PARTICLES.map((p) => ({ value: p.value, label: p.label })) },
    { kind: 'toggle', key: 'trail', label: 'Show spiral trajectory', initial: true }
  ],
  defaults: { view: '2d', b: 1, vGap: 20, fRF: 15, fFine: 0.25, rDee: 40, particle: 'proton', trail: true }
};

const education: EducationPack = {
  theory: [
    'A charged particle moving perpendicular to a uniform magnetic field travels in a circle. The magnetic force supplies the centripetal force, so mv²/r = qvB and the radius is r = mv/qB.',
    'The time for one complete revolution is T = 2πm/qB, which contains neither the speed nor the radius. This is the crucial fact: a faster particle travels a larger circle but takes exactly the same time.',
    'A cyclotron exploits this by placing the particle between two hollow D-shaped electrodes in a strong magnetic field. An alternating voltage across the gap reverses every half period, so the particle gains energy at each crossing while its orbit spirals outwards.',
    'Because the orbital frequency is fixed by B and q/m, the accelerating voltage can be a simple radio-frequency oscillator in resonance with the motion. Nothing tunes that oscillator for you: it runs at whatever frequency you set, and only while that frequency equals qB/2πm does the ion reach the gap just as the voltage reverses, so that it is sped up every time. Detune the oscillator and the ion arrives out of step — it is accelerated at some crossings and slowed at others — so the orbit never grows.',
    'The machine itself is three-dimensional. Two hollow D-shaped electrodes — the dees — sit inside a shallow evacuated chamber between the poles of an electromagnet, with the magnetic field passing straight up through the chamber. Ions are injected at the centre and spiral out in the horizontal plane, in the space inside the dees. The 3D cutaway removes a wedge of the chamber wall so that the dees, the gap between them and the spiral can all be seen at once.',
    'The oscillator has two controls, because resonance is narrow. The coarse tuning moves in whole megahertz and covers the whole band; the fine tuning spreads only the decimal part of a megahertz across its full travel, so a tiny movement of the knob changes the frequency by a few kilohertz. At 15 MHz the resonance window is about 150 kHz wide — a single knob covering 0 to 60 MHz could never be set that precisely.',
    'The maximum energy is set by the dee radius: K = q²B²R²/2m. It does not depend on the gap voltage, which only decides how many crossings are needed to get there.'
  ],
  formulas: [
    { tex: 'r = \\frac{mv}{qB}', caption: 'Radius of the circular path.' },
    { tex: 'f = \\frac{qB}{2\\pi m}', caption: 'Cyclotron frequency — independent of speed.' },
    { tex: 'K_{max} = \\frac{q^2 B^2 R^2}{2m}', caption: 'Maximum kinetic energy for dee radius R.' },
    { tex: 'v_{max} = \\frac{qBR}{m}', caption: 'Speed at the outer edge.' }
  ],
  variables: [
    { symbol: 'q', name: 'Charge of the particle', unit: 'C' },
    { symbol: 'm', name: 'Mass of the particle', unit: 'kg' },
    { symbol: 'B', name: 'Magnetic field', unit: 'T' },
    { symbol: 'R', name: 'Dee radius', unit: 'm' },
    { symbol: 'f', name: 'Cyclotron frequency', unit: 'Hz' },
    { symbol: 'Δf', name: 'Fine-tuning part of the applied frequency', unit: 'MHz', note: 'decimal part set by the fine knob' },
    { symbol: 'K', name: 'Kinetic energy', unit: 'J' }
  ],
  procedure: [
    'Choose the particle and set the magnetic field.',
    'Note the cyclotron frequency — this is the frequency the oscillator must supply.',
    'Set the coarse tuning to the whole megahertz nearest the cyclotron frequency, then trim with the fine tuning until the indicator reads RESONANT; only then does the spiral grow.',
    'Open the 3D cutaway view, drag to walk round the machine, and identify the two dees, the gap across which the ion is accelerated, and the direction of the magnetic field.',
    'Detune the oscillator by a few per cent and watch the ion stop gaining energy.',
    'Increase the gap voltage and watch the spiral widen faster; the frequency does not change.',
    'Increase the dee radius and note the rise in the maximum energy.',
    'Record readings for several magnetic fields and verify that f is proportional to B.'
  ],
  precautions: [
    'The non-relativistic treatment fails once the speed approaches a tenth of the speed of light; beyond that the mass increases and the particle falls out of resonance.',
    'A synchrocyclotron or an isochronous cyclotron is needed at relativistic energies.',
    'The electric field inside the metal dees is zero, so the particle gains energy only in the gap.',
    'Tune the oscillator to qB/2πm before looking for a beam; off resonance the ion gains no net energy at all.'
  ],
  tips: [
    'Switch to the alpha particle: with twice the charge and four times the mass the frequency halves.',
    'Resonance is only ±1 % wide — about 150 kHz at 15 MHz. Bring the coarse knob within a megahertz, then find the last few hundred kilohertz with the fine knob.',
    'In the 3D view the ion is drawn as its nucleus: a proton is one nucleon, a deuteron two, an alpha particle four. Switch the particle and watch the cluster change.'
  ],
  viva: [
    { q: 'Why is the cyclotron frequency independent of speed?', a: 'Because T = 2πm/qB contains no v; a faster particle simply travels a proportionally larger circle.' },
    { q: 'What limits the maximum energy of a classical cyclotron?', a: 'Relativistic mass increase, which makes the particle lag behind the alternating voltage.' },
    { q: 'Why is there no electric field inside a dee?', a: 'The dees are hollow conductors, and the field inside a conductor in electrostatics is zero.' },
    { q: 'What is the resonance condition?', a: 'The oscillator frequency must equal qB/2πm.' },
    { q: 'What happens if the applied radio frequency is not equal to the cyclotron frequency?', a: 'The ion reaches the gap out of step with the reversing voltage. It is sped up at some crossings and slowed down at others, so it gains no net energy and the orbit stays small instead of spiralling out.' },
    { q: 'Why are the dees hollow?', a: 'The ion has to travel inside them. Each dee is a thin metal box open towards the gap, so the electric field exists only in the gap between the two dees while the ion moves within them.' },
    { q: 'What does the 3D cutaway show that the top view cannot?', a: 'That the dees are hollow boxes sitting in a shallow chamber, that the ion spirals in the horizontal plane between them, and that the magnetic field passes vertically through the whole chamber.' },
    { q: 'Why does the oscillator need a fine-tuning control as well as a coarse one?', a: 'The resonance window is only about 1 % of the cyclotron frequency — roughly 150 kHz at 15 MHz. A single knob covering the whole band cannot be set that precisely, so the decimal part of the frequency is given its own control, spread over the full travel of the knob.' },
    { q: 'Why can a cyclotron not accelerate neutrons?', a: 'Because they are uncharged, so neither the magnetic field nor the gap voltage acts on them.' }
  ],
  resultTemplate: 'The orbital frequency stays constant while the radius grows, and the maximum energy follows K = q²B²R²/2m.'
};

type Particle = { value: string; label: string; m: number; q: number };
const particleOf = (key: string): Particle =>
  PARTICLES.find((p) => p.value === key) ?? (PARTICLES[0] as Particle);

/**
 * How far the applied RF may sit from the cyclotron frequency and still drive
 * the ion. One percent — about 150 kHz at 15 MHz, which is why the oscillator
 * needs a fine-tuning control at all.
 */
const RESONANCE_TOL = 0.01;

/**
 * The frequency the student has dialled, in MHz: whole megahertz from the
 * coarse control plus the decimal part from the fine one. Nothing here retunes
 * it when B or the particle changes — that is the whole point of the experiment.
 */
const rfMHz = (params: ParamValues): number =>
  num(params, 'fRF', 15) + num(params, 'fFine', 0.25);

function compute(params: ParamValues): ModelOutput {
  const b = num(params, 'b', 1);
  const vGap = num(params, 'vGap', 20) * 1000;
  const rDee = num(params, 'rDee', 40) / 100;
  const p = particleOf(String(params.particle ?? 'proton'));
  const fRFMHz = rfMHz(params);
  const fRF = fRFMHz * 1e6;
  const f = cyclotronFrequency(p.q, b, p.m);
  const detune = f > 0 ? (fRF - f) / f : 0;
  const resonant = Math.abs(detune) <= RESONANCE_TOL;
  const eMax = cyclotronMaxEnergy(p.q, b, rDee, p.m);
  const vMax = (p.q * b * rDee) / p.m;
  const beta = vMax / CONSTANTS.C_LIGHT;
  // Each turn crosses the gap twice, so the energy gained per turn is 2qV joules.
  const revs = eMax / Math.max(2 * p.q * vGap, 1e-30);

  const points: { x: number; y: number }[] = [];
  for (let bb = 0.1; bb <= 3.0001; bb += 0.05) points.push({ x: bb, y: cyclotronFrequency(p.q, bb, p.m) / 1e6 });

  return {
    readouts: [
      ro('f', 'Cyclotron frequency', f, 'Hz', 4, { sub: `${(f / 1e6).toFixed(2)} MHz` }),
      ro('frf', 'Applied RF', fRF, 'Hz', 4, {
        sub: `${num(params, 'fRF', 15).toFixed(0)} MHz coarse + ${num(params, 'fFine', 0.25).toFixed(2)} MHz fine`
      }),
      ro('res', 'Resonance', resonant ? 1 : 0, '', 0, {
        text: resonant
          ? 'RESONANT'
          : f > 60e6
            ? `OUT OF RANGE — f = ${(f / 1e6).toFixed(0)} MHz, above the oscillator`
            : `OUT OF RESONANCE (${detune > 0 ? '+' : ''}${(detune * 100).toFixed(1)}%)`,
        tone: resonant ? 'normal' : 'alert'
      }),
      ro('t', 'Period', 1 / f, 's', 4),
      ro('kmax', 'Max kinetic energy', eMax, 'J', 3, { sub: `${(jToEv(eMax) / 1e6).toFixed(3)} MeV` }),
      ro('vmax', 'Max speed', vMax, 'm/s', 4, { sub: `${(beta * 100).toFixed(1)}% of c` }),
      ro('r', 'Radius at 1 MeV', gyroradius(p.m, Math.sqrt((2 * 1e6 * CONSTANTS.EV) / p.m), p.q, b), 'm', 3),
      ro('vg', 'Gap voltage', vGap / 1000, 'kV', 1),
      ro('rev', 'Revolutions to full energy', revs, '\u2014', 0, { sub: 'two gap crossings per turn' }),
      ro('tacc', 'Acceleration time', revs / f, 's', 6),
      ro('rel', 'Relativity limit', beta > 0.1 ? 1 : 0, '', 0, { text: beta > 0.1 ? 'EXCEEDED' : 'SAFE', tone: beta > 0.1 ? 'alert' : 'normal' })
    ],
    graph: {
      title: 'Cyclotron frequency against magnetic field',
      xLabel: 'B (T)',
      yLabel: 'f (MHz)',
      series: [
        { key: 'f', label: 'f = qB/2πm', color: '#9d8cff', points },
        {
          key: 'rf',
          label: `applied RF = ${(fRF / 1e6).toFixed(2)} MHz`,
          color: '#ffd257',
          dashed: true,
          points: [
            { x: 0.1, y: fRF / 1e6 },
            { x: 3, y: fRF / 1e6 }
          ]
        }
      ],
      markers: [{ x: b, y: f / 1e6, label: `${(f / 1e6).toFixed(2)} MHz`, color: '#9d8cff' }],
      live: { x: b, y: f / 1e6 }
    },
    description: `A ${p.label.toLowerCase()} in a ${b.toFixed(2)} tesla field circles at ${spokenQuantity(f, 'hertz', 4)}, so the oscillator must supply ${spokenQuantity(f, 'hertz', 4)}. It is set to ${spokenQuantity(fRF, 'hertz', 4)} — ${resonant ? 'in resonance, so the ion is accelerated at every crossing and spirals out to the dee edge' : 'out of resonance, so the ion gains no net energy and the orbit stays small'}. With dee radius ${(rDee * 100).toFixed(0)} centimetre it would leave with ${(jToEv(eMax) / 1e6).toFixed(3)} megaelectronvolt of kinetic energy.`,
    result: `For a ${p.label.toLowerCase()} in B = ${b.toFixed(2)} T the cyclotron frequency is ${formatQuantity(f, 'Hz', 4)}, independent of speed. The applied radio frequency is ${formatQuantity(fRF, 'Hz', 4)}, which is ${resonant ? 'in resonance with it' : `${Math.abs(detune * 100).toFixed(1)}% away from it`}. With R = ${(rDee * 100).toFixed(0)} cm the maximum energy is ${(jToEv(eMax) / 1e6).toFixed(3)} MeV at v = ${formatQuantity(vMax, 'm/s', 3)} (${(beta * 100).toFixed(1)}% of c).`
  };
}

/** One sampled point of the drawn orbit: where the ion is, when, and how far along. */
export interface OrbitSample {
  x: number;
  y: number;
  /** Display time in seconds from injection. */
  t: number;
  /** Path length drawn so far, in px. */
  s: number;
  /** Which half-turn (0-based) the ion is on; -1 in the gap or the exit leg. */
  half: number;
}

export interface OrbitLayout {
  cx: number;
  cy: number;
  /** Radius of the last orbit, in px — the drawn dee radius. */
  maxR: number;
  gap: number;
  /** Half-turns drawn. */
  halves: number;
  /** Display seconds per half-turn; the same for every orbit. */
  halfTime: number;
  gapTime: number;
  exitLength: number;
}

/**
 * The cyclotron spiral, built honestly. The ion gains the same energy at
 * every gap crossing, so after k crossings K ∝ k and r = mv/qB ∝ √K ∝ √k.
 * Each half-turn is a true semicircle centred on the gap edge of its dee, and
 * successive centres drift so that each orbit begins where the last left the
 * gap. Every half-turn takes the same time — the cyclotron's central fact —
 * so a larger orbit is drawn faster, not slower. With B out of the page a
 * positive ion circulates clockwise on screen.
 */
export function cyclotronOrbit(o: OrbitLayout): OrbitSample[] {
  const n = Math.max(1, Math.round(o.halves));
  const radii = Array.from({ length: n }, (_, k) => o.maxR * Math.sqrt((k + 1) / n));
  // Centre heights, chained so the ends meet across the gap.
  const yc: number[] = [0];
  for (let k = 0; k < n - 1; k++) {
    const r0 = radii[k] as number;
    const r1 = radii[k + 1] as number;
    const prev = yc[k] as number;
    yc.push(k % 2 === 0 ? prev - r0 + r1 : prev + r0 - r1);
  }
  // Put the outermost orbit on the dee centre, so the ion leaves at R.
  const shift = o.cy - (yc[n - 1] as number);

  const out: OrbitSample[] = [];
  let t = 0;
  let s = 0;
  const push = (x: number, y: number, half: number): void => {
    const last = out[out.length - 1];
    if (last) s += Math.hypot(x - last.x, y - last.y);
    out.push({ x, y, t, s, half });
  };
  const STEPS = 40;
  for (let k = 0; k < n; k++) {
    const left = k % 2 === 0;
    const r = radii[k] as number;
    const cxk = o.cx + (left ? -o.gap / 2 : o.gap / 2);
    const cyk = (yc[k] as number) + shift;
    // Left dee: bottom → left → top (θ π/2 → 3π/2). Right: top → right → bottom.
    const a0 = left ? Math.PI / 2 : -Math.PI / 2;
    for (let i = 0; i <= STEPS; i++) {
      if (k > 0 && i === 0) continue;
      const th = a0 + (Math.PI * i) / STEPS;
      if (i > 0) t += o.halfTime / STEPS;
      push(cxk + r * Math.cos(th), cyk + r * Math.sin(th), k);
    }
    if (k < n - 1) {
      // Across the gap, where the RF field does its work.
      const last = out[out.length - 1] as OrbitSample;
      t += o.gapTime;
      push(left ? o.cx + o.gap / 2 : o.cx - o.gap / 2, last.y, -1);
    }
  }
  // Out along the tangent towards the target.
  const end = out[out.length - 1] as OrbitSample;
  const dir = (n - 1) % 2 === 0 ? 1 : -1;
  t += (o.exitLength / (Math.PI * o.maxR)) * o.halfTime;
  push(end.x + dir * o.exitLength, end.y, -1);
  return out;
}

/** The sample index reached at display time t (binary search on the timestamps). */
function sampleAt(orbit: OrbitSample[], t: number): number {
  let lo = 0;
  let hi = orbit.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((orbit[mid] as OrbitSample).t <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

const CYC = { cx: 410, cy: 236, gap: 24 };
/** The largest drawable orbit; Dee radius R in cm is mapped onto 92–172 px. */
const deePx = (rDeeCm: number): number => 92 + ((rDeeCm - 10) / 70) * 80;
const MAX_HALVES = 30;

/**
 * The orbit the ion is left on when the oscillator is out of step with it: it
 * gains nothing at the gap, so it keeps circling at the radius it was injected
 * with. A closed loop, so the animation can run round it for ever.
 */
function injectionOrbit(cx: number, cy: number, r: number, period: number): OrbitSample[] {
  const N = 72;
  const out: OrbitSample[] = [];
  for (let i = 0; i <= N; i++) {
    const a = Math.PI / 2 + (2 * Math.PI * i) / N;
    out.push({
      x: cx + r * Math.cos(a),
      y: cy + r * Math.sin(a),
      t: (period * i) / N,
      s: (2 * Math.PI * r * i) / N,
      half: i % 2 === 0 ? 0 : 1
    });
  }
  return out;
}

function Stage({ params, set, control }: StageApi) {
  const b = num(params, 'b', 1);
  const vGap = num(params, 'vGap', 20) * 1000;
  const rDeeCm = num(params, 'rDee', 40);
  const rDee = rDeeCm / 100;
  const p = particleOf(String(params.particle ?? 'proton'));
  const trail = Boolean(params.trail ?? true);
  const reduced = useReducedMotion();
  // The oscillator runs at whatever the student sets — coarse plus fine. Nothing
  // here retunes it when B or the particle changes; that is the experiment.
  const fRFMHz = rfMHz(params);
  const fRF = fRFMHz * 1e6;
  const coarseMHz = num(params, 'fRF', 15);
  const fineMHz = num(params, 'fFine', 0.25);
  const f = cyclotronFrequency(p.q, b, p.m);
  const detune = f > 0 ? (fRF - f) / f : 0;
  const resonant = Math.abs(detune) <= RESONANCE_TOL;
  const vMax = (p.q * b * rDee) / p.m;
  const eMax = 0.5 * p.m * vMax * vMax;
  // Real crossings to reach R; the drawing thins them to a countable number.
  const realCrossings = Math.max(1, Math.round(eMax / (p.q * vGap)));
  const halves = Math.min(realCrossings, MAX_HALVES);
  const R = deePx(rDeeCm);

  const orbit = useMemo(
    () =>
      resonant
        ? cyclotronOrbit({ ...CYC, maxR: R, halves, halfTime: 0.36, gapTime: 0.05, exitLength: 150 })
        : injectionOrbit(CYC.cx, CYC.cy, Math.max(26, R * 0.16), 0.72),
    [resonant, R, halves]
  );
  const total = (orbit[orbit.length - 1] as OrbitSample).s;
  const duration = (orbit[orbit.length - 1] as OrbitSample).t + (resonant ? 0.9 : 0);
  const d = useMemo(
    () => orbit.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' '),
    [orbit]
  );

  const pathRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const gapRef = useRef<SVGRectElement>(null);
  const polRef = useRef<[SVGTextElement | null, SVGTextElement | null]>([null, null]);

  useRafLoop((elapsed) => {
    const t = elapsed % duration;
    const i = sampleAt(orbit, t);
    const a = orbit[i] as OrbitSample;
    const bNext = orbit[Math.min(i + 1, orbit.length - 1)] as OrbitSample;
    const span = bNext.t - a.t;
    const u = span > 0 ? Math.min(1, (t - a.t) / span) : 0;
    const x = a.x + (bNext.x - a.x) * u;
    const y = a.y + (bNext.y - a.y) * u;
    const s = a.s + (bNext.s - a.s) * u;
    // Off resonance the orbit is a closed circle, so the trail is simply shown.
    pathRef.current?.setAttribute('stroke-dashoffset', resonant ? (total - s).toFixed(1) : '0');
    dotRef.current?.setAttribute('cx', x.toFixed(1));
    dotRef.current?.setAttribute('cy', y.toFixed(1));
    // The RF reverses every half-turn: the dee the ion is heading for is negative.
    const inGap = resonant && a.half === -1 && i < orbit.length - 2;
    gapRef.current?.setAttribute('opacity', inGap ? '0.55' : '0.08');
    // The dees alternate at the *applied* frequency, whether or not the ion keeps
    // step — detune the oscillator and the signs visibly drift against the dot.
    const rfHalf = 0.36 * (f / Math.max(fRF, 1e3));
    const towardsRight = Math.floor(t / rfHalf) % 2 === 1;
    const [l, r] = polRef.current;
    if (l) l.textContent = towardsRight ? '+' : '−';
    if (r) r.textContent = towardsRight ? '−' : '+';
  }, true);

  // The 3D cutaway replaces the flat drawing; the same orbit drives both, so
  // the ion is in the same place whichever view the student is looking at.
  if (String(params.view ?? '2d') === '3d') {
    return (
      <Cyclotron3D
        path={orbit}
        cx={CYC.cx}
        cy={CYC.cy}
        particle={p.value as NucleusKind}
        particleLabel={p.label}
        resonant={resonant}
        trail={trail}
        fRFMHz={fRFMHz}
        fMHz={f / 1e6}
        reduced={reduced}
      />
    );
  }

  const left = `M${CYC.cx - CYC.gap / 2} ${CYC.cy - R} A${R} ${R} 0 0 0 ${CYC.cx - CYC.gap / 2} ${CYC.cy + R} Z`;
  const right = `M${CYC.cx + CYC.gap / 2} ${CYC.cy - R} A${R} ${R} 0 0 1 ${CYC.cx + CYC.gap / 2} ${CYC.cy + R} Z`;
  const exit = orbit[orbit.length - 1] as OrbitSample;
  const field = Array.from({ length: 12 }, (_, i) => ({ x: 640 + (i % 4) * 34, y: 104 + Math.floor(i / 4) * 30 }));

  return (
    <svg viewBox="0 0 820 470" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <defs>
        <radialGradient id="cyc-dee" cx="50%" cy="42%" r="70%">
          <stop offset="0%" stopColor="#8c9f96" />
          <stop offset="70%" stopColor="#55655e" />
          <stop offset="100%" stopColor="#35423c" />
        </radialGradient>
        <radialGradient id="cyc-pole" cx="50%" cy="40%" r="75%">
          <stop offset="0%" stopColor="#42504a" />
          <stop offset="100%" stopColor="#101f18" />
        </radialGradient>
        <linearGradient id="cyc-yoke" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#5e6d66" />
          <stop offset="100%" stopColor="#1c3027" />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={820} height={470} fill="var(--board)" />
      {/* Electromagnet: a round iron yoke, its pole face just beyond the dees. */}
      <ellipse cx={CYC.cx + 6} cy={CYC.cy + R + 22} rx={R + 40} ry={16} fill="#000" opacity={0.5} filter="url(#lab-soft)" />
      <circle cx={CYC.cx} cy={CYC.cy} r={R + 34} fill="url(#cyc-yoke)" stroke="#070d0a" strokeWidth={1.5} />
      <circle cx={CYC.cx} cy={CYC.cy} r={R + 34} fill="none" stroke="#c3d6ca" strokeOpacity={0.35} />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        return (
          <g key={i}>
            <circle cx={CYC.cx + Math.cos(a) * (R + 22)} cy={CYC.cy + Math.sin(a) * (R + 22)} r={4} fill="url(#lab-metal-h)" stroke="#070d0a" />
          </g>
        );
      })}
      <circle cx={CYC.cx} cy={CYC.cy} r={R + 12} fill="url(#cyc-pole)" stroke="#768a81" strokeWidth={1.2} />
      {/* The two dees: hollow aluminium D-shaped boxes with a bright rim. */}
      <path d={left} fill="url(#cyc-dee)" stroke="#d0ded8" strokeOpacity={0.7} strokeWidth={1.4} />
      <path d={right} fill="url(#cyc-dee)" stroke="#d0ded8" strokeOpacity={0.7} strokeWidth={1.4} />
      <rect ref={gapRef} x={CYC.cx - CYC.gap / 2} y={CYC.cy - R} width={CYC.gap} height={2 * R} fill="#ffd257" opacity={0.08} />
      <text x={CYC.cx - R * 0.55} y={CYC.cy - R * 0.62} style={{ fontSize: 15 }} fontWeight={700} fill="#e7eefb" textAnchor="middle">D₁</text>
      <text x={CYC.cx + R * 0.55} y={CYC.cy - R * 0.62} style={{ fontSize: 15 }} fontWeight={700} fill="#e7eefb" textAnchor="middle">D₂</text>
      <text ref={(el) => { polRef.current[0] = el; }} x={CYC.cx - R * 0.55} y={CYC.cy + R * 0.7} fontSize={22} fontWeight={800} fill="#ffe08a" textAnchor="middle">−</text>
      <text ref={(el) => { polRef.current[1] = el; }} x={CYC.cx + R * 0.55} y={CYC.cy + R * 0.7} fontSize={22} fontWeight={800} fill="#ffe08a" textAnchor="middle">+</text>
      <circle cx={CYC.cx} cy={orbit[0]?.y ?? CYC.cy} r={4} fill="#7af0dc" opacity={0.8}>
        <title>Ion source</title>
      </circle>

      {/* B out of the page, beside the machine rather than on top of it. */}
      {field.map((pt, i) => (
        <g key={i}>
          <circle cx={pt.x} cy={pt.y} r={6} fill="none" stroke="#7dd3fc" strokeWidth={1.1} />
          <circle cx={pt.x} cy={pt.y} r={1.6} fill="#7dd3fc" />
        </g>
      ))}
      <text x={640} y={88} style={{ fontSize: 12 }} fill="#7dd3fc">B out of the page</text>

      <path
        ref={pathRef}
        d={d}
        fill="none"
        stroke="#ffd257"
        strokeWidth={1.6}
        strokeLinejoin="round"
        opacity={trail ? (resonant ? 0.85 : 0.35) : 0}
        strokeDasharray={`${total.toFixed(1)} ${total.toFixed(1)}`}
        strokeDashoffset={reduced || !resonant ? 0 : total}
      />
      <circle ref={dotRef} cx={exit.x} cy={exit.y} r={6} fill="#ffd257" style={{ filter: 'drop-shadow(0 0 8px #ffd25799)' }} />
      {resonant && (
        <text x={exit.x} y={exit.y + (exit.y < CYC.cy ? -10 : 18)} style={{ fontSize: 12.5 }} textAnchor="middle" className="label-mono">to target</text>
      )}
      {!resonant && (
        <text x={CYC.cx} y={CYC.cy + R * 0.34} style={{ fontSize: 12.5 }} textAnchor="middle" className="label-mono" fill="#ffb454">
          no net energy gain
        </text>
      )}

      {/* The RF oscillator drives the two dees. */}
      <path d={`M${CYC.cx - CYC.gap / 2 - 6} ${CYC.cy + R - 4} V${CYC.cy + R + 30} M${CYC.cx + CYC.gap / 2 + 6} ${CYC.cy + R - 4} V${CYC.cy + R + 30}`} className="lead" stroke="#bcd0c3" />
      <text x={CYC.cx} y={CYC.cy + R + 44} textAnchor="middle" style={{ fontSize: 12.5 }} className="label-mono" fill={resonant ? '#7dffb8' : '#ffd391'}>
        RF {coarseMHz.toFixed(0)} + {fineMHz.toFixed(2)} = {fRFMHz.toFixed(2)} MHz · f_c {(f / 1e6).toFixed(2)} MHz
      </text>

      <text x={410} y={30} textAnchor="middle" style={{ fontSize: 13 }} fill="#eef4f1" fontWeight={600}>
        {p.label} · cyclotron frequency {(f / 1e6).toFixed(3)} MHz · applied RF {(fRF / 1e6).toFixed(2)} MHz
      </text>
      <text x={410} y={48} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#dcebe0" fontFamily="ui-monospace, monospace">
        B = {b.toFixed(2)} T · R = {rDeeCm.toFixed(0)} cm · K max = {(jToEv(eMax) / 1e6).toFixed(2)} MeV
      </text>
      <text x={612} y={196} style={{ fontSize: 12 }} fill="#dcebe0">
        <tspan x={612}>{realCrossings} gap crossings to reach R</tspan>
        <tspan x={612} dy={14}>{realCrossings > MAX_HALVES ? `drawn as ${MAX_HALVES}, radii ∝ √crossings` : 'every crossing drawn'}</tspan>
        <tspan x={612} dy={14}>{resonant ? `each half-turn takes T/2 = ${formatQuantity(0.5 / f, 's', 3)}` : 'no net energy gain off resonance'}</tspan>
      </text>

      <Knob spec={control('b', 'slider')} params={params} onChange={(key, value) => set(key, value)} x={80} y={150} radius={19} label="Magnetic field B — turn the magnet supply" />
      <Knob spec={control('vGap', 'slider')} params={params} onChange={(key, value) => set(key, value)} x={80} y={270} radius={19} label="Gap voltage V — turn the oscillator" />
      <Knob spec={control('rDee', 'slider')} params={params} onChange={(key, value) => set(key, value)} x={80} y={390} radius={19} label="Dee radius R" />

      {/* The oscillator the student has to tune: whole megahertz, then the decimal part. */}
      <Knob
        spec={control('fRF', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={636}
        y={272}
        radius={16}
        label="RF coarse tuning — whole megahertz"
      />
      <Knob
        spec={control('fFine', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={764}
        y={272}
        radius={16}
        label="RF fine tuning — the decimal part"
      />
      <g transform="translate(700 354)">
        <rect x={-80} y={-11} width={160} height={22} rx={11} fill={resonant ? '#0b2a1d' : '#2a1c0b'} stroke={resonant ? '#45d68b' : '#ffb454'} strokeOpacity={0.8} />
        <circle cx={-66} cy={0} r={4} fill={resonant ? '#45d68b' : '#ffb454'} />
        <text x={4} y={4} textAnchor="middle" style={{ fontSize: 11 }} fontWeight={700} fill={resonant ? '#7dffb8' : '#ffd391'}>
          {resonant ? 'RESONANT' : 'OUT OF RESONANCE'}
        </text>
      </g>
      <StageSwitch
        spec={control('trail', 'toggle')} states={{ on: 'ON', off: 'OFF' }}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={700}
        y={428}
        label="Show the spiral trajectory"
      />
    </svg>
  );
}

export default function CyclotronExperiment() {
  return (
    <PhysicsExperiment
      definition={definition} education={education} compute={compute}
      renderStage={(api) => <Stage {...api} />}
      notebook={({ params: p }) => {
        const b = num(p, 'b', 1);
        const rDee = num(p, 'rDee', 40) / 100;
        const fRF = rfMHz(p);
        const pt = particleOf(String(p.particle ?? 'proton'));
        const f = cyclotronFrequency(pt.q, b, pt.m) / 1e6;
        return {
          title: 'Observation table — cyclotron parameters',
          columns: [
            col('b', 'B', 'T', 2),
            col('f', 'f', 'MHz', 4),
            col('frf', 'RF applied', 'MHz', 2),
            col('det', 'detuning', '%', 1),
            col('r', 'R', 'cm', 0),
            col('k', 'K max', 'MeV', 4),
            col('v', 'v max', '×10⁶ m/s', 3)
          ],
          capture: () => ({
            b,
            f,
            frf: fRF,
            det: ((fRF - f) / f) * 100,
            r: rDee * 100,
            k: jToEv(cyclotronMaxEnergy(pt.q, b, rDee, pt.m)) / 1e6,
            v: ((pt.q * b * rDee) / pt.m) / 1e6
          }),
          captureHint: 'Tune the applied RF to f before recording; a detuned row shows how far off it was.'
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
