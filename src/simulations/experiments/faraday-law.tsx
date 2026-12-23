import type { EducationPack, ExperimentDefinition, ParamValues, ValidationIssue } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs, ViewPill } from '@/components/shell/Viewport';
import { MeterFace, SolenoidSvg } from '@/components/instruments/Instruments';
import { CONSTANTS } from '@/physics-engine/constants';
import { mergeIssues, validateRange } from '@/physics-engine/validation';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { col, num, ro } from './_shared';
import { DragX, Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './faraday-law.meta';

export { meta };

const MU0 = CONSTANTS.MU_0;
const A = 0.035; // coil radius, m
const FULL_SCALE = 0.1; // galvanometer full scale, V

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
  accent: '#ffc65c',
  controls: [
    {
      kind: 'slider',
      key: 'x',
      label: 'Magnet position',
      symbol: 'x',
      unit: 'cm',
      min: -30,
      max: 30,
      step: 0.5,
      initial: -8,
      precision: 1,
      hint: 'Distance of the magnet’s centre from the coil; the coil sits at 0',
      stage: { x: 214, y: 438, length: 372 }
    },
    {
      kind: 'slider',
      key: 'v',
      label: 'Speed v',
      symbol: 'v',
      unit: 'cm/s',
      min: -60,
      max: 60,
      step: 1,
      initial: 30,
      precision: 0,
      hint: 'Positive moves the magnet towards the right, through the coil',
      stage: { x: 90, y: 424, length: 0 }
    },
    {
      kind: 'slider',
      key: 'n',
      label: 'Turns N',
      symbol: 'N',
      unit: '',
      min: 50,
      max: 500,
      step: 25,
      initial: 200,
      precision: 0,
      stage: { x: 710, y: 424, length: 0 }
    },
    {
      kind: 'slider',
      key: 'm',
      label: 'Strength of the magnet',
      symbol: 'm',
      unit: 'A m²',
      min: 0.5,
      max: 3,
      step: 0.1,
      initial: 1.5,
      precision: 1,
      hint: 'Magnetic moment of the bar magnet'
    }
  ],
  defaults: { x: -8, v: 30, n: 200, m: 1.5 }
};

const education: EducationPack = {
  theory: [
    'Faraday’s law: whenever the magnetic flux Φ through a circuit changes, an emf is induced in it equal to the rate of change of flux, ε = −N dΦ/dt for a coil of N turns. The emf exists only while the flux is changing — a magnet at rest in or near the coil induces nothing, however strong it is.',
    'As a bar magnet is pushed towards a coil the flux through it grows, so the galvanometer kicks one way. When the magnet is half-way through the flux is at its maximum and the rate of change is momentarily zero. As it leaves, the flux falls and the kick reverses. A faster magnet changes the flux faster and gives a bigger emf, over a shorter time; the total flux change, and so the area under the pulse, does not change.',
    'The minus sign is Lenz’s law: the induced current flows in the direction that opposes the change in flux. Reversing the magnet, or its direction of motion, reverses the sign of the kick. More turns multiply the emf, because each turn contributes the same dΦ/dt in series.'
  ],
  formulas: [
    { tex: '\\Phi = \\int \\vec{B}\\cdot d\\vec{A}, \\qquad \\varepsilon = -N\\frac{d\\Phi}{dt}', caption: 'Faraday’s law of induction.' },
    { tex: '\\Phi(x) = \\frac{\\mu_0 m a^{2}}{2\\,(a^{2}+x^{2})^{3/2}}', caption: 'Flux of a short magnet of moment m, on the axis at distance x, through a coil of radius a.' },
    { tex: '\\varepsilon = -N\\frac{d\\Phi}{dx}\\,v', caption: 'Chain rule: the emf is proportional to the speed v.' }
  ],
  variables: [
    { symbol: '\\varepsilon', name: 'Induced emf', unit: 'V', note: 'Sign shows direction' },
    { symbol: '\\Phi', name: 'Magnetic flux through one turn', unit: 'Wb', note: '1 Wb = 1 T m²' },
    { symbol: 'N', name: 'Number of turns', unit: '—', note: 'Emf is proportional to N' },
    { symbol: 'v', name: 'Speed of the magnet', unit: 'm s⁻¹', note: 'Signed: right is positive' },
    { symbol: 'a', name: 'Radius of the coil', unit: 'm', note: '3.5 cm here' }
  ],
  procedure: [
    'Set v = 0 and move the magnet to several positions: the galvanometer stays at zero.',
    'Set v = +30 cm/s and slide the magnet from −30 cm through the coil to +30 cm, reading the emf at each position.',
    'Note that the emf is one way on approach, zero at the centre and the other way on departure.',
    'Double the speed and confirm that the emf at each position doubles.',
    'Change N from 200 to 400 and confirm that the emf doubles again.',
    'Reverse the speed and see the kick reverse.'
  ],
  precautions: [
    'Keep all other magnets and iron away from the coil.',
    'Move the magnet along the axis of the coil.',
    'Use a sensitive centre-zero galvanometer and avoid parallax when reading it.',
    'Keep the speed steady while reading — the emf depends on it.'
  ],
  sourcesOfError: [
    'Non-uniform speed of the hand-held magnet.',
    'The Earth’s field and stray fields from nearby wires.',
    'Resistance of the coil and the galvanometer, which reduce the current but not the emf.'
  ],
  tips: [
    'The area under the emf pulse is N times the total flux change and does not depend on speed.',
    'The emf is largest when the magnet is about one coil-radius away from the plane of the coil.'
  ],
  viva: [
    { q: 'State Faraday’s law of electromagnetic induction.', a: 'The emf induced in a circuit equals the negative of the rate of change of magnetic flux through it: ε = −N dΦ/dt.' },
    { q: 'Why does a magnet at rest inside the coil produce no current?', a: 'The flux is steady, so dΦ/dt = 0 and no emf is induced.' },
    { q: 'Why does the galvanometer deflect the opposite way when the magnet leaves?', a: 'The flux is now decreasing, so dΦ/dt changes sign and so does the emf.' },
    { q: 'What happens to the emf if the magnet moves twice as fast?', a: 'It doubles, but acts for half the time; the total charge passed is unchanged.' },
    { q: 'What does the minus sign express?', a: 'Lenz’s law: the induced current opposes the change in flux that causes it.' }
  ],
  resultTemplate:
    'The induced emf was zero when the magnet was at rest, reversed in sign on entering and leaving the coil, and was proportional to both the speed of the magnet and the number of turns.'
};

