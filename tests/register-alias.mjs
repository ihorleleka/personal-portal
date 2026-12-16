// Node cannot see the Vite/tsconfig alias, so map it here. Loaded with
// `node --import ./tests/register-alias.mjs` (see the "test" script).
import { registerHooks } from 'node:module';

const targets = {
  '@agent-bundler/core': new URL('../agent-bundler/src/core/index.ts', import.meta.url).href,
  '@http-load-testing/core': new URL('../http-load-testing/src/core/index.ts', import.meta.url).href,
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    const url = targets[specifier];
    if (url) return { url, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});
