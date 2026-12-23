import { useEffect, useRef, useState } from 'react';
import type { EducationPack, ExperimentDefinition, ParamValues } from '@/types/lab';
import type { ModelOutput } from '@/components/shell/PhysicsExperiment';
import { PhysicsExperiment } from '@/components/shell/PhysicsExperiment';
import { SvgDefs } from '@/components/shell/Viewport';
import { CONSTANTS } from '@/physics-engine/constants';
import { velocityAfterAcceleration } from '@/physics-engine/electrostatics';
import { gyroradius } from '@/physics-engine/magnetism';
import { formatQuantity, spokenQuantity } from '@/utils/format';
import { num, ro, singleSeriesGraph, meanOf } from './_shared';
import { Knob, type StageApi } from '@/components/controls/StageKit';
import { useRafLoop } from '@/hooks/useAnimation';
import { useLang, type Lang } from '@/i18n';
import { Icons } from '@/components/common/Icons';

import { meta } from './charge-to-mass.meta';

export { meta };

const definition: ExperimentDefinition = {
  id: meta.id, slug: meta.slug, title: meta.title, shortTitle: meta.shortTitle, aim: meta.aim,
  unit: meta.unit, chapter: meta.chapter, kind: meta.kind, difficulty: meta.difficulty,
  thumbLabel: meta.shortTitle, accent: '#ffc65c',
  controls: [
    { kind: 'slider', key: 'vAcc', label: 'Accelerating voltage', symbol: 'V', unit: 'V', min: 100, max: 5000, step: 10, initial: 2000 },
    { kind: 'slider', key: 'eField', label: 'Deflecting field', symbol: 'E', unit: 'kV/m', min: 0, max: 200, step: 1, initial: 60 },
    { kind: 'slider', key: 'bField', label: 'Magnetic field', symbol: 'B', unit: 'mT', min: 0, max: 5, step: 0.01, initial: 2.26, precision: 2, hint: 'At the balance field B = E/\u221a(2V\u00b7(e/m)) \u2248 2.26 mT the beam is undeflected and e/m = E\u00b2/(2VB\u00b2).' },
    { kind: 'slider', key: 'length', label: 'Deflection length', symbol: 'l', unit: 'cm', min: 2, max: 12, step: 0.5, initial: 5, precision: 1 },
    { kind: 'slider', key: 'screen', label: 'Field to screen', symbol: 'L', unit: 'cm', min: 10, max: 40, step: 1, initial: 20 }
  ],
  defaults: { vAcc: 2000, eField: 60, bField: 2.26, length: 5, screen: 20 }
};

