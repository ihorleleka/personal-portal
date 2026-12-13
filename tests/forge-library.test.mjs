import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { assembleBundle, newBundle } from '@agent-bundler/core';
import { loadEntry, loadIndex } from '../src/scripts/forge/storage.ts';
import {
  loadLibrary, uniqueName, createBundle, renameBundle, duplicateBundle, deleteBundle,
  switchBundle, saveActive, readActive, linkKey, findSaved, findRelated, addLink, replaceBundle,
} from '../src/scripts/forge/library.ts';

const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const setStorage = (value) =>
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true, writable: true });
afterEach(() => {
  if (original) Object.defineProperty(globalThis, 'localStorage', original);
  else delete globalThis.localStorage;
});

const memory = (failSet = () => false) => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (failSet(k)) throw new Error('quota'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
    _m: m,
  };
};
const EMPTY = assembleBundle(newBundle());
const names = (lib) => lib.items.map((i) => i.name);
const entryKeys = (s) => [...s._m.keys()].filter((k) => k.startsWith('forge:bundle:'));

test('loadLibrary: empty storage yields one "My bundle" holding the empty bundle, active', () => {
  const s = memory();
  setStorage(s);
  const lib = loadLibrary();
  assert.deepEqual(names(lib), ['My bundle']);
  assert.equal(lib.active, lib.items[0].id);
  assert.equal(readActive(lib).yaml, EMPTY);
  assert.equal(entryKeys(s).length, 1);
});

test('loadLibrary: migrates the legacy draft and its unparsed text, removes the old keys', () => {
  const s = memory();
  s.setItem('forge:draft', 'name: old\n');
  s.setItem('forge:draft-text', JSON.stringify({ repo: 0, text: 'x: [' }));
  setStorage(s);
  const lib = loadLibrary();
  assert.deepEqual(names(lib), ['My bundle']);
  assert.deepEqual(readActive(lib), { yaml: 'name: old\n', text: { repo: 0, text: 'x: [' } });
  assert.equal(s._m.has('forge:draft'), false);
  assert.equal(s._m.has('forge:draft-text'), false);
});

test('loadLibrary: never migrates over an existing library, and a second load changes nothing', () => {
  const s = memory();
  setStorage(s);
  const first = loadLibrary();
  saveActive(first, { yaml: 'name: mine\n' });
  s.setItem('forge:draft', 'name: stale\n');
  const lib = loadLibrary();
  assert.equal(readActive(lib).yaml, 'name: mine\n');
  assert.equal(s._m.get('forge:draft'), 'name: stale\n', 'legacy keys are left alone');
  const before = JSON.stringify([...s._m]);
  loadLibrary();
  assert.equal(JSON.stringify([...s._m]), before);
});

test('loadLibrary: drops an index row with no data, adopts data with no row, survives a corrupt index', () => {
  const s = memory();
  setStorage(s);
  s.setItem('forge:library', JSON.stringify({ active: 'gone', items: [{ id: 'gone', name: 'Gone', updated: 1 }, { id: 'kept', name: 'Kept', updated: 2 }] }));
  s.setItem('forge:bundle:kept', JSON.stringify({ yaml: 'k' }));
  s.setItem('forge:bundle:orphan', JSON.stringify({ yaml: 'o' }));
  let lib = loadLibrary();
  assert.deepEqual(names(lib).sort(), ['Kept', 'Recovered bundle']);
  assert.equal(lib.active, 'kept', 'active pointing at a missing id falls back to the first item');
  s.setItem('forge:library', '{');
  lib = loadLibrary();
  assert.deepEqual(names(lib).sort(), ['Recovered bundle', 'Recovered bundle 2'], 'names live in the index, the bundles survive');
  assert.deepEqual(lib.items.map((i) => readActive({ ...lib, active: i.id }).yaml).sort(), ['k', 'o']);
});

test('createBundle: names are unique and the new bundle is active', () => {
  setStorage(memory());
  let lib = loadLibrary();
  let r = createBundle(lib, 'Shared bundle', { yaml: 'a' });
  r = createBundle(r.lib, 'Shared bundle', { yaml: 'b' });
  assert.deepEqual(names(r.lib), ['My bundle', 'Shared bundle', 'Shared bundle 2']);
  assert.equal(r.lib.active, r.id);
  assert.equal(readActive(r.lib).yaml, 'b');
  assert.equal(uniqueName(r.lib.items, '  '), 'Bundle');
});

