// One localStorage slot per value. Storage can be missing, disabled, full or
// throw on access (private modes, blocked cookies): every call swallows that.
export type Os = 'mac' | 'linux' | 'windows';

const DRAFT = 'forge:draft';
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

export function loadDraft(): string | null {
  return read(DRAFT);
}

export function saveDraft(bundleYaml: string): void {
  write(DRAFT, bundleYaml);
}

export function loadOs(): Os | null {
  const v = read(OS);
  return v !== null && OSES.includes(v) ? (v as Os) : null;
}

export function saveOs(os: Os): void {
  write(OS, os);
}
