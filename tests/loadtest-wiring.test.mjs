import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseArgs, buildPlan } from '@http-load-testing/core';

test('submodule present and the core alias resolves', () => {
  assert.ok(existsSync('http-load-testing/src/core/index.ts'));
  assert.equal(buildPlan(parseArgs(['load', '--urls', 'https://a/'])).profile, 'load');
});

test('ensure-submodule checks both submodules; the Astro config aliases both cores', () => {
  const ensure = readFileSync('scripts/ensure-submodule.mjs', 'utf8');
  assert.match(ensure, /agent-bundler/);
  assert.match(ensure, /http-load-testing/);
  const astro = readFileSync('astro.config.mjs', 'utf8');
  assert.match(astro, /@agent-bundler\/core/);
  assert.match(astro, /@http-load-testing\/core/);
});
