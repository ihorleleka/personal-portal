// One localStorage slot per value. Storage can be missing, disabled, full or
// throw on access (private modes, blocked cookies): every call swallows that.
export type Os = 'mac' | 'linux' | 'windows';

const DRAFT = 'forge:draft';
/** Editor text that does not parse yet, with its repo index: the draft only holds the last parsed bundle. */
const DRAFT_TEXT = 'forge:draft-text';
const OS = 'forge:os';
const OSES: readonly string[] = ['mac', 'linux', 'windows'];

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

export function loadDraft(): string | null {
  return read(DRAFT);
}

export function saveDraft(bundleYaml: string): void {
  write(DRAFT, bundleYaml);
}

export interface DraftText { repo: number; text: string }

export function loadDraftText(): DraftText | null {
  const raw = read(DRAFT_TEXT);
  if (raw === null) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (!v || typeof v !== 'object') return null;
    const { repo, text } = v as Record<string, unknown>;
    return Number.isInteger(repo) && (repo as number) >= 0 && typeof text === 'string' ? { repo: repo as number, text } : null;
  } catch {
    return null;
  }
}

export function saveDraftText(repo: number, text: string): void {
  write(DRAFT_TEXT, JSON.stringify({ repo, text }));
}

export function clearDraftText(): void {
  remove(DRAFT_TEXT);
}

export function loadOs(): Os | null {
  const v = read(OS);
  return v !== null && OSES.includes(v) ? (v as Os) : null;
}

export function saveOs(os: Os): void {
  write(OS, os);
}
