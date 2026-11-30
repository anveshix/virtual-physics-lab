import { describe, expect, it } from 'vitest';
import { meanOf, timeConstantFromRows } from './experiments/_shared';
import { lensNotebook } from './optics/lensFactory';
import { definition as chargeToMass } from './experiments/charge-to-mass';
import { meta as convexMeta } from './experiments/convex-lens.meta';
import { meta as concaveMeta } from './experiments/concave-lens.meta';
import { lensImage } from '@/physics-engine/optics';
import { CONSTANTS } from '@/physics-engine/constants';
import type { NotebookSpec, ObservationRow } from '@/types/lab';

describe('comparison from recorded rows', () => {
  it('meanOf averages a derived column and skips dashes', () => {
    const rows: ObservationRow[] = [{ r: 2 }, { r: 4 }, { r: '—' }, { r: Number.NaN }];
    expect(meanOf('r')(rows)).toBe(3);
    expect(meanOf('r', 10)(rows)).toBe(30);
    expect(meanOf('f', 1, true)([{ f: -15 }, { f: -13 }])).toBe(14);
    expect(meanOf('r')([{ r: '—' }])).toBeNaN();
  });

  it('timeConstantFromRows recovers τ from charging and discharging readings', () => {
    const tau = 4.7;
    const rows: ObservationRow[] = [1, 2, 4, 6].flatMap((t) => [
      { mode: 'charging', t, frac: 1 - Math.exp(-t / tau) },
      { mode: 'discharging', t, frac: Math.exp(-t / tau) }
    ]);
    const remaining = (r: ObservationRow) => (r.mode === 'charging' ? 1 - Number(r.frac) : Number(r.frac));
    expect(timeConstantFromRows(rows, remaining)).toBeCloseTo(tau, 9);
    // t = 0 and a fully settled reading say nothing about τ.
    expect(timeConstantFromRows([{ t: 0, frac: 1 }, { t: 60, frac: 0 }], (r) => Number(r.frac))).toBeNaN();
  });
});

describe('lens table', () => {
  // The table's f column uses magnitudes: 1/v − 1/u = 1/f with u = −|u| gives
  // f = |u|v/(|u| + v). It once negated u first — the mirror formula.
  const rowsFor = (convex: boolean, f: number) => {
    const spec = lensNotebook({ convex, meta: convex ? convexMeta : concaveMeta })({
      params: { u: 30, f, height: 1.5 },
      rows: []
    }) as NotebookSpec;
    return [20, 30, 45].map((u) => {
      const v = lensImage(u / 100, f / 100).imageDistance * 100;
      return { spec, row: spec.derive!({ u, v, m: 0, hi: 0, f: 0 }) };
    });
  };

  it.each([
    [true, 15],
    [false, -15]
  ])('recovers the focal length (convex %s)', (convex, f) => {
    const out = rowsFor(convex, f);
    for (const { row } of out) expect(Number(row.f)).toBeCloseTo(f, 9);
    const { spec } = out[0];
    expect(spec.comparison!.fromRows!(out.map((o) => o.row))).toBeCloseTo(Math.abs(f), 9);
  });
});

describe('charge-to-mass', () => {
  it('starts balanced: E/B is the speed from eV = ½mv², so e/m = E²/(2VB²)', () => {
    const d = chargeToMass.defaults;
    const V = Number(d.vAcc);
    const E = Number(d.eField) * 1000;
    const B = Number(d.bField) / 1000;
    const em = CONSTANTS.E_CHARGE / CONSTANTS.M_E;
    expect(E / B / Math.sqrt(2 * em * V)).toBeCloseTo(1, 2);
    expect((E * E) / (2 * V * B * B) / em).toBeCloseTo(1, 2);
  });
});
