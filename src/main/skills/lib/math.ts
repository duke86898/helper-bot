import { formatQuantity } from './format';

export class MathParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MathParseError';
  }
}

const FUNCTIONS = new Set(['sqrt', 'abs', 'round', 'floor', 'ceil', 'sin', 'cos', 'tan', 'log', 'ln']);
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E, tau: Math.PI * 2 };

type Tok =
  | { t: 'num'; v: number }
  | { t: 'id'; v: string }
  | { t: 'op'; v: '+' | '-' | '*' | '/' | '%' | '^' }
  | { t: 'lp' }
  | { t: 'rp' };

const MAX_DEPTH = 32;

export function looksLikeMath(input: string): boolean {
  const text = input.trim();
  if (!text || text.length > 500 || !/\d/.test(text)) return false;
  const compact = text.replace(/\s+/g, '');
  return /^(?:\d+\.?\d*|\.\d+|pi|e|tau|sqrt|abs|round|floor|ceil|sin|cos|tan|log|ln|[+\-*/%^()])+$/i.test(compact);
}

export function normalizeMathInput(input: string): string {
  return input
    .trim()
    .replace(/[?？]\s*$/u, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/(?<=\d),(?=\d{3}\b)/g, '');
}

/** Pull a math expression out of a command, or return null when this isn't arithmetic. */
export function extractExpression(input: string): string | null {
  const text = normalizeMathInput(input).trim();
  const percentOf = text.match(/^(-?\d+(?:\.\d+)?)\s*%\s+of\s+(.+)$/i);
  if (percentOf?.[1] && percentOf[2] && looksLikeMath(percentOf[2])) {
    return `${percentOf[1]}/100*(${percentOf[2]})`;
  }
  let candidate = text;
  const prefix = candidate.match(/^(?:calc(?:ulate)?|compute|evaluate)\s*[:=]?\s*([\s\S*]+)$/i);
  if (prefix?.[1]) candidate = prefix[1].trim();
  else if (candidate.startsWith('=')) candidate = candidate.slice(1).trim();
  else {
    const what = candidate.match(/^what(?:'s| is)\s+([\s\S]+)$/i) ?? candidate.match(/^whats\s+([\s\S]+)$/i);
    if (what?.[1]) candidate = what[1].trim();
  }
  return looksLikeMath(candidate) ? candidate : null;
}

export function evaluateMath(source: string): number {
  if (source.length > 500) throw new MathParseError('That expression is too long.');
  const parser = new Parser(tokenize(source));
  const value = parser.parseExpr();
  if (parser.peek()) throw new MathParseError('Unexpected extra input.');
  if (!Number.isFinite(value)) throw new MathParseError('That did not produce a finite number.');
  return value;
}

export function formatMath(value: number): string {
  return formatQuantity(value);
}

function tokenize(source: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === undefined) break;
    if (ch === ' ' || ch === '\t' || ch === '\n') {
      i += 1;
      continue;
    }
    if (ch === '*' && source[i + 1] === '*') {
      out.push({ t: 'op', v: '^' });
      i += 2;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '^') {
      out.push({ t: 'op', v: ch });
      i += 1;
      continue;
    }
    if (ch === '(') {
      out.push({ t: 'lp' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      out.push({ t: 'rp' });
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let raw = '';
      while (i < source.length && source[i] !== undefined && /[0-9.]/.test(source[i]!)) {
        raw += source[i];
        i += 1;
      }
      const expMark = source[i];
      const expNext = source[i + 1];
      if ((expMark === 'e' || expMark === 'E') && expNext !== undefined && /[0-9+-]/.test(expNext)) {
        raw += expMark;
        i += 1;
        if (source[i] === '+' || source[i] === '-') {
          raw += source[i];
          i += 1;
        }
        const expStart = i;
        while (i < source.length && source[i] !== undefined && /[0-9]/.test(source[i]!)) {
          raw += source[i];
          i += 1;
        }
        if (i === expStart) throw new MathParseError('Bad exponent.');
      }
      if (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) throw new MathParseError(`Bad number "${raw}".`);
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new MathParseError(`Bad number "${raw}".`);
      out.push({ t: 'num', v: value });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let raw = '';
      while (i < source.length && source[i] !== undefined && /[a-zA-Z]/.test(source[i]!)) {
        raw += source[i];
        i += 1;
      }
      out.push({ t: 'id', v: raw.toLowerCase() });
      continue;
    }
    throw new MathParseError(`Unexpected character "${ch}".`);
  }
  return out;
}

class Parser {
  private index = 0;
  private depth = 0;

  constructor(private readonly tokens: Tok[]) {}

  peek(): Tok | undefined {
    return this.tokens[this.index];
  }

  parseExpr(): number {
    let value = this.parseTerm();
    for (;;) {
      const next = this.peek();
      if (next?.t !== 'op' || (next.v !== '+' && next.v !== '-')) break;
      this.index += 1;
      const right = this.parseTerm();
      value = next.v === '+' ? value + right : value - right;
    }
    return value;
  }

  private parseTerm(): number {
    let value = this.parseFactor();
    for (;;) {
      const next = this.peek();
      if (next?.t !== 'op' || (next.v !== '*' && next.v !== '/' && next.v !== '%')) break;
      this.index += 1;
      const right = this.parseFactor();
      if ((next.v === '/' || next.v === '%') && right === 0) throw new MathParseError("Can't divide by zero.");
      if (next.v === '*') value *= right;
      else if (next.v === '/') value /= right;
      else value %= right;
    }
    return value;
  }

  private parseFactor(): number {
    const base = this.parseUnary();
    const next = this.peek();
    if (next?.t === 'op' && next.v === '^') {
      this.index += 1;
      return base ** this.parseFactor();
    }
    return base;
  }

  private parseUnary(): number {
    const next = this.peek();
    if (next?.t === 'op' && next.v === '-') {
      this.index += 1;
      return -this.parseUnary();
    }
    if (next?.t === 'op' && next.v === '+') {
      this.index += 1;
      return this.parseUnary();
    }
    return this.parsePrimary();
  }

  private parsePrimary(): number {
    if (this.depth > MAX_DEPTH) throw new MathParseError('That expression is nested too deeply.');
    const token = this.peek();
    if (!token) throw new MathParseError('Expression ended early.');
    if (token.t === 'num') {
      this.index += 1;
      return this.maybePercent(token.v);
    }
    if (token.t === 'id') {
      this.index += 1;
      const func = this.peek();
      if (func?.t === 'lp') {
        if (!FUNCTIONS.has(token.v)) throw new MathParseError(`Unknown function "${token.v}".`);
        this.index += 1;
        this.depth += 1;
        const arg = this.parseExpr();
        this.depth -= 1;
        const close = this.peek();
        if (close?.t !== 'rp') throw new MathParseError('Missing ")".');
        this.index += 1;
        return this.maybePercent(applyFunction(token.v, arg));
      }
      const constant = CONSTANTS[token.v];
      if (constant === undefined) throw new MathParseError(`Unknown name "${token.v}".`);
      return this.maybePercent(constant);
    }
    if (token.t === 'lp') {
      this.index += 1;
      this.depth += 1;
      const value = this.parseExpr();
      this.depth -= 1;
      const close = this.peek();
      if (close?.t !== 'rp') throw new MathParseError('Missing ")".');
      this.index += 1;
      return this.maybePercent(value);
    }
    throw new MathParseError('Expected a number.');
  }

  /** Postfix percent (50% = 0.5). A `%` followed by another value stays a modulo operator. */
  private maybePercent(value: number): number {
    const mark = this.peek();
    if (mark?.t !== 'op' || mark.v !== '%') return value;
    const after = this.tokens[this.index + 1];
    const followedByValue = after !== undefined && (after.t === 'num' || after.t === 'id' || after.t === 'lp');
    if (followedByValue) return value;
    this.index += 1;
    return value / 100;
  }
}

function applyFunction(name: string, arg: number): number {
  switch (name) {
    case 'sqrt':
      if (arg < 0) throw new MathParseError("Can't take the square root of a negative number.");
      return Math.sqrt(arg);
    case 'abs':
      return Math.abs(arg);
    case 'round':
      return Math.round(arg);
    case 'floor':
      return Math.floor(arg);
    case 'ceil':
      return Math.ceil(arg);
    case 'sin':
      return Math.sin(arg);
    case 'cos':
      return Math.cos(arg);
    case 'tan':
      return Math.tan(arg);
    case 'log':
      if (arg <= 0) throw new MathParseError('log needs a positive number.');
      return Math.log10(arg);
    case 'ln':
      if (arg <= 0) throw new MathParseError('ln needs a positive number.');
      return Math.log(arg);
    default:
      throw new MathParseError(`Unknown function "${name}".`);
  }
}
