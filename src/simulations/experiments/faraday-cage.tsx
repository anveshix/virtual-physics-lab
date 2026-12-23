import type { EducationPack, ExperimentDefinition, ParamValues } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs } from '@/components/shell/Viewport';
import { CONSTANTS } from '@/physics-engine/constants';
import { cageShielding, skinDepth } from '@/physics-engine/electrostatics';
import { formatQuantity } from '@/utils/format';
import { num, ro, singleSeriesGraph } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';

import { meta } from './faraday-cage.meta';

export { meta };

/** Annealed copper at 20 °C. The shell material is fixed; thickness is the variable. */
const COPPER_CONDUCTIVITY = 5.8e7; // S/m
/** Attenuation is reported up to this ceiling so the display stays finite. */
const MAX_ATTENUATION_DB = 200;

const cageLeak = (params: ParamValues): number =>
  cageShielding(
    num(params, 'freq', 1e6),
    COPPER_CONDUCTIVITY,
    num(params, 'thickness', 0.5) / 1000,
    num(params, 'hole', 5) / 1000
  );

const definition: ExperimentDefinition = {
  id: meta.id, slug: meta.slug, title: meta.title, shortTitle: meta.shortTitle, aim: meta.aim,
  unit: meta.unit, chapter: meta.chapter, kind: meta.kind, difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle, accent: '#9d8cff',
  controls: [
    { kind: 'slider', key: 'eExt', label: 'External field', symbol: 'E_0', unit: 'kV/m', min: 0, max: 500, step: 5, initial: 100 },
    { kind: 'slider', key: 'freq', label: 'Field frequency', symbol: 'f', unit: 'Hz', min: 1, max: 1e9, step: 1, initial: 1e6, scale: 'log', hint: '0 Hz equivalent: set 1 Hz and read the static result' },
    { kind: 'slider', key: 'thickness', label: 'Shell thickness', symbol: 't', unit: 'mm', min: 0.01, max: 5, step: 0.01, initial: 0.5, precision: 2 },
    { kind: 'slider', key: 'hole', label: 'Mesh hole size', symbol: 'a', unit: 'mm', min: 0.5, max: 40, step: 0.5, initial: 5, precision: 1, hint: 'Apertures leak below their cut-off frequency c/2a' }
  ],
  defaults: { eExt: 100, freq: 1e6, thickness: 0.5, hole: 5 }
};

