// The saved bundles of the composer: an index plus one entry per bundle (see storage.ts).
// Functions take a Library and return a new one; none mutates its argument or throws on bad storage.
import { assembleBundle, newBundle } from '@agent-bundler/core';
import {
  entryIds, loadEntry, loadIndex, loadLegacyDraft, clearLegacyDraft, removeEntry, saveEntry, saveIndex,
} from './storage.ts';
import type { EntryData, LibraryIndex, LibraryItem } from './storage.ts';

export type { EntryData, LibraryItem };
export type Library = LibraryIndex;

const FIRST_NAME = 'My bundle';
const RECOVERED_NAME = 'Recovered bundle';

/** Entries written this session: storage can be unavailable or full, and switching bundles must still work. */
const session = new Map<string, EntryData>();

const emptyData = (): EntryData => ({ yaml: assembleBundle(newBundle()) });
/** This session's copy first: it is the newer one whenever storage refused a save. */
const entry = (id: string): EntryData | null => session.get(id) ?? loadEntry(id);

/**
 * The index as another tab may have left it, with this tab's own open bundle kept: every write starts from
 * here, so a tab saving its bundle never undoes the additions, renames or deletes made in another.
 */
function fresh(lib: Library): Library {
  const stored = loadIndex();
  if (!stored) return lib;
  const items = [...stored.items];
  const own = lib.items.find((i) => i.id === lib.active);
  if (own && !items.some((i) => i.id === own.id)) items.push(own);
  return { active: lib.active, items };
}

function writeEntry(id: string, data: EntryData): void {
  session.set(id, data);
  saveEntry(id, data);
}

export function uniqueName(items: LibraryItem[], base: string): string {
  const root = base.trim() || 'Bundle';
  const taken = new Set(items.map((i) => i.name));
  if (!taken.has(root)) return root;
  for (let n = 2; ; n++) if (!taken.has(`${root} ${n}`)) return `${root} ${n}`;
}

function add(base: Library, name: string, data: EntryData, link?: string): { lib: Library; id: string } {
  const lib = fresh(base);
  const id = crypto.randomUUID();
  writeEntry(id, data);
  const next: Library = { active: id, items: [...lib.items, { id, name: uniqueName(lib.items, name), updated: Date.now(), ...(link ? { links: [link] } : {}) }] };
  saveIndex(next);
  return { lib: next, id };
}

export function loadLibrary(): Library {
  const stored = loadIndex();
  const ids = entryIds();
  let lib: Library = { active: stored?.active ?? null, items: [] };
  if (!stored && !ids.length) {
    // first visit, or the single draft of the version before the library
    const legacy = loadLegacyDraft();
    const made = add(lib, FIRST_NAME, legacy ?? emptyData());
    // the old keys go only once the copy reads back; a full storage keeps the draft for the next visit
    if (legacy && loadEntry(made.id) && loadIndex()?.items.some((i) => i.id === made.id)) clearLegacyDraft();
    return made.lib;
  }
  const items = (stored?.items ?? []).filter((i) => loadEntry(i.id) !== null);
  for (const id of ids) {
    if (!items.some((i) => i.id === id) && loadEntry(id)) {
      items.push({ id, name: uniqueName(items, RECOVERED_NAME), updated: Date.now() });
    }
  }
  lib = { active: lib.active, items };
  if (!lib.items.length) lib = add(lib, FIRST_NAME, emptyData()).lib;
  if (!lib.items.some((i) => i.id === lib.active)) lib = { ...lib, active: lib.items[0]!.id };
  if (JSON.stringify(lib) !== JSON.stringify(stored)) saveIndex(lib);
  return lib;
}

/** `link` is the `linkKey` of the share link this bundle was saved from, if any. */
export function createBundle(lib: Library, name: string, data: EntryData, link?: string): { lib: Library; id: string } {
  return add(lib, name, data, link);
}

/** A short, stable key for a share link's fragment (two FNV-1a hashes, 64 bits), so the index need not hold the link. */
export function linkKey(hash: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < hash.length; i++) {
    const c = hash.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c ^ (i & 0xff), 0x85ebca6b) >>> 0;
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0') + hash.length.toString(16);
}

/** The saved bundle that holds exactly this content: a link to its current state opens it, a link to an older state does not. */
export function findSaved(lib: Library, yaml: string): string | null {
  return fresh(lib).items.find((i) => entry(i.id)?.yaml === yaml)?.id ?? null;
}

/** The saved bundle a (possibly stale) link was saved from or shared as, if any. */
export function findRelated(lib: Library, key: string): string | null {
  return fresh(lib).items.find((i) => i.links?.includes(key))?.id ?? null;
}

const MAX_LINKS = 20;

/** Remembers a link for a bundle (the oldest are forgotten past a small limit). */
export function addLink(base: Library, id: string, key: string): Library {
  const lib = fresh(base);
  const item = lib.items.find((i) => i.id === id);
  if (!item || item.links?.includes(key)) return lib;
  const links = [...(item.links ?? []), key].slice(-MAX_LINKS);
  const next = { ...lib, items: lib.items.map((i) => (i.id === id ? { ...i, links } : i)) };
  saveIndex(next);
  return next;
}

/** Overwrites a saved bundle with another state of it (keeping its name), remembers the link, and makes it active. */
export function replaceBundle(base: Library, id: string, data: EntryData, key: string): Library {
  const lib = fresh(base);
  if (!lib.items.some((i) => i.id === id)) return lib;
  writeEntry(id, data);
  const touched = { ...lib, active: id, items: lib.items.map((i) => (i.id === id ? { ...i, updated: Date.now() } : i)) };
  saveIndex(touched);
  return addLink(touched, id, key);
}

export function renameBundle(base: Library, id: string, name: string): Library {
  const lib = fresh(base);
  const item = lib.items.find((i) => i.id === id);
  if (!item || !name.trim()) return lib;
  const next = { ...lib, items: lib.items.map((i) => (i.id === id ? { ...i, name: uniqueName(lib.items.filter((o) => o.id !== id), name) } : i)) };
  saveIndex(next);
  return next;
}

export function duplicateBundle(lib: Library, id: string): { lib: Library; id: string } {
  const item = lib.items.find((i) => i.id === id);
  return add(lib, `${item?.name ?? FIRST_NAME} copy`, entry(id) ?? emptyData());
}

export function deleteBundle(base: Library, id: string): Library {
  const lib = fresh(base);
  const at = lib.items.findIndex((i) => i.id === id);
  if (at < 0) return lib;
  session.delete(id);
  removeEntry(id);
  const items = lib.items.filter((i) => i.id !== id);
  if (!items.length) {
    saveIndex({ active: null, items: [] }); // else the stored index would bring the deleted row back
    return add({ active: null, items: [] }, FIRST_NAME, emptyData()).lib;
  }
  const active = lib.active === id ? items[Math.min(at, items.length - 1)]!.id : lib.active;
  const next = { active, items };
  saveIndex(next);
  return next;
}

export function switchBundle(base: Library, id: string): Library {
  const lib = fresh(base);
  if (!lib.items.some((i) => i.id === id) || lib.active === id) return lib;
  const next = { ...lib, active: id };
  saveIndex(next);
  return next;
}

export function saveActive(base: Library, data: EntryData): Library {
  const lib = fresh(base);
  if (!lib.active) return lib;
  const id = lib.active;
  writeEntry(id, data);
  const next = { ...lib, items: lib.items.map((i) => (i.id === id ? { ...i, updated: Date.now() } : i)) };
  saveIndex(next);
  return next;
}

export function readActive(lib: Library): EntryData {
  return (lib.active && entry(lib.active)) || emptyData();
}