/* ------------------------------------------------------------------- model */

interface Induction {
  x: number;
  v: number;
  n: number;
  flux: number;
  dPhiDx: number;
  dPhiDt: number;
  emf: number;
}

const fluxAt = (xm: number, m: number) => (MU0 * m * A * A) / (2 * (A * A + xm * xm) ** 1.5);
const dFluxAt = (xm: number, m: number) => (-3 * MU0 * m * A * A * xm) / (2 * (A * A + xm * xm) ** 2.5);

function induction(params: ParamValues, xCm?: number, vCm?: number): Induction {
  const x = (xCm ?? num(params, 'x', -8)) / 100;
  const v = (vCm ?? num(params, 'v', 30)) / 100;
  const n = num(params, 'n', 200);
  const m = num(params, 'm', 1.5);
  const dPhiDx = dFluxAt(x, m);
  const dPhiDt = dPhiDx * v;
  return { x, v, n, flux: fluxAt(x, m), dPhiDx, dPhiDt, emf: -n * dPhiDt };
}

function compute(params: ParamValues): ModelOutput {
  const c = induction(params);
  const issues: ValidationIssue[] = mergeIssues(
    validateRange('x', 'Position', num(params, 'x', -8), -30, 30),
    validateRange('v', 'Speed', num(params, 'v', 30), -60, 60),
    validateRange('n', 'Turns', c.n, 50, 500),
    validateRange('m', 'Magnet strength', num(params, 'm', 1.5), 0.5, 3)
  );
  if (Math.abs(c.emf) > FULL_SCALE) {
    issues.push({ field: 'v', severity: 'warning', message: 'The emf is beyond the full scale of the galvanometer; reduce the speed or the turns.' });
  }

  const at = (v: number) => {
    const pts: { x: number; y: number }[] = [];
    for (let xc = -30; xc <= 30.0001; xc += 0.5) pts.push({ x: xc, y: induction(params, xc, v).emf * 1e3 });
    return pts;
  };
  const v0 = num(params, 'v', 30);

  return {
    issues,
    readouts: [
      ro('flux', 'Flux Φ through one turn', c.flux * 1e6, 'μWb', 3),
      ro('dphi', 'Rate dΦ/dt', c.dPhiDt * 1e3, 'mWb/s', 3),
      ro('emf', 'Induced emf', c.emf * 1e3, 'mV', 3, {
        tone: c.emf === 0 ? 'dim' : c.emf < 0 ? 'neg' : 'normal',
        sub: c.emf === 0 ? 'flux not changing' : c.emf > 0 ? 'deflects right' : 'deflects left'
      }),
      ro('n', 'Turns N', c.n, '', 0),
      ro('def', 'Galvanometer', (c.emf / FULL_SCALE) * 100, '% of scale', 3)
    ],
    graph: {
      title: 'Induced emf against position of the magnet',
      xLabel: 'x (cm)',
      yLabel: 'ε (mV)',
      series: [
        { key: 'now', label: `v = ${v0.toFixed(0)} cm/s`, color: '#ffc65c', points: at(v0) },
        { key: 'twice', label: `v = ${(2 * v0).toFixed(0)} cm/s`, color: '#bcd0c3', points: at(2 * v0), dashed: true }
      ],
      markers: [{ x: num(params, 'x', -8), y: c.emf * 1e3, label: `${(c.emf * 1e3).toFixed(1)} mV`, color: '#ff9ed6' }],
      live: { x: num(params, 'x', -8), y: c.emf * 1e3 }
    },
    description: `A bar magnet at ${num(params, 'x', -8).toFixed(1)} centimetres from a ${c.n.toFixed(0)}-turn coil, moving at ${num(params, 'v', 30).toFixed(0)} centimetres per second, links a flux of ${spokenQuantity(c.flux, 'weber', 3)} with each turn. The flux is changing at ${spokenQuantity(c.dPhiDt, 'weber per second', 3)}, so an emf of ${spokenQuantity(c.emf, 'volt', 3)} is induced.`,
    result: `At x = ${num(params, 'x', -8).toFixed(1)} cm with v = ${num(params, 'v', 30).toFixed(0)} cm/s and N = ${c.n.toFixed(0)}, dΦ/dt = ${formatQuantity(c.dPhiDt, 'Wb/s', 3)} and ε = −N dΦ/dt = ${formatQuantity(c.emf, 'V', 3)}.`
  };
}