const education: EducationPack = {
  theory: [
    'An electron gun accelerates electrons from rest through a potential difference V, so each electron leaves with kinetic energy eV. Its speed is therefore fixed by V and by the unknown ratio e/m.',
    'The beam then passes between charged plates that bend it electrically, and through a magnetic field that bends it the other way. When the two deflections cancel, the beam travels straight and e/m can be found from the balance condition.',
    'The balance condition is eE = evB, which gives v = E/B. Combining this with ½mv² = eV eliminates v and gives e/m = E²/(2VB²).',
    'J. J. Thomson used exactly this method in 1897. The value he obtained was about a thousand times larger than that of the hydrogen ion, which is what suggested that the electron is a universal constituent of matter.'
  ],
  formulas: [
    { tex: '\\frac{1}{2} m v^2 = eV', caption: 'Energy gained in the accelerating field.' },
    { tex: 'eE = evB', caption: 'Balance of electric and magnetic forces.' },
    { tex: '\\frac{e}{m} = \\frac{E^2}{2VB^2}', caption: 'Specific charge from the balance condition, since \u00bdmv\u00b2 = eV.' },
    { tex: 'r = \\frac{mv}{eB}', caption: 'Radius of the circular path when only the magnetic field acts.' }
  ],
  variables: [
    { symbol: 'e', name: 'Elementary charge', unit: 'C', note: '1.602 × 10⁻¹⁹' },
    { symbol: 'm', name: 'Electron mass', unit: 'kg', note: '9.109 × 10⁻³¹' },
    { symbol: 'V', name: 'Accelerating voltage', unit: 'V' },
    { symbol: 'E', name: 'Deflecting electric field', unit: 'V m⁻¹' },
    { symbol: 'B', name: 'Magnetic field', unit: 'T' },
    { symbol: 'v', name: 'Electron speed', unit: 'm s⁻¹' },
    { symbol: 'r', name: 'Path radius', unit: 'm' }
  ],
  procedure: [
    'Set the accelerating voltage, for example 2000 V.',
    'With the magnetic field at zero, raise the electric field until the beam is clearly deflected.',
    'Now raise the magnetic field until the beam returns to the undeflected line — this is the balance point.',
    'Record V, E and B at balance and press Record reading.',
    'Repeat for several accelerating voltages and average the values of e/m obtained.'
  ],
  precautions: [
    'The non-relativistic formula is accurate only while v is well below the speed of light; above about 5 kV a correction is needed.',
    'Stray magnetic fields from the Earth and from nearby equipment must be compensated.',
    'The beam has finite thickness, so the balance point cannot be located more precisely than about a millimetre.'
  ],
  tips: [
    'At balance the readout labelled “net deflection” reads zero — that is the condition to search for.',
    'Compare the value you obtain with the accepted 1.759 × 10¹¹ C/kg.'
  ],
  viva: [
    { q: 'Why is the beam undeflected at balance?', a: 'Because the electric force eE and the magnetic force evB are equal and opposite, so the net transverse force is zero.' },
    { q: 'Derive e/m = E²/(2VB²).', a: 'From eE = evB, v = E/B. Substituting into ½mv² = eV gives v² = 2V(e/m), so E²/B² = 2V(e/m) and e/m = E²/(2VB²).' },
    { q: 'What is the accepted value of e/m for the electron?', a: 'About 1.759 × 10¹¹ C/kg.' },
    { q: 'Why does the method become inaccurate at high accelerating voltage?', a: 'Because the electron speed becomes a significant fraction of c and relativistic mass increase matters.' },
    { q: 'What did Thomson conclude from the large value of e/m?', a: 'That the electron is much lighter than any ion and is a universal constituent of atoms.' }
  ],
  resultTemplate: 'The value of e/m obtained from the balance condition agrees with the accepted value within the experimental uncertainty.'
};

type Localized = { en: string; hi: string };

// On-stage labels, both languages vetted; falls back to English if a key is missing.
const STAGE_TXT: Record<string, Localized> = {
  gun: { en: 'e⁻ gun', hi: 'इलेक्ट्रॉन गन' },
  screen: { en: 'screen', hi: 'पर्दा' },
  outOfScreen: { en: '(out of screen)', hi: '(पर्दे से बाहर)' },
  balanced: { en: 'Balanced — electric and magnetic deflections cancel', hi: 'संतुलित — वैद्युत तथा चुम्बकीय विक्षेप परस्पर निरस्त' },
  deflected: { en: 'Beam deflected — adjust B to restore balance', hi: 'किरण विक्षेपित — संतुलन हेतु B समायोजित करें' },
  magKnob: { en: 'Magnetic field B — turn the magnet supply', hi: 'चुम्बकीय क्षेत्र B — चुम्बक आपूर्ति घुमाएँ' },
  live: { en: 'LIVE', hi: 'लाइव' },
  paused: { en: 'PAUSED', hi: 'रुका हुआ' },
  pause: { en: 'Pause animation', hi: 'चित्रण रोकें' },
  resume: { en: 'Resume animation', hi: 'चित्रण फिर से चलाएँ' },
  speak: { en: 'Speak result', hi: 'परिणाम सुनें' },
  stop: { en: 'Stop speaking', hi: 'बोलना रोकें' }
};
const txt = (key: keyof typeof STAGE_TXT, lang: Lang): string => STAGE_TXT[key]?.[lang] ?? STAGE_TXT[key]?.en ?? String(key);