test('renameBundle: empty or whitespace keeps the name; a taken name gets a suffix; its own name is unchanged', () => {
  setStorage(memory());
  const lib0 = loadLibrary();
  const { lib, id } = createBundle(lib0, 'Second', { yaml: 'b' });
  const first = lib.items[0].id;
  assert.equal(renameBundle(lib, id, '   ').items[1].name, 'Second');
  assert.equal(renameBundle(lib, id, 'Second').items[1].name, 'Second');
  assert.equal(renameBundle(lib, id, 'My bundle').items[1].name, 'My bundle 2');
  assert.equal(renameBundle(lib, first, ' Renamed ').items[0].name, 'Renamed');
});

test('duplicateBundle: copies yaml and text under "<name> copy", unique, active', () => {
  setStorage(memory());
  const lib0 = loadLibrary();
  const withText = saveActive(lib0, { yaml: 'y', text: { repo: 1, text: 't' } });
  const a = duplicateBundle(withText, withText.active);
  const b = duplicateBundle(a.lib, withText.active);
  assert.deepEqual(names(b.lib), ['My bundle', 'My bundle copy', 'My bundle copy 2']);
  assert.equal(b.lib.active, b.id);
  assert.deepEqual(readActive(b.lib), { yaml: 'y', text: { repo: 1, text: 't' } });
});

test('deleteBundle: moves active to a neighbour; deleting the last creates "My bundle"', () => {
  const s = memory();
  setStorage(s);
  const lib0 = loadLibrary();
  const { lib } = createBundle(lib0, 'Two', { yaml: 'two' });
  const gone = lib.active;
  const after = deleteBundle(lib, gone);
  assert.deepEqual(names(after), ['My bundle']);
  assert.equal(after.active, after.items[0].id);
  assert.equal(s._m.has(`forge:bundle:${gone}`), false);
  const fresh = deleteBundle(after, after.active);
  assert.deepEqual(names(fresh), ['My bundle']);
  assert.equal(readActive(fresh).yaml, EMPTY);
  assert.notEqual(fresh.active, after.active);
  assert.equal(entryKeys(s).length, 1);
});

test('saveActive: updates only the active entry and its updated time', () => {
  setStorage(memory());
  const lib0 = loadLibrary();
  const { lib } = createBundle(lib0, 'Two', { yaml: 'two' });
  const back = switchBundle(lib, lib0.active);
  const saved = saveActive(back, { yaml: 'changed' });
  assert.equal(readActive(saved).yaml, 'changed');
  assert.equal(readActive(switchBundle(saved, lib.active)).yaml, 'two');
  assert.ok(saved.items[0].updated >= lib0.items[0].updated);
  assert.equal(saved.items[1].updated, lib.items[1].updated);
});

test('library: with no localStorage every operation works in memory and none throws', () => {
  setStorage(undefined);
  let lib;
  assert.doesNotThrow(() => { lib = loadLibrary(); });
  const r = createBundle(lib, 'Two', { yaml: 'two' });
  const d = duplicateBundle(r.lib, r.id);
  const renamed = renameBundle(d.lib, d.id, 'Third');
  assert.equal(readActive(switchBundle(renamed, r.id)).yaml, 'two', 'kept in memory for the session');
  assert.doesNotThrow(() => deleteBundle(renamed, r.id));
});

test('library: a setItem that throws for one bundle key leaves the other entries and the index readable', () => {
  let failKey = '';
  const s = memory((k) => k === failKey);
  setStorage(s);
  const lib0 = loadLibrary();
  const good = saveActive(lib0, { yaml: 'good' });
  const bad = createBundle(good, 'Bad', { yaml: 'bad' });
  failKey = `forge:bundle:${bad.id}`;
  assert.doesNotThrow(() => saveActive(bad.lib, { yaml: 'does not fit' }));
  const again = loadLibrary();
  assert.deepEqual(names(again).sort(), ['Bad', 'My bundle']);
  assert.equal(readActive(switchBundle(again, lib0.active)).yaml, 'good');
  assert.equal(loadEntry(bad.id).yaml, 'bad', 'the failed save left the earlier one in storage');
});

test('library: with storage full, switching away and back keeps the newer in-memory edits', () => {
  let full = false;
  const s = memory((k) => full && k.startsWith('forge:bundle:'));
  setStorage(s);
  const lib0 = loadLibrary();
  const a = lib0.active;
  const { lib } = createBundle(lib0, 'Other', { yaml: 'other' });
  full = true;
  const edited = saveActive(switchBundle(lib, a), { yaml: 'edited while full' });
  assert.equal(readActive(switchBundle(switchBundle(edited, lib.active), a)).yaml, 'edited while full');
  assert.equal(readActive(duplicateBundle(edited, a).lib).yaml, 'edited while full');
});

