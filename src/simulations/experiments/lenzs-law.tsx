import { useEffect, useRef } from 'react';
import type { EducationPack, ExperimentDefinition, ParamValues } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs } from '@/components/shell/Viewport';
import { MeterFace } from '@/components/instruments/Instruments';
import { useReducedMotion } from '@/hooks/useAnimation';
import { magneticFlux, inducedEmf } from '@/physics-engine/magnetism';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { num, ro } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './lenzs-law.meta';

export { meta };

const definition: ExperimentDefinition = {
  id: meta.id, slug: meta.slug, title: meta.title, shortTitle: meta.shortTitle, aim: meta.aim,
  unit: meta.unit, chapter: meta.chapter, kind: meta.kind, difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle, accent: '#ffc65c',
  controls: [
    { kind: 'slider', key: 'speed', label: 'Speed of the magnet', symbol: 'v', unit: 'cm/s', min: 0, max: 100, step: 1, initial: 30 },
    { kind: 'slider', key: 'turns', label: 'Number of turns', symbol: 'N', unit: 'turns', min: 20, max: 500, step: 10, initial: 150 },
    { kind: 'slider', key: 'radius', label: 'Coil radius', symbol: 'R', unit: 'cm', min: 2, max: 12, step: 0.5, initial: 5, precision: 1 },
    { kind: 'segmented', key: 'pole', label: 'Pole approaching', initial: 'north', options: [{ value: 'north', label: 'North first' }, { value: 'south', label: 'South first' }] },
    { kind: 'segmented', key: 'motion', label: 'Motion', initial: 'in', options: [{ value: 'in', label: 'Moving in' }, { value: 'out', label: 'Moving out' }, { value: 'still', label: 'Held still' }] },
    { kind: 'slider', key: 'resistance', label: 'Circuit resistance', symbol: 'R_c', unit: '\u03a9', min: 1, max: 100, step: 1, initial: 10 },
    { kind: 'toggle', key: 'animate', label: 'Animate the magnet', initial: true }
  ],
  defaults: { speed: 30, turns: 150, radius: 5, pole: 'north', motion: 'in', resistance: 10, animate: true }
};

const education: EducationPack = {
  theory: [
    'Whenever the magnetic flux linking a coil changes, an emf is induced in it. The induced emf equals the negative rate of change of flux linkage, which is Faraday\u2019s law of electromagnetic induction.',
    'The negative sign is Lenz\u2019s law: the induced current always flows in such a direction that its own magnetic field opposes the change that produced it. This is a direct consequence of the conservation of energy.',
    'When the north pole of a magnet approaches a coil, the near face of the coil becomes a north pole and repels the magnet. When the magnet is withdrawn, the near face becomes a south pole and attracts it. In both cases work must be done against the induced effect, and that work appears as electrical energy in the circuit.'
  ],
  formulas: [
    { tex: '\\varepsilon = -N \\frac{d\\Phi}{dt}', caption: 'Faraday\u2019s law with Lenz\u2019s sign.' },
    { tex: '\\Phi = BA\\cos\\theta', caption: 'Magnetic flux.' },
    { tex: 'I = \\frac{\\varepsilon}{R}', caption: 'Induced current.' }
  ],
  variables: [
    { symbol: '\\varepsilon', name: 'Induced emf', unit: 'V' },
    { symbol: 'N', name: 'Number of turns', unit: '\u2014' },
    { symbol: '\\Phi', name: 'Magnetic flux', unit: 'Wb' },
    { symbol: 'I', name: 'Induced current', unit: 'A' },
    { symbol: 'v', name: 'Speed of the magnet', unit: 'm/s' }
  ],
  procedure: [
    'Connect the coil to a centre-zero galvanometer.',
    'Push the north pole of the magnet into the coil and note the direction of the deflection.',
    'Hold the magnet still inside the coil and note that the deflection falls to zero.',
    'Withdraw the magnet and note that the deflection reverses.',
    'Repeat with the south pole first and with different speeds and turn counts.'
  ],
  precautions: ['The galvanometer is delicate; keep the series resistance high enough to protect it.', 'Keep other magnets and iron objects away from the coil.', 'Move the magnet along the axis so that the flux change is uniform.'],
  tips: ['Doubling the speed doubles the induced emf; doubling the number of turns does the same.'],
  viva: [
    { q: 'State Lenz\u2019s law.', a: 'The direction of the induced current is such that it opposes the change in flux that produced it.' },
    { q: 'On what principle is Lenz\u2019s law based?', a: 'Conservation of energy — the induced current must require work to be done against it.' },
    { q: 'Why is there no deflection when the magnet is held still?', a: 'Because the flux through the coil is not changing, so no emf is induced.' },
    { q: 'What happens when the magnet is withdrawn?', a: 'The induced current reverses so that the coil attracts the magnet and opposes its withdrawal.' },
    { q: 'How can the induced emf be increased?', a: 'By using more turns, a stronger magnet, a larger coil area or by moving the magnet faster.' }
  ],
  resultTemplate: 'The direction of the induced current always opposes the change in flux, confirming Lenz\u2019s law, and the emf is proportional to N dΦ/dt.'
};