/** Rounds to a few significant figures and speaks it as "m times ten to the power n", legible to any TTS voice. */
function spokenSci(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(value)));
  const mantissa = value / 10 ** exp;
  return `${mantissa.toFixed(digits)} × 10^${exp}`;
}

/** Builds the sentence read aloud by the "speak result" control, in the current UI language. */
function buildSpeech(lang: Lang, vAcc: number, v: number, qmMeasured: number, qmTrue: number, balanced: boolean): string {
  if (lang === 'hi') {
    return (
      `थॉमसन विधि। ${vAcc.toFixed(0)} वोल्ट से त्वरित इलेक्ट्रॉन ${spokenSci(v)} मीटर प्रति सेकंड की चाल से गति करते हैं। ` +
      (balanced
        ? `किरण संतुलित है, अतः मापा गया आवेश-द्रव्यमान अनुपात ${spokenSci(qmMeasured)} कूलॉम प्रति किलोग्राम है, जो मानक मान ${spokenSci(qmTrue)} के निकट है।`
        : `किरण अभी विक्षेपित है। संतुलन प्राप्त करने हेतु चुम्बकीय क्षेत्र B को समायोजित करें।`)
    );
  }
  return (
    `Thomson method. Electrons accelerated through ${vAcc.toFixed(0)} volts move at ${spokenSci(v)} metres per second. ` +
    (balanced
      ? `The beam is balanced, so the measured specific charge is ${spokenSci(qmMeasured)} coulombs per kilogram, close to the accepted ${spokenSci(qmTrue)}.`
      : `The beam is currently deflected. Adjust the magnetic field to restore balance.`)
  );
}

function compute(params: ParamValues): ModelOutput {
  const vAcc = num(params, 'vAcc', 2000);
  const eField = num(params, 'eField', 60) * 1000;
  const bField = num(params, 'bField', 2.26) / 1000;
  const length = num(params, 'length', 5) / 100;
  const screen = num(params, 'screen', 20) / 100;

  const qmTrue = CONSTANTS.E_CHARGE / CONSTANTS.M_E;
  const v = velocityAfterAcceleration(CONSTANTS.E_CHARGE, vAcc, CONSTANTS.M_E);
  const qmMeasured = bField === 0 ? Number.POSITIVE_INFINITY : (eField * eField) / (2 * vAcc * bField * bField);
  const fE = CONSTANTS.E_CHARGE * eField;
  const fB = CONSTANTS.E_CHARGE * v * bField;
  const netForce = fE - fB;
  // Transverse displacement on the screen for a beam of the true e/m.
  const accel = netForce / CONSTANTS.M_E;
  const tIn = length / v;
  const yIn = 0.5 * accel * tIn * tIn;
  const slope = accel * tIn / v;
  const yScreen = yIn + slope * (screen - length / 2);
  const radius = gyroradius(CONSTANTS.M_E, v, CONSTANTS.E_CHARGE, bField);

  const points: { x: number; y: number }[] = [];
  for (let b = 0.0001; b <= 0.005; b += 0.00005) {
    const a2 = (CONSTANTS.E_CHARGE * (eField - v * b)) / CONSTANTS.M_E;
    const y2 = 0.5 * a2 * tIn * tIn + (a2 * tIn / v) * (screen - length / 2);
    points.push({ x: b * 1000, y: y2 * 1000 });
  }

  return {
    readouts: [
      ro('v', 'Electron speed', v, 'm/s', 4, { sub: `${((v / CONSTANTS.C_LIGHT) * 100).toFixed(2)}% of c` }),
      ro('qm', 'e/m from balance', qmMeasured, 'C/kg', 4, { tone: Math.abs(qmMeasured - qmTrue) / qmTrue < 0.02 ? 'normal' : 'alert' }),
      ro('qmT', 'Accepted e/m', qmTrue, 'C/kg', 4, { tone: 'dim' }),
      ro('defl', 'Screen deflection', yScreen * 1000, 'mm', 2, { tone: Math.abs(yScreen) < 1e-4 ? 'normal' : 'alert' }),
      ro('r', 'Path radius', radius, 'm', 4)
    ],
    graph: singleSeriesGraph({
      title: 'Screen deflection against magnetic field', xLabel: 'B (mT)', yLabel: 'deflection (mm)',
      seriesLabel: 'deflection', color: '#ffc65c', points,
      live: { x: bField * 1000, y: yScreen * 1000 },
      guides: [{ axis: 'y', value: 0, label: 'balance', color: '#45d68b' }]
    }),
    description: `Electrons accelerated through ${vAcc} volts travel at ${spokenQuantity(v, 'metres per second', 3)}. The electric and magnetic deflections are ${spokenQuantity(fE, 'newton', 3)} and ${spokenQuantity(fB, 'newton', 3)}, so the beam lands ${spokenQuantity(yScreen * 1000, 'millimetre', 3)} from the undeflected line.`,
    result: Math.abs(yScreen) < 2e-4
      ? `The beam is undeflected, so eE = evB and e/m = E²/(2VB²) = ${formatQuantity(qmMeasured, 'C/kg', 4)}, within ${(((qmMeasured - qmTrue) / qmTrue) * 100).toFixed(2)}% of the accepted ${formatQuantity(qmTrue, 'C/kg', 4)}.`
      : `The beam is deflected by ${formatQuantity(yScreen * 1000, 'mm', 3)}. Adjust the magnetic field until the deflection is zero, then read e/m from the measurement panel.`
  };
}