const education: EducationPack = {
  theory: [
    'When a conductor is placed in an external electric field, its free charges move until they reach equilibrium. In equilibrium the field inside the conducting material must be zero, otherwise the charges would still be moving.',
    'The charges therefore pile up on the outer surface in exactly the distribution needed to cancel the external field everywhere inside the cavity. This is electrostatic shielding, and a closed conducting shell is called a Faraday cage.',
    'The result follows from Gauss’s law: any Gaussian surface drawn entirely inside the conducting material encloses no net charge, so the flux through it is zero, and by symmetry of a cavity the field inside vanishes.',
    'A real cage is a mesh, and it is being used against a field that varies in time. Two things then decide how much gets through: how deep the field penetrates the metal itself (the skin depth δ, which shrinks as 1/√f), and how big the holes are compared with the wavelength (an aperture behaves like a waveguide that is cut off below c/2a).',
    'At DC the two mechanisms disappear in opposite directions: a closed shell shields perfectly whatever its thickness, while any hole at all leaks freely, because a static field has no wavelength to be cut off.'
  ],
  formulas: [
    { tex: '\\vec{E}_{inside} = 0', caption: 'Field inside a closed conducting shell in electrostatic equilibrium.' },
    { tex: '\\oint \\vec{E} \\cdot d\\vec{A} = \\frac{q_{enc}}{\\epsilon_0}', caption: 'Gauss’s law — the basis of the shielding result.' },
    { tex: '\\delta = \\sqrt{\\frac{2}{\\omega \\mu \\sigma}}', caption: 'Skin depth in the shell metal; copper at 1 MHz gives δ ≈ 66 µm.' },
    { tex: '\\frac{E_{in}}{E_0} = \\max\\left(e^{-t/\\delta},\\; e^{-\\pi t / a}\\right)', caption: 'Leakage through the metal and through the mesh apertures; the weaker of the two paths dominates.' },
    { tex: 'f_{cut} = \\frac{c}{2a}', caption: 'Cut-off frequency of a mesh aperture of width a — above it the mesh stops working.' }
  ],
  variables: [
    { symbol: 'E_0', name: 'External field', unit: 'V m⁻¹' },
    { symbol: 'f', name: 'Field frequency', unit: 'Hz' },
    { symbol: 't', name: 'Shell thickness', unit: 'm' },
    { symbol: 'a', name: 'Mesh hole size', unit: 'm' },
    { symbol: '\\delta', name: 'Skin depth', unit: 'm' },
    { symbol: '\\sigma', name: 'Conductivity of copper', unit: 'S m⁻¹', note: 'Fixed at 5.8 × 10⁷' }
  ],
  procedure: [
    'Set the frequency to 1 Hz and confirm that the interior field reads essentially zero.',
    'Raise the frequency to 1 GHz and read the new interior field and the shielding in dB.',
    'Reduce the mesh hole size to 1 mm and note how much the attenuation improves.',
    'Thin the shell to 0.05 mm at 1 GHz and observe the shielding fall as the thickness approaches the skin depth.',
    'Sweep the frequency across the whole range and record the shielding at each decade.'
  ],
  precautions: [
    'Shielding a static field needs a closed shell; thickness is irrelevant there, holes are fatal.',
    'A person inside a cage is protected from the field but not from current flowing through the shell if it is struck.',
    'The aperture model assumes square holes in a thin sheet and ignores resonance near the cut-off frequency.',
    'Attenuation beyond about 200 dB is a measurement limit in practice, not a physical one; the readout is capped there.'
  ],
  tips: [
    'A car body acts as a crude Faraday cage during a lightning strike — the current flows through the shell, not the interior.',
    'The mesh on a microwave oven door is cut off at 2.45 GHz, which is why you can see in but the radiation stays out.'
  ],
  viva: [
    { q: 'Why is the field inside a conductor zero in electrostatics?', a: 'Free charges move until the internal field is cancelled; any residual field would keep them moving.' },
    { q: 'Where does the charge on a conductor reside?', a: 'Entirely on its outer surface, with the density greatest where the curvature is greatest.' },
    { q: 'Does a Faraday cage work for a mobile phone signal?', a: 'Only if the mesh is much finer than the wavelength. At 1.8 GHz the wavelength is 17 cm, so a 5 mm mesh still gives tens of dB; a coarse mesh lets it through.' },
    { q: 'What happens to the skin depth as the frequency rises?', a: 'It falls as 1/√f, so high-frequency fields are confined to a thinner surface layer and are shielded more easily by the metal.' },
    { q: 'State Gauss’s law.', a: 'The total flux of the electric field through a closed surface equals the enclosed charge divided by ε₀.' }
  ],
  resultTemplate: 'A closed conducting shell reduces a static interior field to zero, confirming electrostatic shielding; for a meshed shell the shielding is limited by skin depth and aperture cut-off.'
};

