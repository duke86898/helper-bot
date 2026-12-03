import { formatQuantity } from './format';

type Category = 'length' | 'mass' | 'volume' | 'time' | 'data' | 'speed' | 'temperature';

interface Unit {
  id: string;
  category: Category;
  /** Multiply a quantity by this to get the category's base unit. Unused for temperature. */
  toBase: number;
  display: string;
  aliases: readonly string[];
}

const UNITS: readonly Unit[] = [
  { id: 'mm', category: 'length', toBase: 0.001, display: 'mm', aliases: ['mm', 'millimeter', 'millimeters', 'millimetre', 'millimetres'] },
  { id: 'cm', category: 'length', toBase: 0.01, display: 'cm', aliases: ['cm', 'centimeter', 'centimeters', 'centimetre', 'centimetres'] },
  { id: 'm', category: 'length', toBase: 1, display: 'm', aliases: ['m', 'meter', 'meters', 'metre', 'metres'] },
  { id: 'km', category: 'length', toBase: 1000, display: 'km', aliases: ['km', 'kilometer', 'kilometers', 'kilometre', 'kilometres'] },
  { id: 'in', category: 'length', toBase: 0.0254, display: 'in', aliases: ['in', 'inch', 'inches'] },
  { id: 'ft', category: 'length', toBase: 0.3048, display: 'ft', aliases: ['ft', 'foot', 'feet'] },
  { id: 'yd', category: 'length', toBase: 0.9144, display: 'yd', aliases: ['yd', 'yard', 'yards'] },
  { id: 'mi', category: 'length', toBase: 1609.344, display: 'mi', aliases: ['mi', 'mile', 'miles'] },
  { id: 'nmi', category: 'length', toBase: 1852, display: 'nmi', aliases: ['nmi', 'nauticalmile', 'nauticalmiles'] },

  { id: 'mg', category: 'mass', toBase: 1e-6, display: 'mg', aliases: ['mg', 'milligram', 'milligrams'] },
  { id: 'g', category: 'mass', toBase: 0.001, display: 'g', aliases: ['g', 'gram', 'grams'] },
  { id: 'kg', category: 'mass', toBase: 1, display: 'kg', aliases: ['kg', 'kilogram', 'kilograms'] },
  { id: 'oz', category: 'mass', toBase: 0.028349523125, display: 'oz', aliases: ['oz', 'ounce', 'ounces'] },
  { id: 'lb', category: 'mass', toBase: 0.45359237, display: 'lb', aliases: ['lb', 'lbs', 'pound', 'pounds'] },
  { id: 't', category: 'mass', toBase: 1000, display: 't', aliases: ['t', 'tonne', 'tonnes', 'metricton', 'metrictons'] },

  { id: 'ml', category: 'volume', toBase: 0.001, display: 'ml', aliases: ['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'] },
  { id: 'l', category: 'volume', toBase: 1, display: 'l', aliases: ['l', 'liter', 'liters', 'litre', 'litres'] },
  { id: 'tsp', category: 'volume', toBase: 0.00492892159375, display: 'tsp', aliases: ['tsp', 'teaspoon', 'teaspoons'] },
  { id: 'tbsp', category: 'volume', toBase: 0.01478676478125, display: 'tbsp', aliases: ['tbsp', 'tablespoon', 'tablespoons'] },
  { id: 'cup', category: 'volume', toBase: 0.2365882365, display: 'cup', aliases: ['cup', 'cups'] },
  { id: 'floz', category: 'volume', toBase: 0.0295735295625, display: 'fl oz', aliases: ['floz', 'floz.', 'fluidounce', 'fluidounces'] },
  { id: 'pt', category: 'volume', toBase: 0.473176473, display: 'pt', aliases: ['pt', 'pint', 'pints'] },
  { id: 'qt', category: 'volume', toBase: 0.946352946, display: 'qt', aliases: ['qt', 'quart', 'quarts'] },
  { id: 'gal', category: 'volume', toBase: 3.785411784, display: 'gal', aliases: ['gal', 'gallon', 'gallons'] },

  { id: 'ms', category: 'time', toBase: 0.001, display: 'ms', aliases: ['ms', 'millisecond', 'milliseconds'] },
  { id: 's', category: 'time', toBase: 1, display: 's', aliases: ['s', 'sec', 'secs', 'second', 'seconds'] },
  { id: 'min', category: 'time', toBase: 60, display: 'min', aliases: ['min', 'mins', 'minute', 'minutes'] },
  { id: 'h', category: 'time', toBase: 3600, display: 'h', aliases: ['h', 'hr', 'hrs', 'hour', 'hours'] },
  { id: 'day', category: 'time', toBase: 86400, display: 'day', aliases: ['day', 'days'] },
  { id: 'week', category: 'time', toBase: 604800, display: 'week', aliases: ['week', 'weeks'] },

  { id: 'b', category: 'data', toBase: 1, display: 'B', aliases: ['b', 'byte', 'bytes'] },
  { id: 'kb', category: 'data', toBase: 1000, display: 'KB', aliases: ['kb', 'kilobyte', 'kilobytes'] },
  { id: 'mb', category: 'data', toBase: 1e6, display: 'MB', aliases: ['mb', 'megabyte', 'megabytes'] },
  { id: 'gb', category: 'data', toBase: 1e9, display: 'GB', aliases: ['gb', 'gigabyte', 'gigabytes'] },
  { id: 'tb', category: 'data', toBase: 1e12, display: 'TB', aliases: ['tb', 'terabyte', 'terabytes'] },
  { id: 'kib', category: 'data', toBase: 1024, display: 'KiB', aliases: ['kib', 'kibibyte', 'kibibytes'] },
  { id: 'mib', category: 'data', toBase: 1024 ** 2, display: 'MiB', aliases: ['mib', 'mebibyte', 'mebibytes'] },
  { id: 'gib', category: 'data', toBase: 1024 ** 3, display: 'GiB', aliases: ['gib', 'gibibyte', 'gibibytes'] },
  { id: 'tib', category: 'data', toBase: 1024 ** 4, display: 'TiB', aliases: ['tib', 'tebibyte', 'tebibytes'] },

  { id: 'mps', category: 'speed', toBase: 1, display: 'm/s', aliases: ['m/s', 'mps', 'meterpersecond', 'meterspersecond'] },
  { id: 'kmh', category: 'speed', toBase: 1 / 3.6, display: 'km/h', aliases: ['km/h', 'kmh', 'kph', 'kilometerperhour', 'kilometersperhour'] },
  { id: 'mph', category: 'speed', toBase: 0.44704, display: 'mph', aliases: ['mph', 'mileperhour', 'milesperhour'] },
  { id: 'kn', category: 'speed', toBase: 0.514444, display: 'kn', aliases: ['kn', 'kt', 'knot', 'knots'] },

  { id: 'c', category: 'temperature', toBase: 0, display: '°C', aliases: ['c', 'celsius', 'centigrade'] },
  { id: 'f', category: 'temperature', toBase: 0, display: '°F', aliases: ['f', 'fahrenheit'] },
  { id: 'k', category: 'temperature', toBase: 0, display: 'K', aliases: ['k', 'kelvin'] },
];

