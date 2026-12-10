import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeLink, decodeLink, LINK_VERSION, LINK_WARN_CHARS } from '../src/forge/link.ts';

const BUNDLE = '# bundle\nname: demo\nversion: 1.0.0\ndependencies:\n  apm:\n    - a/b\n';

test('constants', () => {
  assert.equal(LINK_VERSION, '1');
  assert.equal(LINK_WARN_CHARS, 8000);
});

test('round-trips a bundle string, with or without leading #', async () => {
  const frag = await encodeLink(BUNDLE);
  assert.deepEqual(await decodeLink(`#${frag}`), { ok: true, text: BUNDLE });
  assert.deepEqual(await decodeLink(frag), { ok: true, text: BUNDLE });
});

test('payload is base64url without padding', async () => {
  assert.match(await encodeLink(BUNDLE), /^b=1\.[A-Za-z0-9_-]+$/);
});

test('unknown version reports version', async () => {
  assert.deepEqual(await decodeLink('#b=2.xxx'), { ok: false, error: 'version' });
});

test('missing or foreign fragment reports none', async () => {
  assert.deepEqual(await decodeLink('#foo'), { ok: false, error: 'none' });
  assert.deepEqual(await decodeLink(''), { ok: false, error: 'none' });
  assert.deepEqual(await decodeLink('#'), { ok: false, error: 'none' });
});

test('truncated payload reports damaged instead of throwing', async () => {
  const frag = await encodeLink(BUNDLE.repeat(20));
  assert.deepEqual(await decodeLink(`#${frag.slice(0, -10)}`), { ok: false, error: 'damaged' });
});

test('garbage payloads report damaged', async () => {
  assert.deepEqual(await decodeLink('#b=1.'), { ok: false, error: 'damaged' });
  assert.deepEqual(await decodeLink('#b=1.!!!!'), { ok: false, error: 'damaged' });
  assert.deepEqual(await decodeLink('#b=1.AAAA'), { ok: false, error: 'damaged' });
});

test('non-ASCII text round-trips exactly', async () => {
  const text = 'name: Сервіс 🚀\n# коментар\n';
  assert.deepEqual(await decodeLink(`#${await encodeLink(text)}`), { ok: true, text });
});