// Beam geometry shared by the path drawer and the electron-flow animation.
const X0 = 120;
const X_PLATE0 = 300;
const X_PLATE1 = 400;
const X_SCREEN = 700;
const Y_MID = 240;
const SCALE = 1400;
const TABLE = 372;
const TUBE_T = Y_MID - 100;
const TUBE_B = Y_MID + 100;
const MAG_X0 = 452;
const MAG_X1 = 612;

/** A point on the (straight → curved → straight) beam at arc-fraction t ∈ [0, 1]. */
function pointOnBeam(t: number, y1: number, y2: number): { x: number; y: number } {
  const segs = [X_PLATE0 - X0, X_PLATE1 - X_PLATE0, X_SCREEN - X_PLATE1];
  const total = segs[0] + segs[1] + segs[2];
  const d = Math.max(0, Math.min(1, t)) * total;
  if (d <= segs[0]) return { x: X0 + d, y: Y_MID };
  if (d <= segs[0] + segs[1]) {
    const s = (d - segs[0]) / segs[1];
    const mx = (X_PLATE0 + X_PLATE1) / 2;
    const my = (Y_MID + y1) / 2;
    // Point on the quadratic Bézier used for the plate-region curve.
    const x = (1 - s) * (1 - s) * X_PLATE0 + 2 * (1 - s) * s * mx + s * s * X_PLATE1;
    const y = (1 - s) * (1 - s) * Y_MID + 2 * (1 - s) * s * my + s * s * y1;
    return { x, y };
  }
  const s = (d - segs[0] - segs[1]) / segs[2];
  return { x: X_PLATE1 + s * (X_SCREEN - X_PLATE1), y: y1 + s * (y2 - y1) };
}

const ELECTRON_COUNT = 4;

