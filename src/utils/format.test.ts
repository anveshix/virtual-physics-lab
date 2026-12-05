import { describe, expect, it } from 'vitest';
import { formatNumber, formatQuantity, formatWithError, formatReading, spokenQuantity } from './format';

describe('formatReading', () => {
  it('leaves everyday magnitudes as fixed-point', () => {
    expect(formatReading(0.82, 3, 'V')).toEqual({ text: '0.820', unit: 'V' });
    expect(formatReading(0, 2, 'A')).toEqual({ text: '0.00', unit: 'A' });
  });

  it('moves the SI prefix onto the unit (photoelectric readouts)', () => {
    expect(formatReading(551.3e12, 4, 'Hz')).toEqual({ text: '551.3', unit: 'THz' });
    expect(formatReading(12e-6, 4, 'A')).toEqual({ text: '12', unit: 'µA' });
    expect(formatReading(-4.5e-4, 3, 'C')).toEqual({ text: '-450', unit: 'µC' });
  });

  it('writes compound units the textbook way, with powers of ten', () => {
    expect(formatReading(2.5e5, 3, 'V/m')).toEqual({ text: '2.50×10⁵', unit: 'V/m' });
    expect(formatReading(1.759e11, 4, 'C/kg')).toEqual({ text: '1.759×10¹¹', unit: 'C/kg' });
    expect(formatReading(2.998e8, 4, 'm/s')).toEqual({ text: '2.998×10⁸', unit: 'm/s' });
  });

  it('keeps at most four significant figures once scaled', () => {
    expect(formatReading(400.544158e-15, 6, 'N')).toEqual({ text: '400.5', unit: 'fN' });
    expect(formatReading(1.1386729626875e-17, 20, 'J')).toEqual({ text: '1.139×10⁻¹⁷', unit: 'J' });
  });

  it('uses scientific notation where a prefix would change the meaning', () => {
    expect(formatReading(1.2e5, 3, 'cm')).toEqual({ text: '1.20×10⁵', unit: 'cm' });
    expect(formatReading(1e6, 3, 'm²')).toEqual({ text: '1.00×10⁶', unit: 'm²' });
    expect(formatReading(5e-4, 3, 'm⁻¹')).toEqual({ text: '5.00×10⁻⁴', unit: 'm⁻¹' });
    expect(formatReading(2e-4, 3, 'mV')).toEqual({ text: '2.00×10⁻⁴', unit: 'mV' });
    expect(formatReading(3.1e7, 3, '')).toEqual({ text: '3.10×10⁷', unit: '' });
  });

  it('never shows NaN', () => {
    expect(formatReading(Number.NaN, 3, 'V')).toEqual({ text: '—', unit: 'V' });
  });
});

describe('formatQuantity', () => {
  it('joins the prefix to single-symbol units', () => {
    expect(formatQuantity(15.25e6, 'Hz', 4)).toBe('15.25 MHz');
    expect(formatQuantity(4.2e-4, 'A')).toBe('420 µA');
    expect(formatQuantity(2.25, 'eV')).toBe('2.25 eV');
    expect(formatQuantity(0, 'V')).toBe('0 V');
  });
  it('never prefixes compound or prefixed units', () => {
    expect(formatQuantity(2.652e7, 'm/s')).toBe('2.65×10⁷ m/s');
    expect(formatQuantity(8.988e9, 'N m² C⁻²', 4)).toBe('8.988×10⁹ N m² C⁻²');
    expect(formatQuantity(12.34, 'mm')).toBe('12.3 mm');
    expect(formatQuantity(4.41e-5, '\u03a9 m')).toBe('4.41×10⁻⁵ Ω m');
  });
});

describe('formatWithError', () => {
  it('rounds the error to two figures and the value to match', () => {
    expect(formatWithError(10.0312, 0.1234)).toBe('10.03 ± 0.12');
    expect(formatWithError(-2.5, 0.031)).toBe('-2.500 ± 0.031');
    expect(formatWithError(1234.5, 56)).toBe('1235 ± 56');
  });
  it('factors out a power of ten for very large or small values', () => {
    expect(formatWithError(6.582e-34, 2.1e-35)).toBe('(6.58 ± 0.21)×10⁻³⁴');
    expect(formatWithError(2.998e8, 4.2e6)).toBe('(2.998 ± 0.042)×10⁸');
  });
  it('falls back to significant figures without a usable error', () => {
    expect(formatWithError(19.98001998, 2.3e-7)).toBe('19.98');
    expect(formatWithError(-0.00002, 0.0037)).toBe('0.0000 ± 0.0037');
    expect(formatWithError(9.80665, Number.NaN)).toBe('9.807');
    expect(formatWithError(9.80665, 0)).toBe('9.807');
    expect(formatWithError(Number.NaN, 1)).toBe('—');
  });
});

describe('formatNumber', () => {
  it('writes implied-unit terms without a prefix', () => {
    expect(formatNumber(0.05)).toBe('0.05');
    expect(formatNumber(1.5)).toBe('1.5');
    expect(formatNumber(12345)).toBe('12300');
    expect(formatNumber(9.109e-31)).toBe('9.11×10⁻³¹');
  });
});

describe('spokenQuantity', () => {
  it('spells the prefix for a screen reader', () => {
    expect(spokenQuantity(1.234e-3, 'newton')).toBe('1.23 millinewton');
    expect(spokenQuantity(15.25e6, 'hertz', 4)).toBe('15.25 megahertz');
    expect(spokenQuantity(3.2, 'volt')).toBe('3.2 volt');
  });
  it('reads compound units with a spoken power of ten', () => {
    expect(spokenQuantity(2.652e7, 'metres per second')).toBe('2.65 times ten to the power 7 metres per second');
    expect(spokenQuantity(4.41e-5, 'ohm metre')).toBe('4.41 times ten to the power minus 5 ohm metre');
    expect(spokenQuantity(0.25, 'tesla per metre')).toBe('0.25 tesla per metre');
  });
});
