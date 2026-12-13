// One localStorage slot per value. Storage can be missing, disabled, full or
// throw on access (private modes, blocked cookies): every call swallows that.
export type Os = 'mac' | 'linux' | 'windows';

const LIBRARY = 'forge:library';
const BUNDLE = 'forge:bundle:';
/** The single-draft keys of the version before the library; read once to migrate, then removed. */
const LEGACY_DRAFT = 'forge:draft';
const LEGACY_DRAFT_TEXT = 'forge:draft-text';
const OS = 'forge:os';
/** "1" when the CLI is installed globally, so commands use `agent-bundler` instead of `npx`. */
export const GLOBAL_KEY = 'forge:global';
const OSES: readonly string[] = ['mac', 'linux', 'windows'];

/** `links` are the keys (see `linkKey`) of share links this bundle was saved from or shared as: a stale one still leads back to it. */
export interface LibraryItem { id: string; name: string; updated: number; links?: string[] }
export interface LibraryIndex { active: string | null; items: LibraryItem[] }
/** One saved bundle: the last parsed YAML, plus editor text that did not parse yet, with its repo index. */
export interface EntryData { yaml: string; text?: { repo: number; text: string } }

function read(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // nothing to do: the draft simply is not kept
  }
}

function remove(key: string): void {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    // nothing to do
  }
}

function parse(raw: string | null): unknown {
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function asText(v: unknown): { repo: number; text: string } | undefined {
  if (!isObject(v)) return undefined;
  const { repo, text } = v;
  return Number.isInteger(repo) && (repo as number) >= 0 && typeof text === 'string' ? { repo: repo as number, text } : undefined;
}

export function loadIndex(): LibraryIndex | null {
  const v = parse(read(LIBRARY));
  if (!isObject(v) || !Array.isArray(v.items) || !(typeof v.active === 'string' || v.active === null)) return null;
  const items = v.items.filter(
    (i): i is LibraryItem => isObject(i) && typeof i.id === 'string' && typeof i.name === 'string' && typeof i.updated === 'number',
  ).map((i) => {
    const links = Array.isArray(i.links) ? i.links.filter((k): k is string => typeof k === 'string') : [];
    return links.length ? { id: i.id, name: i.name, updated: i.updated, links } : { id: i.id, name: i.name, updated: i.updated };
  });
  return { active: v.active, items };
}

export function saveIndex(index: LibraryIndex): void {
  write(LIBRARY, JSON.stringify(index));
}

export function loadEntry(id: string): EntryData | null {
  const v = parse(read(BUNDLE + id));
  if (!isObject(v) || typeof v.yaml !== 'string') return null;
  const text = asText(v.text);
  return text ? { yaml: v.yaml, text } : { yaml: v.yaml };
}

export function saveEntry(id: string, data: EntryData): void {
  write(BUNDLE + id, JSON.stringify(data));
}

export function removeEntry(id: string): void {
  remove(BUNDLE + id);
}

/** Ids of every saved bundle present in storage, whether or not the index lists it. */
export function entryIds(): string[] {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return [];
    const ids: string[] = [];
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (k?.startsWith(BUNDLE)) ids.push(k.slice(BUNDLE.length));
    }
    return ids;
  } catch {
    return [];
  }
}

/** The draft of the version before the library, or null. Its unparsed-text slot only counts beside a draft. */
export function loadLegacyDraft(): EntryData | null {
  const yaml = read(LEGACY_DRAFT);
  if (yaml === null) return null;
  const text = asText(parse(read(LEGACY_DRAFT_TEXT)));
  return text ? { yaml, text } : { yaml };
}

export function clearLegacyDraft(): void {
  remove(LEGACY_DRAFT);
  remove(LEGACY_DRAFT_TEXT);
}

export function loadOs(): Os | null {
  const v = read(OS);
  return v !== null && OSES.includes(v) ? (v as Os) : null;
}

export function saveOs(os: Os): void {
  write(OS, os);
}

export function loadGlobal(): boolean {
  return read(GLOBAL_KEY) === '1';
}

export function saveGlobal(on: boolean): void {
  if (on) write(GLOBAL_KEY, '1');
  else {
    try {
      globalThis.localStorage?.removeItem(GLOBAL_KEY);
    } catch {
      // storage unavailable: the choice just is not kept
    }
  }
}