function compute(params: ParamValues): ModelOutput {
  const speed = num(params, 'speed', 30) / 100;
  const turns = num(params, 'turns', 150);
  const radius = num(params, 'radius', 5) / 100;
  const pole = String(params.pole ?? 'north') === 'north' ? 1 : -1;
  const motion = String(params.motion ?? 'in');
  const resistance = num(params, 'resistance', 10);

  const area = Math.PI * radius * radius;
  const bMagnet = 0.08;
  const dir = motion === 'still' ? 0 : motion === 'in' ? 1 : -1;
  const flux = magneticFlux(bMagnet, area, turns, 0);
  const fluxRate = dir * pole * bMagnet * area * speed / 0.05;
  const emf = inducedEmf(fluxRate, 1) * turns;
  const current = emf / resistance;

  const points: { x: number; y: number }[] = [];
  for (let v = 0; v <= 1; v += 0.01) {
    points.push({ x: v * 100, y: Math.abs(inducedEmf(dir * pole * bMagnet * area * v, 1) * turns) * 1000 });
  }

  return {
    readouts: [
      ro('emf', 'Induced emf', emf, 'V', 5, { tone: emf < 0 ? 'neg' : 'normal' }),
      ro('i', 'Induced current', current, 'A', 6, { sub: `${(current * 1000).toFixed(3)} mA`, tone: current < 0 ? 'neg' : 'normal' }),
      ro('flux', 'Flux linkage', flux, 'Wb', 6, { sub: `${(flux * 1000).toFixed(3)} mWb` }),
      ro('dflux', 'Rate of change of flux', fluxRate, 'Wb/s', 5),
      ro('dir', 'Direction of induced current', motion === 'still' ? 0 : emf > 0 ? 1 : -1, '\u2014', 0, { text: motion === 'still' ? 'none (no change of flux)' : emf > 0 ? 'anticlockwise seen from the magnet' : 'clockwise seen from the magnet' }),
      ro('n', 'Turns', turns, '\u2014', 0)
    ],
    graph: {
      title: 'Magnitude of the induced emf against the speed of the magnet',
      xLabel: 'v (cm/s)', yLabel: '|ε| (mV)',
      series: [{ key: 'e', label: '|ε|', color: '#ffc65c', points }]
    },
    live: { x: num(params, 'speed', 30), y: Math.abs(emf) * 1000 },
    description: motion === 'still'
      ? 'With the magnet held still the flux through the coil does not change, so the induced emf and the galvanometer deflection are both zero.'
      : `Moving the ${pole > 0 ? 'north' : 'south'} pole ${motion === 'in' ? 'into' : 'out of'} the coil at ${speed * 100} cm/s changes the flux at ${spokenQuantity(fluxRate, 'weber per second', 3)}, inducing ${spokenQuantity(emf, 'volt', 3)} and a current of ${spokenQuantity(current, 'ampere', 3)}.`,
    result: `\u03b5 = \u2212N d\u03a6/dt = ${formatQuantity(emf, 'V', 4)} for N = ${turns.toFixed(0)} turns at ${speed * 100} cm/s. The induced current of ${formatQuantity(current, 'A', 4)} flows so as to ${motion === 'in' ? 'repel the approaching magnet' : 'attract the receding magnet'}, in agreement with Lenz\u2019s law.`
  };
}