/* -------------------------------------------------------------------- view */

const W = 800;
const H = 480;
const COIL_X = 400;
const AXIS_Y = 206;
const PX = 6.2;
const MAG_LEN = 10; // cm, drawn

function Stage({ params, set, control }: StageApi) {
  const c = induction(params);
  const xCm = num(params, 'x', -8);
  const vCm = num(params, 'v', 30);
  const mx = COIL_X + xCm * PX;
  const half = (MAG_LEN * PX) / 2;
  const turnsShown = Math.round(c.n / 25);
  const deflection = Math.max(-1, Math.min(1, c.emf / FULL_SCALE));
  const arrowLen = Math.min(70, Math.abs(vCm) * 1.1);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <rect x={0} y={0} width={W} height={H} fill="var(--board)" />
      <rect x={0} y={246} width={W} height={H - 246} fill="url(#lab-bench)" />
      <rect x={0} y={246} width={W} height={3} fill="#889f94" opacity={0.6} />

      {/* wooden track with a centimetre rule; the coil stands in its middle */}
      <rect x={160} y={256} width={480} height={28} rx={4} fill="url(#lab-wood)" stroke="#2b1a0c" />
      <rect x={166} y={262} width={468} height={12} fill="#efe2bb" stroke="#8a7a4e" strokeWidth={0.6} />
      {Array.from({ length: 61 }, (_, i) => {
        const cm = i - 30;
        const px = COIL_X + cm * PX;
        if (px < 168 || px > 632) return null;
        const major = cm % 10 === 0;
        return (
          <g key={cm}>
            <line x1={px} y1={274} x2={px} y2={274 - (major ? 10 : cm % 5 === 0 ? 7 : 4)} stroke="#3b3320" strokeWidth={major ? 1.2 : 0.7} />
            {major ? (
              <text x={px} y={297} textAnchor="middle" style={{ fontSize: 11.5 }} fill="#d9c9a0" fontFamily="ui-monospace, monospace">{cm}</text>
            ) : null}
          </g>
        );
      })}
      <ellipse cx={COIL_X} cy={290} rx={60} ry={5} fill="#000" opacity={0.4} filter="url(#lab-soft)" />
      <rect x={COIL_X - 8} y={AXIS_Y + 38} width={16} height={218 - AXIS_Y - 20} fill="url(#lab-metal-h)" stroke="#414f48" />

      {/* the coil: turns shown in proportion to N */}
      <g transform={`translate(${COIL_X - 36} ${AXIS_Y})`}>
        <SolenoidSvg x={0} y={0} length={72} radius={38} turns={turnsShown} live={Math.abs(c.emf) > 1e-6} />
      </g>
      <text x={COIL_X} y={AXIS_Y - 64} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={650} fill="#ffd991">N = {c.n.toFixed(0)} turns</text>

      {/* the bar magnet on its trolley */}
      <g>
        <ellipse cx={mx} cy={AXIS_Y + 26} rx={half} ry={5} fill="#000" opacity={0.4} filter="url(#lab-soft)" />
        <rect x={mx - half} y={AXIS_Y - 14} width={half} height={28} rx={4} fill="url(#lab-south)" stroke="#0e2a5c" />
        <rect x={mx} y={AXIS_Y - 14} width={half} height={28} rx={4} fill="url(#lab-north)" stroke="#5a0e1a" />
        <rect x={mx - half + 3} y={AXIS_Y - 12} width={2 * half - 6} height={6} rx={3} fill="#fff" opacity={0.3} />
        <text x={mx - half / 2} y={AXIS_Y + 6} textAnchor="middle" style={{ fontSize: 15 }} fontWeight={800} fill="#fff">S</text>
        <text x={mx + half / 2} y={AXIS_Y + 6} textAnchor="middle" style={{ fontSize: 15 }} fontWeight={800} fill="#fff">N</text>
        <rect x={mx - half + 4} y={AXIS_Y + 14} width={2 * half - 8} height={6} rx={2} fill="url(#lab-ebonite)" stroke="#070d0a" />
        {Math.abs(vCm) > 0 ? (
          <g>
            <line
              x1={mx - Math.sign(vCm) * 0}
              y1={AXIS_Y - 28}
              x2={mx + Math.sign(vCm) * arrowLen}
              y2={AXIS_Y - 28}
              stroke="#ffd257"
              strokeWidth={3.4}
              markerEnd="url(#ray-head-warm)"
            />
            <text x={mx + Math.sign(vCm) * arrowLen / 2} y={AXIS_Y - 42} textAnchor="middle" style={{ fontSize: 12.5 }} fontWeight={700} fill="#ffe9c4">v = {Math.abs(vCm).toFixed(0)} cm/s</text>
          </g>
        ) : null}
      </g>

      {/* leads from the coil down to the galvanometer */}
      <path d={`M ${COIL_X - 36} ${AXIS_Y + 38} Q ${COIL_X - 60} 330 ${COIL_X - 56} 346`} fill="none" stroke="#d9a96f" strokeWidth={2.6} />
      <path d={`M ${COIL_X + 36} ${AXIS_Y + 38} Q ${COIL_X + 60} 330 ${COIL_X + 56} 346`} fill="none" stroke="#d9a96f" strokeWidth={2.6} />
      <MeterFace x={COIL_X} y={372} deflection={deflection} symbol="G" scale={0.78} zeroCentre value={`${(c.emf * 1e3).toFixed(1)} mV`} />

      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 17 }} fontWeight={650} fill="#eef4f1">
        ε = −N dΦ/dt = {formatQuantity(c.emf, 'V', 3)}
      </text>
      <text x={400} y={58} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#c3d6ca" fontFamily="ui-monospace, monospace">
        Φ = {(c.flux * 1e6).toFixed(1)} μWb · dΦ/dt = {(c.dPhiDt * 1e3).toFixed(2)} mWb/s
      </text>

      <DragX
        spec={control('x', 'slider')}
        params={params}
        onChange={(k, v) => set(k, v)}
        x={214}
        y={438}
        length={372}
        mapping={{ toValue: (dx) => dx / PX, invert: (xc) => COIL_X + xc * PX }}
        label="Position x of the magnet"
      />
      <Knob spec={control('v', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={90} y={424} radius={18} label="Speed of the magnet" />
      <Knob spec={control('n', 'slider')} params={params} onChange={(k, v) => set(k, v)} x={710} y={424} radius={18} label="Number of turns of the coil" />
    </svg>
  );
}

