// Node cannot see the Vite/tsconfig alias, so map it here. Loaded with
// `node --import ./tests/register-alias.mjs` (see the "test" script).
import { registerHooks } from 'node:module';

const target = new URL('../agent-bundler/src/core/index.ts', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@agent-bundler/core') return { url: target, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
