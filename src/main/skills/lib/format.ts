/** Compact, stable number formatting for calculator and conversion replies. */
export function formatQuantity(value: number): string {
  if (Object.is(value, -0) || value === 0) return '0';
  if (!Number.isFinite(value)) return 'not a finite number';
  const abs = Math.abs(value);
  if (abs >= 1e12 || abs < 1e-7) return value.toExponential(4);
  const precise = Number(value.toPrecision(8));
  return String(precise);
}