export default function FaradayLawExperiment() {
  return (
    <PhysicsExperiment
      definition={definition}
      education={education}
      compute={compute}
      renderStage={(api) => <Stage {...api} />}
      viewportOverlay={(params) => {
        const c = induction(params);
        return (
          <>
            <ViewPill label="ε" value={(c.emf * 1e3).toFixed(1)} unit="mV" />
            <ViewPill label="Φ" value={(c.flux * 1e6).toFixed(1)} unit="μWb" />
          </>
        );
      }}
      notebook={({ params: p }) => {
        const c = induction(p);
        return {
          title: 'Observation table — induced emf in a coil',
          graph: { x: 'x', y: 'emf', fit: false },
          columns: [
            col('x', 'x', 'cm', 1),
            col('v', 'v', 'cm s⁻¹', 0),
            col('n', 'N', '', 0),
            col('emf', 'ε', 'mV', 3),
            col('k', 'ε / (N v)', 'µV per turn per cm s⁻¹', 3, true)
          ],
          capture: () => ({ x: c.x * 100, v: c.v * 100, n: c.n, emf: c.emf * 1e3, k: 0 }),
          derive: (row) => {
            const d = Number(row.n) * Number(row.v);
            return { ...row, k: Math.abs(d) < 1e-9 ? Number.NaN : (Number(row.emf) * 1e3) / d };
          },
          extraFoot: [{ label: 'Proportionality', value: 'At one position ε / (N v) is the same for every speed and every number of turns.' }],
          captureHint: 'Keep x fixed and change v or N between readings.'
        };
      }}
    />
  );
}

export { definition, education };