const ALIAS = new Map<string, Unit>();
for (const unit of UNITS) {
  for (const alias of unit.aliases) ALIAS.set(alias, unit);
}

export function normalizeUnitName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/°/g, '')
    .replace(/\s+/g, '')
    .replace(/_/g, '');
}

export function lookupUnit(raw: string): Unit | undefined {
  return ALIAS.get(normalizeUnitName(raw));
}

export interface ConversionQuery {
  value: number;
  from: string;
  to: string;
}

/** `10 km to miles`, `convert 32 f to c`, `2 fl oz in ml`. Null when it isn't a conversion. */
export function parseConversionQuery(input: string): ConversionQuery | null {
  let text = input.trim().replace(/[?？]\s*$/u, '').trim();
  text = text.replace(/^convert\s+/i, '');
  const match = text.match(/^(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*(.+?)\s+(?:to|into|in)\s+(.+)$/i);
  if (!match?.[1] || !match[2] || !match[3]) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  const from = match[2].trim();
  const to = match[3].trim();
  if (!lookupUnit(from) || !lookupUnit(to)) return null;
  return { value, from, to };
}

export function convertUnits(value: number, fromRaw: string, toRaw: string): { text: string } {
  const from = lookupUnit(fromRaw);
  const to = lookupUnit(toRaw);
  if (!from || !to) throw new Error(`I don't know how to convert ${fromRaw} to ${toRaw}.`);
  if (from.category !== to.category) {
    throw new Error(`Can't convert ${from.display} (${from.category}) to ${to.display} (${to.category}).`);
  }
  const result = from.category === 'temperature' ? convertTemperature(value, from.id, to.id) : (value * from.toBase) / to.toBase;
  return { text: `${formatQuantity(value)} ${from.display} = ${formatQuantity(result)} ${to.display}` };
}

function convertTemperature(value: number, from: string, to: string): number {
  const kelvin = toKelvin(value, from);
  if (kelvin < 0) throw new Error('That temperature is below absolute zero.');
  const out = fromKelvin(kelvin, to);
  if (to === 'k' && out < 0) throw new Error('That temperature is below absolute zero.');
  return out;
}

function toKelvin(value: number, unit: string): number {
  if (unit === 'c') return value + 273.15;
  if (unit === 'f') return ((value - 32) * 5) / 9 + 273.15;
  if (unit === 'k') return value;
  throw new Error('Unknown temperature unit.');
}

function fromKelvin(kelvin: number, unit: string): number {
  if (unit === 'c') return kelvin - 273.15;
  if (unit === 'f') return ((kelvin - 273.15) * 9) / 5 + 32;
  if (unit === 'k') return kelvin;
  throw new Error('Unknown temperature unit.');
}
