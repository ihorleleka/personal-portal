import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeQr } from '../src/forge/qr.ts';

test('makeQr draws a square code with a quiet zone and refuses what cannot fit', () => {
  const q = makeQr('https://ihorleleka.dev/forge/#b=1.abc');
  assert.ok(q);
  assert.ok(q.size >= 21 + 8 && q.path.startsWith('M'));
  assert.equal(makeQr('x'.repeat(3000)), null);
});