function Stage({ params, set, control, running }: StageApi & { running: boolean }) {
  const { lang } = useLang();
  const vAcc = num(params, 'vAcc', 2000);
  const eField = num(params, 'eField', 60) * 1000;
  const bField = num(params, 'bField', 2.26) / 1000;
  const v = velocityAfterAcceleration(CONSTANTS.E_CHARGE, vAcc, CONSTANTS.M_E);
  const netForce = CONSTANTS.E_CHARGE * (eField - v * bField);
  const length = num(params, 'length', 5) / 100;
  const screen = num(params, 'screen', 20) / 100;
  const accel = netForce / CONSTANTS.M_E;
  const tIn = length / v;
  const yIn = 0.5 * accel * tIn * tIn;
  const slope = (accel * tIn) / v;
  const yScreen = yIn + slope * (screen - length / 2);
  const balanced = Math.abs(yScreen) < 2e-4;

  const y1 = Y_MID - yIn * SCALE;
  const y2Clamped = Math.max(TUBE_T + 8, Math.min(TUBE_B - 8, Y_MID - yScreen * SCALE));

  const beamRef = useRef<SVGPathElement>(null);
  useEffect(() => {
    if (!beamRef.current) return;
    beamRef.current.setAttribute(
      'd',
      `M${X0} ${Y_MID} L${X_PLATE0} ${Y_MID} Q${(X_PLATE0 + X_PLATE1) / 2} ${(Y_MID + y1) / 2} ${X_PLATE1} ${y1} L${X_SCREEN} ${y2Clamped}`
    );
  }, [y1, y2Clamped]);

  // Real electron transit times are nanoseconds; the loop period is scaled from
  // the live speed against a reference so a faster beam visibly streams faster,
  // while staying inside a comfortable, watchable range on screen.
  const REF_V = 4.5e7;
  const dotRefs = useRef<(SVGCircleElement | null)[]>([]);
  useRafLoop((elapsed) => {
    const period = Math.max(0.5, Math.min(2.6, 1.1 * (REF_V / Math.max(v, 1e5))));
    for (let i = 0; i < ELECTRON_COUNT; i++) {
      const phase = i / ELECTRON_COUNT;
      const frac = ((elapsed / period + phase) % 1 + 1) % 1;
      const p = pointOnBeam(frac, y1, y2Clamped);
      const dot = dotRefs.current[i];
      if (dot) {
        dot.setAttribute('cx', p.x.toFixed(1));
        dot.setAttribute('cy', p.y.toFixed(1));
      }
    }
  }, running);

  return (
    <svg viewBox="0 0 800 480" className="svg-lab" preserveAspectRatio="xMidYMid meet">
      <SvgDefs />
      <defs>
        <radialGradient id="c2m-screen-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#d9ffb0" stopOpacity={0.95} />
          <stop offset="45%" stopColor="#7dff6a" stopOpacity={0.55} />
          <stop offset="100%" stopColor="#7dff6a" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="c2m-phosphor" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#1f5a2b" />
          <stop offset="100%" stopColor="#47b45a" />
        </linearGradient>
        <linearGradient id="c2m-tube" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#bfe6f7" stopOpacity={0.28} />
          <stop offset="18%" stopColor="#7fb7d4" stopOpacity={0.08} />
          <stop offset="85%" stopColor="#7fb7d4" stopOpacity={0.06} />
          <stop offset="100%" stopColor="#bfe6f7" stopOpacity={0.25} />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={800} height={480} fill="var(--board)" />
      <rect x={0} y={TABLE} width={800} height={160} fill="url(#lab-bench)" />
      <rect x={0} y={TABLE} width={800} height={3} fill="#889f94" opacity={0.6} />

      {/* Cradle stands under the evacuated tube. */}
      {[150, 560].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={TABLE + 10} rx={44} ry={6} fill="#000" opacity={0.5} filter="url(#lab-soft)" />
          <path d={`M${x - 36} ${TABLE + 4} L${x - 22} ${TUBE_B + 2} L${x + 22} ${TUBE_B + 2} L${x + 36} ${TABLE + 4} Z`} fill="url(#lab-ebonite)" stroke="#070d0a" />
        </g>
      ))}

      {/* Helmholtz-style magnet coils, back half behind the tube. */}
      {[MAG_X0, MAG_X1].map((x) => (
        <g key={`c${x}`}>
          <ellipse cx={x} cy={Y_MID} rx={16} ry={118} fill="none" stroke="#7a4417" strokeWidth={11} opacity={0.9} />
          <ellipse cx={x} cy={Y_MID} rx={16} ry={118} fill="none" stroke="url(#lab-copper)" strokeWidth={7} />
        </g>
      ))}

      {/* Glass tube, with a rounded bulb at the screen end and a bright rim. */}
      <path d={`M${X0 - 40} ${TUBE_T} L${X_SCREEN - 6} ${TUBE_T} L${X_SCREEN - 6} ${TUBE_B} L${X0 - 40} ${TUBE_B} Z`} fill="url(#c2m-tube)" stroke="#9fd8f2" strokeOpacity={0.55} strokeWidth={1.6} />
      <rect x={X0 - 36} y={TUBE_T + 3} width={X_SCREEN - X0 + 26} height={4} rx={2} fill="#fff" opacity={0.28} />

      {/* Electron gun: heated cathode, Wehnelt cylinder and anode with a pinhole. */}
      <rect x={X0 - 40} y={Y_MID - 26} width={44} height={52} rx={6} fill="url(#lab-metal-h)" stroke="#44564e" />
      <rect x={X0 - 22} y={Y_MID - 7} width={14} height={14} rx={2} fill="#ff8a3d" style={{ filter: 'drop-shadow(0 0 6px #ff8a3d)' }} />
      <rect x={X0 + 6} y={Y_MID - 40} width={10} height={34} rx={2} fill="url(#lab-metal-h)" stroke="#44564e" />
      <rect x={X0 + 6} y={Y_MID + 6} width={10} height={34} rx={2} fill="url(#lab-metal-h)" stroke="#44564e" />
      <text x={X0 - 18} y={Y_MID + 54} textAnchor="middle" style={{ fontSize: 12.5 }} fill="#dcebe0">{txt('gun', lang)}</text>
      <text x={X0 - 18} y={Y_MID + 70} textAnchor="middle" style={{ fontSize: 12.5 }} className="label-mono">{vAcc.toFixed(0)} V</text>

      {/* Deflection plates inside the tube, with charges on the facing surfaces. */}
      <rect x={X_PLATE0} y={Y_MID - 66} width={X_PLATE1 - X_PLATE0} height={10} rx={2} fill="url(#lab-metal)" stroke="#44564e" />
      <rect x={X_PLATE0} y={Y_MID + 56} width={X_PLATE1 - X_PLATE0} height={10} rx={2} fill="url(#lab-metal)" stroke="#44564e" />
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i}>
          <text x={X_PLATE0 + 10 + i * 17} y={Y_MID - 50} style={{ fontSize: 13 }} fill="#ffb3bc" fontWeight={800}>+</text>
          <text x={X_PLATE0 + 10 + i * 17} y={Y_MID + 52} style={{ fontSize: 14 }} fill="#a5d0ff" fontWeight={800}>−</text>
        </g>
      ))}
      {Array.from({ length: 5 }, (_, i) => (
        <line key={`e${i}`} x1={X_PLATE0 + 18 + i * 16} y1={Y_MID - 44} x2={X_PLATE0 + 18 + i * 16} y2={Y_MID + 44} stroke="#7dd3fc" strokeWidth={1} strokeDasharray="3 4" opacity={0.55} />
      ))}
      <text x={(X_PLATE0 + X_PLATE1) / 2} y={96} textAnchor="middle" style={{ fontSize: 13 }} fill="#ffb3bd" fontWeight={600}>E = {(eField / 1000).toFixed(0)} kV/m ↓</text>

      {/* Magnet field region: out-of-screen dots between the coils. */}
      <g opacity={0.9}>
        {Array.from({ length: 4 }, (_, i) =>
          Array.from({ length: 3 }, (_, j) => (
            <g key={`${i}-${j}`}>
              <circle cx={MAG_X0 + 32 + i * 32} cy={Y_MID - 52 + j * 52} r={7} fill="none" stroke="#b6a8ff" strokeWidth={1.4} />
              <circle cx={MAG_X0 + 32 + i * 32} cy={Y_MID - 52 + j * 52} r={2.2} fill="#b6a8ff" />
            </g>
          ))
        )}
      </g>
      <text x={(MAG_X0 + MAG_X1) / 2} y={96} textAnchor="middle" style={{ fontSize: 13 }} fill="#b6a8ff" fontWeight={600}>B = {(bField * 1000).toFixed(2)} mT ⊙ {txt('outOfScreen', lang)}</text>

      {/* Phosphor screen at the far end with its bloom where the beam lands. */}
      <rect x={X_SCREEN - 6} y={TUBE_T} width={14} height={TUBE_B - TUBE_T} rx={3} fill="url(#c2m-phosphor)" stroke="#2a6a36" />
      <circle cx={X_SCREEN + 1} cy={y2Clamped} r={22} fill="url(#c2m-screen-glow)" />
      <circle cx={X_SCREEN + 1} cy={y2Clamped} r={5} fill="#f2ffd9" />
      <line x1={X_SCREEN - 30} y1={Y_MID} x2={X_SCREEN + 22} y2={Y_MID} stroke="#fff" strokeOpacity={0.35} strokeDasharray="3 3" />
      <text x={X_SCREEN + 1} y={TUBE_B + 22} textAnchor="middle" style={{ fontSize: 12 }} fill="#dcebe0">{txt('screen', lang)}</text>
      <path ref={beamRef} d="M120 240 L700 240" fill="none" stroke="#ffd257" strokeWidth={2.6} strokeLinecap="round" opacity={0.55} style={{ filter: 'drop-shadow(0 0 6px #ffd25788)' }} />
      {/* A stream of electrons, spaced along the live beam path and re-timed every frame from the true speed v. */}
      {Array.from({ length: ELECTRON_COUNT }, (_, i) => (
        <circle
          key={i}
          ref={(el) => { dotRefs.current[i] = el; }}
          cx={X0 + i * ((X_SCREEN - X0) / ELECTRON_COUNT)}
          cy={Y_MID}
          r={4.2}
          fill="#6ee7ff"
          style={{ filter: 'drop-shadow(0 0 5px #6ee7ffaa)' }}
        />
      ))}
      <text x={400} y={50} textAnchor="middle" style={{ fontSize: 15 }} fill="#eef4f1" fontWeight={600}>
        {balanced ? txt('balanced', lang) : txt('deflected', lang)}
      </text>
      {/* The magnet's field is set on the apparatus, beside the deflection region. */}
      <Knob
        spec={control('bField', 'slider')}
        params={params}
        onChange={(key, value) => set(key, value)}
        x={400}
        y={436}
        radius={19}
        label={txt('magKnob', lang)}
      />
        </svg>
  );
}

