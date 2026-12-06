/**
 * The desktop storage names a temp file with `process.pid`, and the AI client
 * stops a slow request with `AbortSignal.timeout`. Both exist on Node.
 * Fill them in when a phone runtime does not have them yet.
 */

const runtime = globalThis as unknown as {
  process?: { pid?: number; env?: { NODE_ENV?: string } };
  AbortSignal?: { timeout?: (ms: number) => AbortSignal };
};

if (!runtime.process) runtime.process = { pid: 1, env: { NODE_ENV: 'production' } };
else if (typeof runtime.process.pid !== 'number') runtime.process.pid = 1;

const signalCtor = runtime.AbortSignal;
if (signalCtor && typeof signalCtor.timeout !== 'function') {
  try {
    signalCtor.timeout = (ms: number) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), ms);
      return controller.signal;
    };
  } catch {
    /* this runtime already provides a timeout helper */
  }
}