function Stage({ params, set, control }: StageApi) {
  const speed = num(params, 'speed', 30) / 100;
  const turns = num(params, 'turns', 150);
  const radius = num(params, 'radius', 5) / 100;
  const pole = String(params.pole ?? 'north') === 'north' ? 1 : -1;
  const motion = String(params.motion ?? 'in');
  const resistance = num(params, 'resistance', 10);
  const animate = Boolean(params.animate ?? true);
  const reduced = useReducedMotion();
  const magnetRef = useRef<SVGGElement | null>(null);

  const dir = motion === 'still' ? 0 : motion === 'in' ? 1 : -1;
  const emf = inducedEmf(dir * pole * 0.08 * Math.PI * radius * radius * speed / 0.05, 1) * turns;
  const current = emf / resistance;
  const deflection = Math.max(Math.min(current / 0.004, 1), -1);

  useEffect(() => {
    if (!animate || reduced || dir === 0) return;
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const t = ((now - start) / 2600) % 1;
      const x = 150 + Math.sin(t * Math.PI * 2) * 150 * dir;
      magnetRef.current?.setAttribute('transform', `translate(${x.toFixed(1)} 0)`);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [animate, reduced, dir]);

  // Geometry of the bench (stage px). The axis of coil and magnet is y = AX.
  const AX = 188;
  const COIL_X = 410; // left face of the coil
  const COIL_L = 150;
  const RY = 40; // coil half-height
  const windings = Math.min(Math.max(Math.round(turns / 8), 6), 24);
  const live = Math.abs(current) > 1e-9;
  const glow = live ? Math.min(0.35 + Math.abs(deflection) * 0.65, 1) : 0;
  // The face of the coil nearest the magnet turns into a pole that opposes the motion.
  const nearPole = dir * pole; // +1 north, -1 south, 0 none
  const anticlockwise = current > 0; // seen from the magnet's side
  const wind = Array.from({ length: windings }, (_, i) => COIL_X + 12 + (i * (COIL_L - 24)) / (windings - 1));
  const magnetBody = (
    <g>
      <ellipse cx={100} cy={AX + 46} rx={86} ry={7} fill="#000" opacity={0.35} filter="url(#lz-blur)" />
      <rect x={22} y={AX + 18} width={156} height={10} rx={3} fill="url(#lab-metal)" stroke="#4b5852" />
      <rect x={24} y={AX - 20} width={76} height={40} rx={8} fill={pole > 0 ? 'url(#lz-south)' : 'url(#lz-north)'} />
      <rect x={100} y={AX - 20} width={76} height={40} rx={8} fill={pole > 0 ? 'url(#lz-north)' : 'url(#lz-south)'} />
      <rect x={30} y={AX - 16} width={140} height={7} rx={3.5} fill="#fff" opacity={0.28} />
      <text x={62} y={AX + 9} textAnchor="middle" style={{ fontSize: 24 }} fontWeight={800} fill="#fff" opacity={0.95}>{pole > 0 ? 'S' : 'N'}</text>
      {dir !== 0 && speed > 0 ? (
        <g>
          <line x1={100} y1={AX - 34} x2={100 + dir * 70} y2={AX - 34} stroke="#ffc65c" strokeWidth={3} markerEnd="url(#lab-arrow)" />
          <text x={100 + dir * 35} y={AX - 42} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffc65c" fontFamily="ui-monospace, monospace">v = {(speed * 100).toFixed(0)} cm/s</text>
        </g>
      ) : null}
      <text x={138} y={AX + 9} textAnchor="middle" style={{ fontSize: 24 }} fontWeight={800} fill="#fff" opacity={0.95}>{pole > 0 ? 'N' : 'S'}</text>
    </g>
  );

  return (
    <svg viewBox="0 0 800 440" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <defs>
        <filter id="lz-blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="5" /></filter>
        <linearGradient id="lz-copper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffcf94" /><stop offset="0.45" stopColor="#d9843a" /><stop offset="1" stopColor="#8a4a1c" />
        </linearGradient>
        <linearGradient id="lz-north" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff9aa8" /><stop offset="0.5" stopColor="#e5384f" /><stop offset="1" stopColor="#8f1426" />
        </linearGradient>
        <linearGradient id="lz-south" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9fc9ff" /><stop offset="0.5" stopColor="#3b82e0" /><stop offset="1" stopColor="#173f85" />
        </linearGradient>
        <linearGradient id="lz-table" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#254033" /><stop offset="1" stopColor="#0f1e17" />
        </linearGradient>
        <linearGradient id="lz-former" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe6f7" stopOpacity="0.38" /><stop offset="0.5" stopColor="#bfe6f7" stopOpacity="0.07" /><stop offset="1" stopColor="#bfe6f7" stopOpacity="0.3" />
        </linearGradient>
        <radialGradient id="lz-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd257" stopOpacity="0.9" /><stop offset="1" stopColor="#ffd257" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Wall and bench top. */}
      <rect x={0} y={0} width={800} height={440} fill="var(--board)" />
      <rect x={0} y={282} width={800} height={158} fill="url(#lz-table)" />
      <rect x={0} y={282} width={800} height={3} fill="#667b71" opacity={0.7} />

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 15 }} fontWeight={650} fill="#eef4f1">
        {motion === 'still' ? 'Magnet at rest — no change of flux, no current' : `${pole > 0 ? 'North' : 'South'} pole ${motion === 'in' ? 'entering' : 'leaving'} the coil`}
      </text>
      <text x={400} y={56} textAnchor="middle" style={{ fontSize: 11.5 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
        N = {turns.toFixed(0)} turns · R = {(radius * 100).toFixed(1)} cm · circuit {resistance.toFixed(0)} Ω · ε = {formatQuantity(emf, 'V', 3)}
      </text>

      {/* Track the magnet slides on, with a centimetre scale. */}
      <rect x={40} y={AX + 30} width={COIL_X - 30} height={9} rx={2} fill="url(#lab-metal)" stroke="#4b5852" />
      {Array.from({ length: 24 }, (_, i) => (
        <line key={i} x1={48 + i * 15} y1={AX + 39} x2={48 + i * 15} y2={AX + (i % 5 === 0 ? 50 : 45)} stroke="#99aea4" strokeWidth={1} />
      ))}

      {/* Coil: shadow, former, then the rear half of every winding. */}
      <ellipse cx={COIL_X + COIL_L / 2} cy={AX + RY + 14} rx={COIL_L / 2 + 20} ry={9} fill="#000" opacity={0.4} filter="url(#lz-blur)" />
      <rect x={COIL_X - 8} y={AX + RY + 4} width={COIL_L + 16} height={10} rx={3} fill="url(#lab-metal)" stroke="#4b5852" />
      <rect x={COIL_X} y={AX - RY} width={COIL_L} height={RY * 2} fill="url(#lz-former)" stroke="#9fd8f2" strokeOpacity={0.5} />
      {wind.map((x) => (
        <ellipse key={`b${x}`} cx={x} cy={AX} rx={7} ry={RY} fill="none" stroke="#7a4219" strokeWidth={4} opacity={0.8} />
      ))}

      {/* The magnet, driven at the set speed. */}
      <g ref={magnetRef} transform="translate(150 0)">{magnetBody}</g>
      {/* Front half of every winding, with a highlight, over the magnet. */}
      {wind.map((x) => (
        <g key={`f${x}`}>
          <path d={`M${x} ${AX - RY} A7 ${RY} 0 0 1 ${x} ${AX + RY}`} fill="none" stroke="url(#lz-copper)" strokeWidth={4.5} />
          <path d={`M${x + 1} ${AX - RY + 4} A6 ${RY - 4} 0 0 1 ${x + 1} ${AX + RY - 4}`} fill="none" stroke="#ffe3bd" strokeWidth={1} opacity={0.55} />
        </g>
      ))}
      {/* Induced current in the top and bottom wire, and the pole it makes at the near face. */}
      {live ? (
        <g fontWeight={700} fontSize={12} fill="#ffd257">
          <g transform={`translate(${COIL_X + COIL_L / 2} ${AX - RY - 12})`}>
            <circle r={10} fill="var(--board)" stroke="#ffd257" strokeWidth={1.6} />
            {anticlockwise ? <path d="M-4 -4 L4 4 M4 -4 L-4 4" stroke="#ffd257" strokeWidth={1.8} /> : <circle r={2.6} fill="#ffd257" />}
          </g>
          <g transform={`translate(${COIL_X + COIL_L / 2} ${AX + RY + 36})`}>
            <circle r={10} fill="var(--board)" stroke="#ffd257" strokeWidth={1.6} />
            {anticlockwise ? <circle r={2.6} fill="#ffd257" /> : <path d="M-4 -4 L4 4 M4 -4 L-4 4" stroke="#ffd257" strokeWidth={1.8} />}
          </g>
          <text x={COIL_X + COIL_L / 2 + 22} y={AX - RY - 8} style={{ fontSize: 12.5 }} fontWeight={600}>induced current</text>
        </g>
      ) : null}
      {nearPole !== 0 ? (
        <g>
          <circle cx={COIL_X} cy={AX} r={30} fill="url(#lz-glow)" opacity={glow * 0.45} />
          <rect x={COIL_X - 95} y={AX - 112} width={190} height={24} rx={12} fill={nearPole > 0 ? '#e5384f' : '#3b82e0'} />
          <text x={COIL_X} y={AX - 95} textAnchor="middle" style={{ fontSize: 13 }} fontWeight={700} fill="#fff">
            near face: {nearPole > 0 ? 'N' : 'S'} · {dir > 0 ? 'repels' : 'attracts'}
          </text>
        </g>
      ) : null}

      {/* Leads to the galvanometer. */}
      <path d={`M${COIL_X + 4} ${AX + RY + 4} C ${COIL_X + 4} 292, 425 296, 425 318`} fill="none" stroke="#c44" strokeWidth={3.2} strokeLinecap="round" />
      <path d={`M${COIL_X + COIL_L - 4} ${AX + RY + 4} C ${COIL_X + COIL_L - 4} 292, 515 296, 515 318`} fill="none" stroke="#111" strokeWidth={3.2} strokeLinecap="round" />
      <g transform="translate(470 372)">
        <rect x={-92} y={-58} width={184} height={112} rx={12} fill="#1a3126" stroke="#42544c" strokeWidth={1.5} />
        <rect x={-86} y={-52} width={172} height={100} rx={9} fill="none" stroke="#ffffff" strokeOpacity={0.06} />
        <MeterFace scale={1.05} deflection={deflection} symbol="G" zeroCentre value={`${(current * 1000).toFixed(2)} mA`} />
        <circle cx={-45} cy={-58} r={6} fill="#c44" stroke="#222" /><circle cx={45} cy={-58} r={6} fill="#111" stroke="#555" />
      </g>
      <text x={470} y={434} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca">
        centre-zero galvanometer · {current === 0 ? 'no deflection' : current > 0 ? 'deflects one way' : 'deflection reversed'}
      </text>
      {/* The magnet is driven at a set speed through the coil. */}
      <Knob
        spec={control('speed', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={110}
        y={366}
        radius={18}
        label="Speed of the magnet — turn the drive"
      />
      <Knob
        spec={control('resistance', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={690}
        y={366}
        radius={18}
        label="Circuit resistance R"
      />
        </svg>
  );
}

export default function LenzsLawExperiment() {
  return (
    <PhysicsExperiment
      definition={definition} education={education} compute={compute}
      renderStage={(api) => <Stage {...api} />}
      notebook={({ params: p }) => {
        const speed = num(p, 'speed', 30) / 100;
        const turns = num(p, 'turns', 150);
        const radius = num(p, 'radius', 5) / 100;
        const resistance = num(p, 'resistance', 10);
        const pole = String(p.pole ?? 'north') === 'north' ? 1 : -1;
        const dir = String(p.motion ?? 'in') === 'in' ? 1 : -1;
        return {
          title: "Observation table — Lenz's law",
          columns: [
            { key: 'n', label: 'N', unit: '—', precision: 0 },
            { key: 'v', label: 'v', unit: 'cm/s', precision: 1 },
            { key: 'e', label: 'ε', unit: 'mV', precision: 3, derived: true },
            { key: 'i', label: 'I', unit: 'mA', precision: 4, derived: true }
          ],
          capture: () => ({ n: turns, v: speed * 100, e: 0, i: 0 }),
          derive: (row) => {
            const v = Number(row.v) / 100;
            const n = Number(row.n);
            const e = inducedEmf(dir * pole * 0.08 * Math.PI * radius * radius * v / 0.05, 1) * n;
            return { ...row, e: e * 1000, i: (e / resistance) * 1000 };
          }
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
