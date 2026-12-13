import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  loadIndex, saveIndex, loadEntry, saveEntry, removeEntry, entryIds,
  loadLegacyDraft, clearLegacyDraft, loadOs, saveOs,
} from '../src/scripts/forge/storage.ts';

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const setStorage = (value) =>
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true, writable: true });

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original);
  else delete globalThis.localStorage;
});

const memory = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    _m: m,
  };
};

const touchAll = () => {
  assert.equal(loadIndex(), null);
  assert.equal(loadEntry('a'), null);
  assert.equal(loadLegacyDraft(), null);
  assert.deepEqual(entryIds(), []);
  assert.equal(loadOs(), null);
  assert.doesNotThrow(() => saveIndex({ active: null, items: [] }));
  assert.doesNotThrow(() => saveEntry('a', { yaml: 'x' }));
  assert.doesNotThrow(() => removeEntry('a'));
  assert.doesNotThrow(() => clearLegacyDraft());
  assert.doesNotThrow(() => saveOs('mac'));
};

test('storage: no localStorage at all', () => {
  setStorage(undefined);
  touchAll();
});

test('storage: every method throws (private mode, quota, disabled)', () => {
  const boom = () => { throw new Error('denied'); };
  setStorage({ getItem: boom, setItem: boom, removeItem: boom, key: boom, get length() { throw new Error('denied'); } });
  touchAll();
});

test('storage: localStorage getter itself throws', () => {
  Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('SecurityError'); }, configurable: true });
  touchAll();
});

test('storage: index and entry round-trip under forge:library and forge:bundle:<id>', () => {
  const s = memory();
  setStorage(s);
  const index = { active: 'a', items: [{ id: 'a', name: 'My bundle', updated: 5 }] };
  const entry = { yaml: 'name: a\n', text: { repo: 1, text: 'x: [' } };
  saveIndex(index);
  saveEntry('a', entry);
  assert.deepEqual(JSON.parse(s._m.get('forge:library')), index);
  assert.deepEqual(JSON.parse(s._m.get('forge:bundle:a')), entry);
  assert.deepEqual(loadIndex(), index);
  assert.deepEqual(loadEntry('a'), entry);
  removeEntry('a');
  assert.equal(s._m.has('forge:bundle:a'), false);
  assert.equal(loadEntry('a'), null);
});

test('storage: malformed JSON or wrong shape reads as null', () => {
  const s = memory();
  setStorage(s);
  for (const bad of ['{', '{"active":1,"items":[]}', '{"active":null}', 'null', '[]']) {
    s.setItem('forge:library', bad);
    assert.equal(loadIndex(), null, bad);
  }
  for (const bad of ['{', '{"yaml":5}', 'null', '[]']) {
    s.setItem('forge:bundle:a', bad);
    assert.equal(loadEntry('a'), null, bad);
  }
  // a bad text slot is dropped; the entry itself survives
  s.setItem('forge:bundle:a', '{"yaml":"y","text":{"repo":-1,"text":"x"}}');
  assert.deepEqual(loadEntry('a'), { yaml: 'y' });
  // malformed index rows are dropped; the good ones stay
  s.setItem('forge:library', '{"active":"a","items":[{"id":"a","name":"A","updated":1},{"id":2},"x"]}');
  assert.deepEqual(loadIndex(), { active: 'a', items: [{ id: 'a', name: 'A', updated: 1 }] });
});

test('storage: entryIds lists only forge:bundle: keys', () => {
  const s = memory();
  setStorage(s);
  s.setItem('forge:os', 'mac');
  s.setItem('forge:library', '{}');
  s.setItem('other', 'x');
  saveEntry('a', { yaml: 'x' });
  saveEntry('b', { yaml: 'y' });
  assert.deepEqual(entryIds().sort(), ['a', 'b']);
});

test('storage: legacy draft is read from forge:draft and forge:draft-text, then cleared', () => {
  const s = memory();
  setStorage(s);
  s.setItem('forge:draft-text', JSON.stringify({ repo: 1, text: 'x: [' }));
  assert.equal(loadLegacyDraft(), null, 'draft-text alone is not a draft');
  s.setItem('forge:draft', 'name: a\n');
  assert.deepEqual(loadLegacyDraft(), { yaml: 'name: a\n', text: { repo: 1, text: 'x: [' } });
  clearLegacyDraft();
  assert.equal(s._m.has('forge:draft'), false);
  assert.equal(s._m.has('forge:draft-text'), false);
  s.setItem('forge:draft', 'name: b\n');
  assert.deepEqual(loadLegacyDraft(), { yaml: 'name: b\n' });
});

test('storage: os round-trips and an unknown value reads as null', () => {
  const s = memory();
  setStorage(s);
  saveOs('windows');
  assert.equal(s._m.get('forge:os'), 'windows');
  assert.equal(loadOs(), 'windows');
  s.setItem('forge:os', 'beos');
  assert.equal(loadOs(), null);
});