test('loadLibrary: the legacy draft is kept when copying it into the library failed', () => {
  const s = memory((k) => k.startsWith('forge:bundle:'));
  s.setItem('forge:draft', 'name: old\n');
  setStorage(s);
  const lib = loadLibrary();
  assert.equal(readActive(lib).yaml, 'name: old\n', 'usable this session');
  assert.equal(s._m.get('forge:draft'), 'name: old\n', 'still there for the next visit');
});

test('library: a second tab does not overwrite the first tab\'s additions, renames or deletes', () => {
  const s = memory();
  setStorage(s);
  const tab1 = loadLibrary();
  const tab2 = loadLibrary();
  const made = createBundle(tab2, 'From a link', { yaml: 'x' }); // tab 2: Save to library
  const renamed = renameBundle(made.lib, tab2.active, 'Renamed in tab 2');
  const after = saveActive(tab1, { yaml: 'typed in tab 1' }); // tab 1 autosaves its stale list
  assert.deepEqual(names(after).sort(), ['From a link', 'Renamed in tab 2']);
  assert.deepEqual(loadIndex().items.map((i) => i.name).sort(), ['From a link', 'Renamed in tab 2']);
  assert.equal(loadEntry(tab1.active).yaml, 'typed in tab 1');
  // a bundle deleted in tab 2 is not brought back by tab 1 saving a different one
  const gone = deleteBundle(renamed, made.id);
  const kept = saveActive({ ...after, active: tab2.active }, { yaml: 'still tab 1' });
  assert.deepEqual(names(kept), ['Renamed in tab 2']);
  assert.equal(gone.items.length, 1);
});

test('linkKey: stable for the same link, different for different links, short', () => {
  const a = '#b=1.' + 'x'.repeat(50000);
  assert.equal(linkKey(a), linkKey(a));
  assert.notEqual(linkKey(a), linkKey(a + 'y'));
  assert.notEqual(linkKey('#b=1.abc'), linkKey('#b=1.abd'));
  assert.ok(linkKey(a).length <= 24);
});

test('findSaved: a link opens the saved bundle that holds exactly its content, and a stale one does not', () => {
  setStorage(memory());
  const lib0 = loadLibrary();
  const saved = createBundle(lib0, 'team-starter', { yaml: 'sample: yaml\n' }, linkKey('#b=1.sample'));
  assert.equal(findSaved(saved.lib, 'sample: yaml\n'), saved.id);
  const edited = saveActive(saved.lib, { yaml: 'edited: yaml\n' });
  assert.equal(findSaved(edited, 'edited: yaml\n'), saved.id, 'the updated link still points at the saved setup');
  assert.equal(findSaved(edited, 'sample: yaml\n'), null, 'the stale link no longer matches');
  assert.equal(findSaved(edited, 'nope'), null);
});

test('findRelated and addLink: a stale link is still tied to the setup it came from, and Share links are remembered', () => {
  setStorage(memory());
  const lib0 = loadLibrary();
  const saved = createBundle(lib0, 'team-starter', { yaml: 'a' }, linkKey('#b=1.first'));
  assert.equal(findRelated(saved.lib, linkKey('#b=1.first')), saved.id);
  assert.equal(findRelated(saved.lib, linkKey('#b=1.other')), null);
  const shared = addLink(saved.lib, saved.id, linkKey('#b=1.second'));
  assert.equal(findRelated(shared, linkKey('#b=1.second')), saved.id);
  assert.deepEqual(loadIndex().items.find((i) => i.id === saved.id).links, [linkKey('#b=1.first'), linkKey('#b=1.second')]);
  assert.deepEqual(addLink(shared, saved.id, linkKey('#b=1.second')).items.find((i) => i.id === saved.id).links.length, 2, 'no duplicates');
  const many = Array.from({ length: 40 }, (_, i) => `k${i}`).reduce((l, k) => addLink(l, saved.id, k), shared);
  assert.ok(many.items.find((i) => i.id === saved.id).links.length <= 20, 'the list stays small');
});

test('replaceBundle: overwrites the entry, keeps its name, remembers the link and makes it active', () => {
  setStorage(memory());
  const lib0 = loadLibrary();
  const saved = createBundle(lib0, 'team-starter', { yaml: 'new work' }, 'k1');
  const other = createBundle(saved.lib, 'Other', { yaml: 'o' });
  const replaced = replaceBundle(other.lib, saved.id, { yaml: 'older state' }, 'k2');
  assert.equal(replaced.active, saved.id);
  assert.equal(readActive(replaced).yaml, 'older state');
  assert.deepEqual(names(replaced), ['My bundle', 'team-starter', 'Other']);
  assert.equal(findRelated(replaced, 'k2'), saved.id);
});
