const SI_PREFIXES: { exp: number; symbol: string }[] = [
  { exp: 12, symbol: 'T' },
  { exp: 9, symbol: 'G' },
  { exp: 6, symbol: 'M' },
  { exp: 3, symbol: 'k' },
  { exp: 0, symbol: '' },
  { exp: -3, symbol: 'm' },
  { exp: -6, symbol: 'µ' },
  { exp: -9, symbol: 'n' },
  { exp: -12, symbol: 'p' },
  { exp: -15, symbol: 'f' }
];

/** Fixed-point text that never renders "NaN" or "-0". */
export function formatFixed(value: number, precision = 2): string {
  if (!Number.isFinite(value)) return '—';
  const out = value.toFixed(precision);
  return out === (0).toFixed(precision).replace(/^0/, '-0') ? (0).toFixed(precision) : out;
}

/**
 * Formats a magnitude with an automatic metric prefix, e.g. 0.00042 → "420 µ".
 * The prefix is part of the returned string so callers append the bare unit.
 */
export function formatSI(value: number, significant = 3): string {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e15 || abs < 1e-15) return value.toExponential(Math.max(significant - 1, 0));

  const chosen =
    SI_PREFIXES.find((p) => abs >= 10 ** p.exp) ?? SI_PREFIXES[SI_PREFIXES.length - 1];
  const scaled = value / 10 ** chosen.exp;
  const digits = Math.max(0, significant - 1 - Math.floor(Math.log10(Math.abs(scaled))));
  return `${Number(scaled.toFixed(Math.min(digits, 6)))}${chosen.symbol}`;
}

/** Percentage difference between an experimental and a theoretical value. */
export function percentError(experimental: number, theoretical: number): number {
  if (!Number.isFinite(experimental) || !Number.isFinite(theoretical) || theoretical === 0) {
    return Number.NaN;
  }
  return ((experimental - theoretical) / Math.abs(theoretical)) * 100;
}

/** Clamps a value into [min, max], tolerating reversed bounds. */
export const clamp = (v: number, min: number, max: number): number =>
  Math.min(Math.max(v, Math.min(min, max)), Math.max(min, max));

/**
 * Units an SI prefix may be fused onto: a single unprefixed, unpowered symbol
 * (`Hz` → `THz`, `A` → `µA`). Prefixing `cm` or `m²` would change the meaning,
 * and compound units (`C/kg`, `m/s`) read as the textbook writes them: ×10ⁿ.
 */
const PREFIXABLE_UNIT = /^(?:A|V|Ω|Hz|J|W|N|C|T|Wb|F|eV|m|s)$/;
const SUPERSCRIPT: Record<string, string> = {
  '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'
};

/**
 * A readout value and its unit, formatted so the reading cannot be misread:
 * the SI prefix travels with the unit (`551 THz`, `12 µA`), and units that
 * cannot take a prefix get scientific notation instead (`1.20×10⁵ cm`).
 * `precision` counts decimals for fixed-point values; prefixed and scientific
 * values keep 3–4 significant figures, enough for any bench reading.
 */
export function formatReading(
  value: number,
  precision = 3,
  unit = ''
): { text: string; unit: string } {
  if (!Number.isFinite(value)) return { text: '—', unit };
  const abs = Math.abs(value);
  if (abs === 0 || (abs >= 1e-3 && abs < 1e5)) return { text: formatFixed(value, precision), unit };
  const significant = Math.min(Math.max(precision, 3), 4);
  if (abs >= 1e-15 && abs < 1e15 && PREFIXABLE_UNIT.test(unit)) {
    const [, num, prefix] = /^(.*?)([TGMkmµnpf]?)$/.exec(formatSI(value, significant))!;
    return { text: num, unit: prefix + unit };
  }
  return { text: powerOfTen(value, significant), unit };
}

/** `2.65×10⁷`: scientific notation as a textbook prints it. */
function powerOfTen(value: number, significant: number): string {
  const [mantissa, exp] = value.toExponential(significant - 1).split('e');
  return `${mantissa}×10${exp.replace('+', '').replace(/[-\d]/g, (c) => SUPERSCRIPT[c])}`;
}

/**
 * A bare number to `significant` figures with no metric prefix, for equation
 * terms whose unit is implied: `0.05`, `1.5`, `9.11×10⁻³¹` (never `50m`).
 */
