/** Mean of `values`, or null when there are none. */
export function mean(values: readonly number[]) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

/** Middle value of `values` (the mean of the middle two for an even count), or null when there are none. */
export function median(values: readonly number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Share of `items` that pass `test`, 0–1; null when there are none. */
export function rate<T>(items: readonly T[], test: (item: T) => boolean) {
  return items.length ? items.filter(test).length / items.length : null;
}

/** Standard normal cumulative distribution, accurate to about 1e-7. */
export function normalCdf(z: number) {
  // Abramowitz & Stegun 7.1.26, applied to erf(|z| / √2).
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}
