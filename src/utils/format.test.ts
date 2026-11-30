import { describe, expect, it } from 'vitest';
import { formatReading } from './format';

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