export function formatNumber(value: number, significant = 3): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs >= 1e-3 && abs < 1e5) return String(Number(value.toPrecision(significant)));
  return powerOfTen(value, significant);
}

/**
 * A measured value with its standard error, rounded the way a practical file
 * does it: the error to two significant figures and the value to the same
 * decimal place — `10.03 ± 0.12`, `(6.58 ± 0.21)×10⁻³⁴`. Without a usable
 * error the value falls back to `significant` figures.
 */
export function formatWithError(value: number, error: number, significant = 4): string {
  if (!Number.isFinite(value)) return '—';
  if (!Number.isFinite(error) || error <= 0) return formatNumber(value, significant);
  const big = Math.max(Math.abs(value), error);
  const exp = big >= 1e-3 && big < 1e5 ? 0 : Math.floor(Math.log10(big));
  const scale = 10 ** exp;
  const v = value / scale;
  const e = error / scale;
  // Decimal places that leave two significant figures in the error, but never
  // more than five significant figures in the value itself.
  const twoInError = 1 - Math.floor(Math.log10(e));
  const fiveInValue = v === 0 ? twoInError : 4 - Math.floor(Math.log10(Math.abs(v)));
  const places = Math.min(12, Math.max(0, Math.min(twoInError, fiveInValue)));
  const err = e.toFixed(places);
  if (Number(err) === 0) return formatNumber(value, 5);
  const shown = Number(v.toFixed(places)) === 0 ? 0 : v; // never "-0.00"
  const body = `${shown.toFixed(places)} ± ${err}`;
  return exp === 0 ? body : `(${body})×10${String(exp).replace(/[-\d]/g, (c) => SUPERSCRIPT[c])}`;
}

/**
 * A value with its unit symbol for labels and result text: the metric prefix
 * joins a single-symbol unit (`15.3 MHz`, `420 µA`); any other unit gets a
 * plain number or a power of ten (`12.3 mm`, `2.65×10⁷ m/s`).
 */
export function formatQuantity(value: number, unit: string, significant = 3): string {
  const q = quantityParts(value, unit, significant);
  return `${q.value} ${q.unit}`;
}

/** `formatQuantity` split for widgets that style the unit apart (`ViewPill`). */
export function quantityParts(
  value: number,
  unit: string,
  significant = 3
): { value: string; unit: string } {
  if (!Number.isFinite(value)) return { value: '—', unit };
  const abs = Math.abs(value);
  if (abs !== 0 && abs >= 1e-15 && abs < 1e15 && PREFIXABLE_UNIT.test(unit)) {
    const [, num, prefix] = /^(.*?)([TGMkmµnpf]?)$/.exec(formatSI(value, significant))!;
    return { value: num, unit: prefix + unit };
  }
  return { value: formatNumber(value, significant), unit };
}

const PREFIX_WORD: Record<string, string> = {
  T: 'tera', G: 'giga', M: 'mega', k: 'kilo', m: 'milli', µ: 'micro', n: 'nano', p: 'pico', f: 'femto'
};
const PREFIXABLE_WORD = /^(?:newton|volt|ampere|ohm|hertz|tesla|farad|henry|second|metre|joule|coulomb|watt|weber)$/;

/**
 * The same quantity as words, for captions a screen reader speaks:
 * `1.23 millinewton`, `2.65 times ten to the power 7 metres per second`.
 */
export function spokenQuantity(value: number, unitWords: string, significant = 3): string {
  if (!Number.isFinite(value)) return `undefined ${unitWords}`;
  const abs = Math.abs(value);
  if (abs !== 0 && abs >= 1e-15 && abs < 1e15 && PREFIXABLE_WORD.test(unitWords)) {
    const [, num, prefix] = /^(.*?)([TGMkmµnpf]?)$/.exec(formatSI(value, significant))!;
    return `${num} ${prefix ? PREFIX_WORD[prefix] : ''}${unitWords}`;
  }
  if (abs === 0 || (abs >= 1e-3 && abs < 1e5)) return `${formatNumber(value, significant)} ${unitWords}`;
  const [mantissa, exp] = value.toExponential(significant - 1).split('e');
  return `${mantissa} times ten to the power ${exp.replace('+', '').replace('-', 'minus ')} ${unitWords}`;
}
