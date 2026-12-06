import type { EducationPack, ExperimentDefinition, ParamValues } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs } from '@/components/shell/Viewport';
import { ChargeGlyph } from '@/components/instruments/Instruments';
import { potentialPointCharge, electricFieldPointCharge, potentialEnergyPair } from '@/physics-engine/electrostatics';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { num, ro } from './_shared';
import { DragX, Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './potential-difference.meta';

export { meta };

const definition: ExperimentDefinition = {
  id: meta.id, slug: meta.slug, title: meta.title, shortTitle: meta.shortTitle, aim: meta.aim,
  unit: meta.unit, chapter: meta.chapter, kind: meta.kind, difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle, accent: '#9d8cff',
  controls: [
    { kind: 'slider', key: 'charge', label: 'Source charge', symbol: 'Q', unit: '\u00b5C', min: -20, max: 20, step: 0.5, initial: 2, precision: 1 },
    { kind: 'slider', key: 'rA', label: 'Distance of point A', symbol: 'r_A', unit: 'cm', min: 1, max: 40, step: 0.5, initial: 10, precision: 1 },
    { kind: 'slider', key: 'rB', label: 'Distance of point B', symbol: 'r_B', unit: 'cm', min: 1, max: 40, step: 0.5, initial: 30, precision: 1 },
    { kind: 'slider', key: 'test', label: 'Test charge', symbol: 'q', unit: 'nC', min: -100, max: 100, step: 1, initial: 5 },
    { kind: 'toggle', key: 'surfaces', label: 'Show equipotential surfaces', initial: true }
  ],
  defaults: { charge: 2, rA: 10, rB: 30, test: 5, surfaces: true }
};

const education: EducationPack = {
  theory: [
    'The electric potential at a point is the work done per unit positive charge in bringing a test charge from infinity to that point. It is a scalar, so potentials from several charges simply add.',
    'The potential difference between two points is the work done per unit charge in moving between them. It does not depend on the path taken, because the electrostatic field is conservative.',
    'Points at the same potential form an equipotential surface. For a point charge these are concentric spheres, and the field lines always cut them at right angles. No work is done in moving a charge along an equipotential surface.'
  ],
  formulas: [
    { tex: 'V = \\frac{1}{4\\pi\\varepsilon_0}\\frac{Q}{r}', caption: 'Potential of a point charge.' },
    { tex: 'V_A - V_B = \\frac{W_{A \\to B}}{q}', caption: 'Potential difference as work per unit charge.' },
    { tex: 'W = q(V_A - V_B)', caption: 'Work done on the test charge.' },
    { tex: '\\vec{E} = -\\frac{dV}{dr}\\hat{r}', caption: 'Field is the negative gradient of potential.' }
  ],
  variables: [
    { symbol: 'V', name: 'Electric potential', unit: 'V' },
    { symbol: 'Q', name: 'Source charge', unit: 'C' },
    { symbol: 'q', name: 'Test charge', unit: 'C' },
    { symbol: 'r', name: 'Distance from the charge', unit: 'm' },
    { symbol: 'W', name: 'Work done', unit: 'J' }
  ],
  procedure: [
    'Set the source charge and choose the distances of points A and B from it.',
    'Read the potentials at A and B and compute the potential difference.',
    'Move a test charge from A to B and note the work done on it.',
    'Display the equipotential surfaces and confirm that the field lines cut them at right angles.'
  ],
  precautions: ['The formula assumes a point charge in free space; a real conductor distorts the field.', 'Potential is defined relative to infinity, so only differences are physically measurable.', 'The test charge must be small enough not to disturb the source charge distribution.'],
  tips: ['Doubling the distance halves the potential but reduces the field to a quarter.'],
  viva: [
    { q: 'Is electric potential a vector or a scalar?', a: 'A scalar — potentials from several charges add algebraically.' },
    { q: 'What is the work done in moving a charge along an equipotential surface?', a: 'Zero, because there is no potential difference along it.' },
    { q: 'Why are field lines perpendicular to equipotential surfaces?', a: 'Because any component of the field along the surface would do work and so would create a potential difference.' },
    { q: 'How does the potential fall off with distance?', a: 'As 1/r, while the field falls off as 1/r².' },
    { q: 'Can the potential be zero where the field is not zero?', a: 'Yes — for example midway between two equal and opposite charges.' }
  ],
  resultTemplate: 'The potential difference between A and B is V_A − V_B = … volt and the work done in moving the test charge is … joule.'
};

function compute(params: ParamValues): ModelOutput {
  const q = num(params, 'charge', 8) * 1e-6;
  const rA = num(params, 'rA', 6) / 100;
  const rB = num(params, 'rB', 18) / 100;
  const test = num(params, 'test', 5) * 1e-9;

  const vA = potentialPointCharge(q, rA);
  const vB = potentialPointCharge(q, rB);
  const dv = vA - vB;
  const work = test * dv;
  const eA = electricFieldPointCharge(q, rA);
  const eB = electricFieldPointCharge(q, rB);
  const pe = potentialEnergyPair(q, test, rA);

  const points: { x: number; y: number }[] = [];
  for (let r = 1; r <= 40; r += 0.5) points.push({ x: r, y: potentialPointCharge(q, r / 100) });

  return {
    readouts: [
      ro('va', 'Potential at A', vA, 'V', 1),
      ro('vb', 'Potential at B', vB, 'V', 1),
      ro('dv', 'Potential difference A − B', dv, 'V', 1, { tone: dv < 0 ? 'neg' : 'normal' }),
      ro('w', 'Work on the test charge', work, 'J', 4, { tone: work < 0 ? 'neg' : 'normal' }),
      ro('ea', 'Field at A', eA, 'N/C', 1),
      ro('eb', 'Field at B', eB, 'N/C', 1),
      ro('pe', 'Potential energy at A', pe, 'J', 4)
    ],
    graph: {
      title: 'Potential against distance from the charge',
      xLabel: 'r (cm)', yLabel: 'V (V)',
      series: [{ key: 'v', label: 'V', color: '#9d8cff', points }]
    },
    live: { x: rA * 100, y: vA },
    description: `A source charge of ${(q * 1e6).toFixed(1)} microcoulomb gives a potential of ${spokenQuantity(vA, 'volt', 3)} at ${(rA * 100).toFixed(1)} cm and ${spokenQuantity(vB, 'volt', 3)} at ${(rB * 100).toFixed(1)} cm, so the potential difference is ${spokenQuantity(dv, 'volt', 3)}.`,
    result: `V_A \u2212 V_B = ${formatQuantity(vA, 'V', 4)} \u2212 ${formatQuantity(vB, 'V', 4)} = ${formatQuantity(dv, 'V', 4)}. Moving q = ${formatQuantity(test, 'C', 3)} from A to B does W = q(V_A \u2212 V_B) = ${formatQuantity(work, 'J', 4)} of work.`
  };
}

function Stage({ params, set, control }: StageApi) {
  const q = num(params, 'charge', 8) * 1e-6;
  const rA = num(params, 'rA', 6) / 100;
  const rB = num(params, 'rB', 18) / 100;
  const test = num(params, 'test', 5) * 1e-9;
  const showSurfaces = Boolean(params.surfaces ?? true);
  const cx = 400;
  const cy = 210;
  const px = (m: number) => m * 900;

  const kQ = potentialPointCharge(q, 1); // V·m, signed: V(r) = kQ / r
  const warm = q >= 0;
  const tone = warm ? '#ff6b7d' : '#5aa9ff';
  const ax = cx + px(rA);
  const bx = cx - px(rB);
  const vA = potentialPointCharge(q, rA);
  const vB = potentialPointCharge(q, rB);
  // Equipotentials at equal steps of ΔV, so the rings crowd together near the charge
  // exactly as in the textbook figure: r_n = kQ / (n ΔV).
  const rOuter = 0.36;
  const rings = q === 0 ? [] : Array.from({ length: 8 }, (_, i) => ({ n: i + 1, r: rOuter / (i + 1) }));
  const dV = kQ / rOuter;
  const maxR = 400;
  const shade = Array.from({ length: 9 }, (_, i) => {
    const rPx = (i / 8) * maxR;
    const mag = Math.min(1, px(0.05) / Math.max(rPx, px(0.05)));
    return { off: i / 8, op: 0.55 * mag };
  });

  return (
    <svg viewBox="0 0 800 430" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <defs>
        <clipPath id="pd-clip"><rect x={30} y={44} width={740} height={332} rx={10} /></clipPath>
        <radialGradient id="pd-shade" cx={cx} cy={cy} r={maxR} gradientUnits="userSpaceOnUse">
          {shade.map((st) => (
            <stop key={st.off} offset={st.off} stopColor={tone} stopOpacity={st.op} />
          ))}
        </radialGradient>
      </defs>
      <rect x={30} y={44} width={740} height={332} rx={10} fill="#0b121c" stroke="#1c2a3a" />
      <g clipPath="url(#pd-clip)">
        {/* Potential map: brighter where |V| is larger. */}
        {q !== 0 ? <circle cx={cx} cy={cy} r={maxR} fill="url(#pd-shade)" /> : null}
        {/* Radial field lines. */}
        {Array.from({ length: 16 }, (_, i) => {
          const rad = (i / 16) * Math.PI * 2;
          const r0 = 18;
          const r1 = 420;
          const mid = 190;
          const outward = q >= 0;
          return (
            <g key={i} stroke="#7dd3fc" strokeWidth={1.1} opacity={0.55}>
              <line x1={cx + r0 * Math.cos(rad)} y1={cy + r0 * Math.sin(rad)} x2={cx + r1 * Math.cos(rad)} y2={cy + r1 * Math.sin(rad)} />
              <path
                d={outward
                  ? `M${cx + (mid - 7) * Math.cos(rad - 0.03)} ${cy + (mid - 7) * Math.sin(rad - 0.03)} L${cx + (mid + 5) * Math.cos(rad)} ${cy + (mid + 5) * Math.sin(rad)} L${cx + (mid - 7) * Math.cos(rad + 0.03)} ${cy + (mid - 7) * Math.sin(rad + 0.03)}`
                  : `M${cx + (mid + 7) * Math.cos(rad - 0.03)} ${cy + (mid + 7) * Math.sin(rad - 0.03)} L${cx + (mid - 5) * Math.cos(rad)} ${cy + (mid - 5) * Math.sin(rad)} L${cx + (mid + 7) * Math.cos(rad + 0.03)} ${cy + (mid + 7) * Math.sin(rad + 0.03)}`}
                fill="none"
              />
            </g>
          );
        })}
        {/* Equipotential surfaces seen in section. */}
        {showSurfaces
          ? rings.map((ring) => (
              <g key={ring.n}>
                <circle cx={cx} cy={cy} r={px(ring.r)} fill="none" stroke={tone} strokeOpacity={0.5} strokeDasharray="5 5" />
                {ring.n <= 4 && cy + px(ring.r) * Math.sin(0.9) + 4 < 396 ? (
                  <text stroke="#0b121c" strokeWidth={3} paintOrder="stroke" x={cx + px(ring.r) * Math.cos(0.9)} y={cy + px(ring.r) * Math.sin(0.9) + 4} style={{ fontSize: 12.5 }} fill={tone} fontFamily="ui-monospace, monospace" textAnchor="middle">
                    {formatQuantity(ring.n * dV, 'V', 2)}
                  </text>
                ) : null}
              </g>
            ))
          : null}
        {/* The equipotentials through A and B themselves. */}
        <circle cx={cx} cy={cy} r={px(rA)} fill="none" stroke="#ffc65c" strokeWidth={1.4} />
        <circle cx={cx} cy={cy} r={px(rB)} fill="none" stroke="#25d0ee" strokeWidth={1.4} />
      </g>
      <g transform={`translate(${cx} ${cy})`}>
        <ChargeGlyph q={q * 1e6} radius={17} />
      </g>
      {/* A test charge carried from A to B: the work depends only on the end points. */}
      <path d={`M${ax} ${cy - 10} Q${cx} ${cy - 150} ${bx} ${cy - 10}`} fill="none" stroke="#eaf1f8" strokeWidth={1.4} strokeDasharray="6 5" markerEnd="url(#lab-arrow)" opacity={0.85} />
      <g transform={`translate(${cx} ${cy - 80})`}>
        <ChargeGlyph q={test * 1e9} radius={8} />
        <text stroke="#0b121c" strokeWidth={3} paintOrder="stroke" y={-16} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#cfdcea">test charge q: A → B</text>
      </g>
      <g transform={`translate(${ax} ${cy})`}>
        <circle r={7} fill="#ffc65c" stroke="#0b121c" strokeWidth={1.5} />
        <text stroke="#0b121c" strokeWidth={3} paintOrder="stroke" y={26} textAnchor="middle" style={{ fontSize: 12 }} fill="#ffc65c" fontWeight={600}>A</text>
        <text stroke="#0b121c" strokeWidth={3} paintOrder="stroke" y={40} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#ffd991" fontFamily="ui-monospace, monospace">{formatQuantity(vA, 'V', 3)}</text>
      </g>
      <g transform={`translate(${bx} ${cy})`}>
        <circle r={7} fill="#25d0ee" stroke="#0b121c" strokeWidth={1.5} />
        <text stroke="#0b121c" strokeWidth={3} paintOrder="stroke" y={26} textAnchor="middle" style={{ fontSize: 12 }} fill="#25d0ee" fontWeight={600}>B</text>
        <text stroke="#0b121c" strokeWidth={3} paintOrder="stroke" y={40} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#8fe6f6" fontFamily="ui-monospace, monospace">{formatQuantity(vB, 'V', 3)}</text>
      </g>
      <text stroke="#0b121c" strokeWidth={3} paintOrder="stroke" x={400} y={66} textAnchor="middle" style={{ fontSize: 13 }} fill="#eaf1f8" fontWeight={600}>
        Equipotential surfaces cut the field lines at right angles
      </text>
      <text stroke="#0b121c" strokeWidth={3} paintOrder="stroke" x={400} y={364} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#9fb3c8" fontFamily="ui-monospace, monospace">
        r_A = {(rA * 100).toFixed(1)} cm · r_B = {(rB * 100).toFixed(1)} cm · V_A − V_B = {formatQuantity(vA - vB, 'V', 3)} · W = {formatQuantity(test * (vA - vB), 'J', 3)}
      </text>
      {/* Points A and B are placed by dragging; the source charge has its own dial. */}
      <DragX
        spec={control('rA', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={400}
        y={392}
        length={340}
        label="Distance of point A — drag the marker"
      />
      <Knob
        spec={control('charge', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={70}
        y={392}
        radius={18}
        label="Source charge Q"
      />
        </svg>
  );
}

export default function PotentialDifferenceExperiment() {
  return (
    <PhysicsExperiment
      definition={definition} education={education} compute={compute}
      renderStage={(api) => <Stage {...api} />}
      notebook={({ params: p }) => {
        const q = num(p, 'charge', 8) * 1e-6;
        const rA = num(p, 'rA', 6) / 100;
        const rB = num(p, 'rB', 18) / 100;
        const test = num(p, 'test', 5) * 1e-9;
        return {
          title: 'Observation table — potential and work',
          columns: [
            { key: 'ra', label: 'r_A', unit: 'cm', precision: 1 },
            { key: 'rb', label: 'r_B', unit: 'cm', precision: 1 },
            { key: 'va', label: 'V_A', unit: 'V', precision: 1, derived: true },
            { key: 'vb', label: 'V_B', unit: 'V', precision: 1, derived: true },
            { key: 'w', label: 'W', unit: 'nJ', precision: 4, derived: true }
          ],
          capture: () => ({ ra: rA * 100, rb: rB * 100, va: 0, vb: 0, w: 0 }),
          derive: (row) => {
            const va = potentialPointCharge(q, Number(row.ra) / 100);
            const vb = potentialPointCharge(q, Number(row.rb) / 100);
            return { ...row, va, vb, w: test * (va - vb) * 1e9 };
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
