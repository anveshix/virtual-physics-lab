/** Evenly spaced samples across [start, end], inclusive of both ends. */
export function linspace(start: number, end: number, count: number): number[] {
  if (count <= 1) return [start];
  const step = (end - start) / (count - 1);
  return Array.from({ length: count }, (_, i) => start + i * step);
}

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Trapezoidal integral of f over [a, b] with n panels. */
export function integrate(f: (x: number) => number, a: number, b: number, n = 400): number {
  if (n < 1) return 0;
  const h = (b - a) / n;
  let sum = (f(a) + f(b)) / 2;
  for (let i = 1; i < n; i += 1) sum += f(a + i * h);
  return sum * h;
}

/**
 * Bisection root finder. Returns NaN when the bracket does not straddle a root,
 * so callers never mistake a non-convergence for a real answer.
 */
export function bisect(
  f: (x: number) => number,
  lo: number,
  hi: number,
  tolerance = 1e-10,
  maxIterations = 200
): number {
  let a = lo;
  let b = hi;
  let fa = f(a);
  const fb = f(b);
  if (!Number.isFinite(fa) || !Number.isFinite(fb) || fa * fb > 0) return Number.NaN;
  for (let i = 0; i < maxIterations && (b - a) / 2 > tolerance; i += 1) {
    const mid = (a + b) / 2;
    const fm = f(mid);
    if (fm === 0) return mid;
    if (fa * fm < 0) {
      b = mid;
    } else {
      a = mid;
      fa = fm;
    }
  }
  return (a + b) / 2;
}

/**
 * Least-squares fit y = m·x + c, with the coefficient of determination and the
 * standard errors of slope and intercept — what a practical file reports as
 * "m = 10.0 ± 0.1 Ω". The errors need a third point (n − 2 degrees of
 * freedom), so they are NaN for two points. Checked against simple-statistics.
 */
export function linearFit(points: { x: number; y: number }[]): {
  slope: number;
  intercept: number;
  r2: number;
  slopeErr: number;
  interceptErr: number;
} {
  const fail = { slope: NaN, intercept: NaN, r2: NaN, slopeErr: NaN, interceptErr: NaN };
  const n = points.length;
  if (n < 2) return fail;
  // Centred sums: the textbook n·Σxy − Σx·Σy form cancels catastrophically for
  // readings like λ = 400…700 nm stored in metres.
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of points) {
    sxx += (p.x - mx) ** 2;
    sxy += (p.x - mx) * (p.y - my);
    syy += (p.y - my) ** 2;
  }
  if (!(sxx > 0) || !Number.isFinite(sxx)) return fail;
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const ssRes = Math.max(0, syy - slope * sxy);
  const s2 = n > 2 ? ssRes / (n - 2) : NaN;
  return {
    slope,
    intercept,
    r2: syy === 0 ? 1 : 1 - ssRes / syy,
    slopeErr: Math.sqrt(s2 / sxx),
    interceptErr: Math.sqrt(s2 * (1 / n + (mx * mx) / sxx))
  };
}
