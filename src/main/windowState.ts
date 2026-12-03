export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const DEFAULT_WIDGET_SIZE = { width: 400, height: 640 } as const;

/** Drop saved bounds that are missing, non-finite, or an unreasonable size. */
export function sanitizeBounds(raw: unknown): WindowBounds | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const width = finite(record.width, 340, 3000);
  const height = finite(record.height, 420, 2000);
  const x = finite(record.x, -8000, 16000);
  const y = finite(record.y, -8000, 16000);
  if (width === undefined || height === undefined || x === undefined || y === undefined) return null;
  return { x, y, width, height };
}

function finite(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  if (value < min || value > max) return undefined;
  return Math.round(value);
}
