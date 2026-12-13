// Share links, opening links and downloads. Plain TS: everything but the two
// DOM helpers (copyText, saveFile) runs in node tests. Opened links are
// untrusted text: callers only ever render it as text or editor content.
import { decodeLink, encodeLink, LINK_WARN_CHARS, assembleBundle, newBundle, splitBundle, bundleFiles, createZip } from '@agent-bundler/core';
import type { Bundle } from '@agent-bundler/core';
import { forge } from '../../data/forge.ts';

/** Picks `[one, many]` for `n` and fills `{n}`. */
export const plural = (n: number, forms: readonly string[]): string =>
  (n === 1 ? forms[0]! : forms[1]!).replace('{n}', String(n));

export type Opened =
  | { kind: 'none' }
  | { kind: 'error'; error: 'version' | 'damaged' | 'too-large' }
  | { kind: 'error'; error: 'invalid'; detail: string }
  | { kind: 'ok'; bundle: Bundle };

/** Reads a `#b=…` share link. Anything that is not a usable bundle is an error; nothing is guessed. */
export async function openLink(hash: string): Promise<Opened> {
  const d = await decodeLink(hash);
  if (!d.ok) {
    // `#b=` without a "<version>.<payload>" part is a cut-off link, not "no link"
    if (d.error === 'none') return /^#?b=/.test(hash) ? { kind: 'error', error: 'damaged' } : { kind: 'none' };
    return { kind: 'error', error: d.error };
  }
  const { bundle, issues } = splitBundle(d.text);
  if (!bundle) return { kind: 'error', error: 'invalid', detail: issues.map((i) => i.message).join('; ') };
  if (!bundle.repos.length) return { kind: 'error', error: 'invalid', detail: forge.actions.noRepos };
  return { kind: 'ok', bundle };
}

/** True when loading `incoming` would throw away work: a draft that is not the starter and not the same bundle. */
export function replaceNeedsConfirm(current: Bundle, incoming: Bundle): boolean {
  const text = assembleBundle(current);
  return text !== assembleBundle(newBundle()) && text !== assembleBundle(incoming);
}

/** The `#b=1.…` fragment for a bundle, and whether it is long enough that chat tools may cut it. */
export async function shareFragment(b: Bundle): Promise<{ hash: string; long: boolean }> {
  const hash = `#${await encodeLink(assembleBundle(b))}`;
  return { hash, long: hash.length > LINK_WARN_CHARS };
}

/**
 * The terminal command that applies a share link; `fragment` is `b=1.…` (a leading `#` is tolerated). The link is
 * quoted because `#` starts a comment in bash and zsh. `trustAll` appends `--trust-all` (never part of the link).
 */
export function cliCommand(fragment: string, base = 'https://ihorleleka.dev/forge/agent-bundler/', opts: { trustAll?: boolean } = {}): string {
  const cmd = `npx @ihorleleka/agent-bundler@latest apply "${base}#${fragment.replace(/^#/, '')}"`;
  return opts.trustAll ? `${cmd} --trust-all` : cmd;
}

/**
 * How long the install command is, to warn about (0 = no warning): when its link is long, or the command
 * itself passes the warning size (cmd.exe takes about 8,000 characters).
 */
export function commandLongChars(command: string, linkLong: boolean): number {
  return linkLong || command.length > LINK_WARN_CHARS ? command.length : 0;
}

/** Clipboard write; false when the browser refuses (no permission, insecure context, no API). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/** A file name safe on Windows, macOS and Linux: separators and odd characters become `-`. */
export function safeFileName(name: string, fallback: string): string {
  const out = name
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}._-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 80)
    .replace(/[-.]+$/, '');
  // Windows reserves CON, NUL… with any extension too (CON.txt)
  return out && !RESERVED.test(out.split('.')[0]!) ? out : fallback;
}

export type DownloadKind = 'apm' | 'zip' | 'bundle';

/** The file a download button saves: the selected repo's apm.yml, the zip, or the bundle file. */
export function downloadFile(kind: DownloadKind, b: Bundle, selected: number): DownloadFile {
  return kind === 'apm' ? apmFile(b, selected) : kind === 'zip' ? zipFile(b) : bundleFile(b);
}

export interface DownloadFile { name: string; type: string; text?: string; data?: Uint8Array }

const YAML_TYPE = 'application/yaml';

export function apmFile(b: Bundle, i: number): DownloadFile {
  return { name: 'apm.yml', type: YAML_TYPE, text: b.repos[i]!.doc.toString() };
}

export function zipFile(b: Bundle): DownloadFile {
  return { name: `${safeFileName(b.name, 'agent-bundle')}.zip`, type: 'application/zip', data: createZip(bundleFiles(b, assembleBundle(b))) };
}

export function bundleFile(b: Bundle): DownloadFile {
  return { name: `${safeFileName(b.name, 'agent-bundle')}.agentbundle.yaml`, type: YAML_TYPE, text: assembleBundle(b) };
}

/** Saves through a temporary object URL and `<a download>`; the URL is revoked once the click is handled. */
export function saveFile(f: DownloadFile): void {
  const blob = new Blob([f.text ?? (f.data as Uint8Array<ArrayBuffer>)], { type: f.type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = f.name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