function compute(params: ParamValues): ModelOutput {
  const eExt = num(params, 'eExt', 100) * 1000;
  const freq = num(params, 'freq', 1e6);
  const thickness = num(params, 'thickness', 0.5) / 1000;
  const hole = num(params, 'hole', 5) / 1000;

  const delta = skinDepth(freq, COPPER_CONDUCTIVITY);
  const leak = cageShielding(freq, COPPER_CONDUCTIVITY, thickness, hole);
  const eIn = eExt * leak;
  const cutOff = CONSTANTS.C_LIGHT / (2 * hole);
  const attenuation = leak > 0 ? Math.min(MAX_ATTENUATION_DB, 20 * Math.log10(1 / leak)) : MAX_ATTENUATION_DB;

  const points: { x: number; y: number }[] = [];
  for (let i = 0; i <= 100; i += 1) {
    const f = 1 + (i / 100) * (1e9 - 1);
    const l = cageShielding(f, COPPER_CONDUCTIVITY, thickness, hole);
    points.push({ x: f, y: l > 0 ? Math.min(MAX_ATTENUATION_DB, 20 * Math.log10(1 / l)) : MAX_ATTENUATION_DB });
  }

  const issues = [];
  if (freq > cutOff) {
    issues.push({
      field: 'hole',
      severity: 'warning' as const,
      message: `The field is above the mesh cut-off f_c = c/2a = ${formatQuantity(cutOff, 'Hz', 3)}, so the apertures radiate rather than evanesce. Fine the mesh to restore shielding.`
    });
  }
  if (Number.isFinite(delta) && thickness < delta) {
    issues.push({
      field: 'thickness',
      severity: 'warning' as const,
      message: `The shell is thinner than one skin depth (δ = ${formatQuantity(delta, 'm', 3)} at ${formatQuantity(freq, 'Hz', 3)}), so most of the field passes straight through the metal.`
    });
  }

  return {
    readouts: [
      ro('eIn', 'Field inside', eIn, 'V/m', 3, { tone: eIn < eExt * 1e-6 ? 'normal' : 'alert' }),
      ro('eOut', 'Field outside', eExt, 'V/m', 3),
      ro('atten', 'Shielding', attenuation, 'dB', 1, { tone: attenuation >= 60 ? 'normal' : 'alert', sub: `${(attenuation / 20).toFixed(1)} decades` }),
      ro('shield', 'Shielding', eExt > 0 ? (1 - eIn / eExt) * 100 : 0, '%', 3),
      ro('delta', 'Skin depth δ', Number.isFinite(delta) ? delta : 0, 'm', 3, { sub: Number.isFinite(delta) ? `t/δ = ${(thickness / delta).toFixed(2)}` : 'static field' }),
      ro('fcut', 'Mesh cut-off f_c', cutOff, 'Hz', 3, { tone: freq > cutOff ? 'alert' : 'normal', sub: freq > cutOff ? 'above cut-off' : 'below cut-off' })
    ],
    graph: singleSeriesGraph({
      title: 'Shielding against frequency', xLabel: 'frequency (Hz)', yLabel: 'shielding (dB)',
      seriesLabel: 'Shielding', color: '#9d8cff', points, live: { x: freq, y: attenuation }
    }),
    live: { x: freq, y: attenuation },
    description: `A copper mesh shell ${(thickness * 1000).toFixed(2)} mm thick with ${(hole * 1000).toFixed(1)} mm holes sits in a ${formatQuantity(eExt, 'V/m', 3)} field oscillating at ${formatQuantity(freq, 'Hz', 3)}. The skin depth is ${Number.isFinite(delta) ? formatQuantity(delta, 'm', 3) : 'undefined'} and the field inside is ${formatQuantity(eIn, 'V/m', 3)}.`,
    result: freq > cutOff
      ? `At ${formatQuantity(freq, 'Hz', 3)} the field is above the mesh cut-off of ${formatQuantity(cutOff, 'Hz', 3)}, so the apertures pass the field: ${formatQuantity(eIn, 'V/m', 3)} inside, only ${attenuation.toFixed(1)} dB of shielding.`
      : `The mesh is below cut-off and the shell is ${(thickness / (Number.isFinite(delta) ? delta : 1)).toFixed(1)} skin depths thick, so the interior field is ${formatQuantity(eIn, 'V/m', 3)} — ${attenuation.toFixed(1)} dB of shielding against the ${formatQuantity(eExt, 'V/m', 3)} applied.`,
    issues
  };
}

