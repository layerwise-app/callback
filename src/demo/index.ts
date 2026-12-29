import type { Demo } from './engine';

let ready: Promise<Demo> | undefined;

/** Loads the demo only in a browser that asks for it. The server never has it. */
export function getDemo(): Promise<Demo> {
  if (import.meta.env.SSR) return Promise.reject(new Error('The demo runs in the browser.'));
  ready ??= import('./engine').then((m) => m.demo);
  ready.catch(() => (ready = undefined));
  return ready;
}