interface StageOverlayProps {
  vAcc: number;
  v: number;
  qmMeasured: number;
  qmTrue: number;
  balanced: boolean;
  running: boolean;
  onToggleRunning: () => void;
}

/** Play/pause + bilingual "speak the result" controls shown in the viewport's top-right corner. */
function StageOverlay({ vAcc, v, qmMeasured, qmTrue, balanced, running, onToggleRunning }: StageOverlayProps) {
  const { lang } = useLang();
  const [speaking, setSpeaking] = useState(false);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => () => {
    if (supported) window.speechSynthesis.cancel();
  }, [supported]);

  const toggleSpeech = () => {
    if (!supported) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(buildSpeech(lang, vAcc, v, qmMeasured, qmTrue, balanced));
    utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    utter.rate = 0.95;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
  };

  return (
    <>
      <button
        type="button"
        className={`view-pill view-pill-live${running ? '' : ' is-paused'}`}
        onClick={onToggleRunning}
        aria-pressed={running}
        aria-label={running ? txt('pause', lang) : txt('resume', lang)}
        title={running ? txt('pause', lang) : txt('resume', lang)}
      >
        {running ? <Icons.PauseCircle width={13} height={13} /> : <Icons.PlayCircle width={13} height={13} />}
        {running ? <span className="pulse-dot" /> : null}
        <b>{running ? txt('live', lang) : txt('paused', lang)}</b>
      </button>
      {supported ? (
        <button
          type="button"
          className={`btn btn-sm btn-icon${speaking ? ' is-speaking' : ''}`}
          onClick={toggleSpeech}
          aria-pressed={speaking}
          aria-label={speaking ? txt('stop', lang) : txt('speak', lang)}
          title={speaking ? txt('stop', lang) : txt('speak', lang)}
        >
          {speaking ? <Icons.SpeakerMute width={15} height={15} /> : <Icons.Speaker width={15} height={15} />}
        </button>
      ) : null}
    </>
  );
}

