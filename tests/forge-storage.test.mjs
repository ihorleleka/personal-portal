import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { loadDraft, saveDraft, loadOs, saveOs } from '../src/scripts/forge/storage.ts';

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const setStorage = (value) =>
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true, writable: true });

afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original);
  else delete globalThis.localStorage;
});

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
};

test('storage: no localStorage at all', () => {
  setStorage(undefined);
  assert.equal(loadDraft(), null);
  assert.doesNotThrow(() => saveDraft('x'));
  assert.equal(loadOs(), null);
  assert.doesNotThrow(() => saveOs('mac'));
});

test('storage: every method throws (private mode, quota, disabled)', () => {
  const boom = () => { throw new Error('denied'); };
  setStorage({ getItem: boom, setItem: boom, removeItem: boom });
  assert.equal(loadDraft(), null);
  assert.doesNotThrow(() => saveDraft('x'));
  assert.equal(loadOs(), null);
  assert.doesNotThrow(() => saveOs('linux'));
});

test('storage: localStorage getter itself throws', () => {
  Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('SecurityError'); }, configurable: true });
  assert.equal(loadDraft(), null);
  assert.doesNotThrow(() => saveDraft('x'));
  assert.equal(loadOs(), null);
});

test('storage: round-trips under forge:draft and forge:os', () => {
  const s = memory();
  setStorage(s);
  saveDraft('name: a\n');
  saveOs('windows');
  assert.equal(s._m.get('forge:draft'), 'name: a\n');
  assert.equal(s._m.get('forge:os'), 'windows');
  assert.equal(loadDraft(), 'name: a\n');
  assert.equal(loadOs(), 'windows');
});

test('storage: unknown os value reads as null', () => {
  const s = memory();
  s.setItem('forge:os', 'beos');
  setStorage(s);
  assert.equal(loadOs(), null);
});