function Stage({ params, set, control }: StageApi) {
  const eExt = num(params, 'eExt', 100);
  const freq = num(params, 'freq', 1e6);
  const thickness = num(params, 'thickness', 0.5);
  const hole = num(params, 'hole', 5);
  const leak = cageLeak(params);
  const eIn = eExt * 1000 * leak;
  const r = 120;
  // Hole size sets the mesh pitch on the drawing, so the aperture term is visible.
  const pitch = 6 + hole * 1.4;
  const cells = Math.max(12, Math.round((2 * Math.PI * r) / pitch));
  return (
    <svg viewBox="0 0 800 480" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <rect x={0} y={0} width={800} height={480} fill="var(--board)" />
      {/* Two charged plates set up the external field, + above and − below, so E points down. */}
      <g>
        <rect x={150} y={418} width={500} height={7} rx={2} fill="#000" opacity={0.5} filter="url(#lab-soft)" />
        {[{ y: 50, c: '#ff6b7d', t: '+' }, { y: 420, c: '#5aa9ff', t: '−' }].map((pl) => (
          <g key={pl.y}>
            <rect x={150} y={pl.y} width={500} height={14} rx={3} fill="url(#lab-metal)" stroke={pl.c} strokeOpacity={0.8} />
            <rect x={154} y={pl.y + 2} width={492} height={3} rx={1.5} fill="#fff" opacity={0.4} />
            {Array.from({ length: 11 }, (_, i) => (
              <text key={i} x={170 + i * 46} y={pl.y + (pl.y < 200 ? 30 : -6)} textAnchor="middle" style={{ fontSize: 14 }} fontWeight={800} fill={pl.c}>{pl.t}</text>
            ))}
          </g>
        ))}
      </g>
      <text x={400} y={16} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#dcebe0" letterSpacing={1}>
        CROSS-SECTION THROUGH THE CENTRE OF THE CAGE
      </text>
      <circle cx={400} cy={240} r={r - 14} fill="#0b1c14" opacity={0.45} />
      {/* External field, uniform and downward. Outside the shell the lines end on the
          induced negative charge at the top and restart from the positive charge at the bottom. */}
      {Array.from({ length: 9 }, (_, i) => {
        const dx = -240 + i * 60;
        const x = 400 + dx;
        const h = Math.abs(dx) < r ? Math.sqrt(r * r - dx * dx) : 0;
        const stroke = { stroke: '#7dd3fc', strokeWidth: 1.4, markerEnd: 'url(#lab-arrow-blue)' } as const;
        return h === 0 ? (
          <line key={i} x1={x} y1={82} x2={x} y2={408} opacity={0.75} {...stroke} />
        ) : (
          <g key={i}>
            <line x1={x} y1={82} x2={x} y2={240 - h - 14} opacity={0.85} {...stroke} />
            <line x1={x} y1={240 + h + 14} x2={x} y2={408} opacity={0.5} {...stroke} />
            {/* Whatever reaches the cavity: faint when the shell works, bright when it leaks. */}
            {Math.abs(dx) < r - 24 && leak > 1e-3 ? (
              <line x1={x} y1={240 - h + 20} x2={x} y2={240 + h - 20} strokeDasharray="4 4" opacity={Math.min(0.9, 0.15 + 0.75 * leak)} {...stroke} />
            ) : null}
          </g>
        );
      })}
      {/* Induced surface charge: negative where the field enters, positive where it leaves. */}
      {[-60, -40, -20, 0, 20, 40, 60].map((deg) => {
        const t = (deg * Math.PI) / 180;
        return (
          <g key={deg} fontSize={30} fontWeight={700} textAnchor="middle">
            <text x={400 + (r + 20) * Math.sin(t)} y={240 - (r + 20) * Math.cos(t) + 5} fill="#ffb3bc">−</text>
            <text x={400 + (r + 20) * Math.sin(t)} y={240 + (r + 20) * Math.cos(t) + 5} fill="#7dd3fc">+</text>
          </g>
        );
      })}
      {/* The shell cut open: each dot is a wire of the mesh sectioned, its size set by the thickness. */}
      <g>
        {Array.from({ length: cells }, (_, i) => {
          const a0 = ((i + 0.5) / cells) * Math.PI * 2;
          return <circle key={i} cx={400 + r * Math.cos(a0)} cy={240 + r * Math.sin(a0)} r={Math.min(Math.max(2.5 + thickness * 2.2, 3), pitch / 2 - 0.5)} fill="url(#lab-metal)" stroke="#313f38" strokeWidth={0.6} />;
        })}
      </g>
      <text x={400} y={228} textAnchor="middle" style={{ fontSize: 13 }} fill="#eef4f1" fontWeight={600}>
        E inside
      </text>
      <text x={400} y={250} textAnchor="middle" style={{ fontSize: 14 }} fill="#7af0dc" fontFamily="ui-monospace, monospace">
        {formatQuantity(eIn, 'V/m', 3)}
      </text>
      <text x={400} y={270} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#dcebe0" fontFamily="ui-monospace, monospace">
        {formatQuantity(freq, 'Hz', 3)}
      </text>
      <text x={400} y={34} textAnchor="middle" style={{ fontSize: 12 }} fill="#dcebe0">
        External field E₀ = {eExt.toFixed(0)} kV/m
      </text>
      <text x={400} y={460} textAnchor="middle" style={{ fontSize: 12 }} fill="#c3d6ca">
        Mesh pitch {(hole * 1.0).toFixed(1)} mm · shell {thickness.toFixed(2)} mm
      </text>
      {/* The signal generator that drives the external field. */}
      <Knob
        spec={control('freq', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={62}
        y={404}
        radius={19}
        label="Field frequency f — turn the generator"
      />
        </svg>
  );
}

export default function FaradayCageExperiment() {
  return (
    <PhysicsExperiment
      definition={definition} education={education} compute={compute}
      renderStage={(api) => <Stage {...api} />}
      notebook={({ params: p }) => {
        const eExt = num(p, 'eExt', 100) * 1000;
        const leak = cageLeak(p);
        return {
          title: 'Observation table — shielding against frequency',
          columns: [
            { key: 'f', label: 'Frequency', unit: 'Hz', precision: 3 },
            { key: 't', label: 'Thickness', unit: 'mm', precision: 2 },
            { key: 'a', label: 'Hole size', unit: 'mm', precision: 1 },
            { key: 'ein', label: 'E inside', unit: 'V/m', precision: 4 },
            { key: 'sh', label: 'Shielding', unit: '%', precision: 2, derived: true }
          ],
          capture: () => ({
            f: num(p, 'freq', 1e6),
            t: num(p, 'thickness', 0.5),
            a: num(p, 'hole', 5),
            ein: eExt * leak,
            sh: 0
          }),
          derive: (row) => ({ ...row, sh: eExt > 0 ? (1 - Number(row.ein) / eExt) * 100 : 0 })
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