export default function ChargeToMassExperiment() {
  // Shared by the stage (drives the raf loop) and the overlay (draws the toggle);
  // both are rendered from here, so a plain state value is enough to link them.
  const [running, setRunning] = useState(true);
  return (
    <PhysicsExperiment
      definition={definition} education={education} compute={compute}
      renderStage={(api) => <Stage {...api} running={running} />}
      viewportOverlay={(params) => {
        const vAcc = num(params, 'vAcc', 2000);
        const eField = num(params, 'eField', 60) * 1000;
        const bField = num(params, 'bField', 2.26) / 1000;
        const v = velocityAfterAcceleration(CONSTANTS.E_CHARGE, vAcc, CONSTANTS.M_E);
        const qmTrue = CONSTANTS.E_CHARGE / CONSTANTS.M_E;
        const qmMeasured = bField === 0 ? Number.POSITIVE_INFINITY : (eField * eField) / (2 * vAcc * bField * bField);
        const balanced = Math.abs(qmMeasured - qmTrue) / qmTrue < 0.02;
        return (
          <StageOverlay
            vAcc={vAcc} v={v} qmMeasured={qmMeasured} qmTrue={qmTrue} balanced={balanced}
            running={running} onToggleRunning={() => setRunning((r) => !r)}
          />
        );
      }}
      notebook={({ params: p }) => {
        const vAcc = num(p, 'vAcc', 2000);
        const eField = num(p, 'eField', 60) * 1000;
        const bField = num(p, 'bField', 2.26) / 1000;
        return {
          title: 'Observation table — determination of e/m',
          columns: [
            { key: 'v', label: 'V', unit: 'V', precision: 0 },
            { key: 'e', label: 'E', unit: 'kV/m', precision: 1 },
            { key: 'b', label: 'B', unit: 'mT', precision: 2 },
            { key: 'qm', label: 'e/m', unit: '×10¹¹ C/kg', precision: 3, derived: true }
          ],
          capture: () => ({ v: vAcc, e: eField / 1000, b: bField * 1000, qm: 0 }),
          derive: (row) => {
            const V = Number(row.v);
            const E = Number(row.e) * 1000;
            const B = Number(row.b) / 1000;
            return { ...row, qm: B === 0 ? Number.NaN : (E * E) / (2 * V * B * B) / 1e11 };
          },
          comparison: { label: 'specific charge', unit: '×10¹¹ C/kg', experimental: Number.NaN, fromRows: meanOf('qm'), theoretical: CONSTANTS.E_CHARGE / CONSTANTS.M_E / 1e11, precision: 3 },
          captureHint: 'Adjust B until the beam is undeflected, then record.'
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
