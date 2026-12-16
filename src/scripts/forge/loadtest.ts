// Wizard logic for the HTTP Load Testing page: plain TypeScript, no DOM, so node tests can run it.
// The form builds an argv that the CLI's own parseArgs validates and the CLI's own toArgv/quoteArgv
// render, so the page and the CLI cannot drift apart. Option rules live in the CLI repo only.
import {
  OPTION_SPECS, buildCommand, buildPlan, levelAt, parseArgs, peakLevel, splitUrlList, toArgv, totalDurationMs, UsageError,
} from '@http-load-testing/core';
import type { OptionSpec, Shell, TestOptions } from '@http-load-testing/core';

export type Scenario = 'health' | 'every-page' | 'busy-day' | 'breaking-point' | 'surge' | 'endurance';
/** The step-3 questions a scenario asks. */
export type Ask = 'users' | 'rise' | 'startDuration' | 'ramp' | 'hold' | 'maxUsers' | 'stepUsers' | 'stepDuration';

export const SCENARIO_ORDER: readonly Scenario[] = ['health', 'every-page', 'busy-day', 'breaking-point', 'surge', 'endurance'];

export const SCENARIOS: Record<Scenario, { profile: 'smoke' | 'crawl' | 'load' | 'stress' | 'spike' | 'soak'; heavy: boolean; asks: Ask[] }> = {
  health: { profile: 'smoke', heavy: false, asks: ['users'] },
  'every-page': { profile: 'crawl', heavy: false, asks: ['users'] },
  'busy-day': { profile: 'load', heavy: false, asks: ['users', 'rise', 'startDuration', 'ramp', 'hold'] },
  'breaking-point': { profile: 'stress', heavy: true, asks: ['maxUsers', 'stepUsers', 'stepDuration'] },
  surge: { profile: 'spike', heavy: true, asks: ['users'] },
  endurance: { profile: 'soak', heavy: true, asks: ['users', 'hold'] },
};

/** Which flag each step-3 question feeds. */
const ASK_FLAG: Record<Ask, string> = {
  users: '--users', rise: '--start-users', startDuration: '--start-duration', ramp: '--ramp', hold: '--duration',
  maxUsers: '--max-users', stepUsers: '--step-users', stepDuration: '--step-duration',
};

export interface WizardState {
  step: 1 | 2 | 3 | 4;
  scenario: Scenario;
  pagesMode: 'list' | 'sitemap';
  pages: string;
  sample: 'all' | 'random';
  sampleCount: string;
  include: string;
  exclude: string;
  answers: Record<string, string>;
  advanced: Record<string, string>;
  advancedFlags: Record<string, boolean>;
  headers: string;
  stages: string;
  reports: { html: boolean; md: boolean; json: boolean };
  shell: 'bash' | 'powershell' | 'cmd';
  os: 'windows' | 'mac' | 'linux';
  skipYes: boolean;
  /** Adds -y to npx so it downloads the tool without asking "Ok to proceed?". */
  autoInstall: boolean;
}

export function defaultsFor(s: Scenario): Record<string, string> {
  const common = { sloMs: '3000', sloErrors: '1' };
  switch (s) {
    case 'health': return { ...common, users: '2' };
    case 'every-page': return { ...common, users: '10' };
    case 'busy-day': return { ...common, users: '50', rise: '30', startDuration: '2m', ramp: '3m', hold: '5m' };
    case 'breaking-point': return { ...common, maxUsers: '300', stepUsers: '25', stepDuration: '1m' };
    case 'surge': return { ...common, users: '100' };
    case 'endurance': return { ...common, users: '30', hold: '30m' };
  }
}

export function initialState(): WizardState {
  return {
    step: 1, scenario: 'busy-day', pagesMode: 'list', pages: '', sample: 'all', sampleCount: '10', include: '', exclude: '',
    answers: defaultsFor('busy-day'), advanced: {}, advancedFlags: {}, headers: '', stages: '',
    reports: { html: false, md: false, json: false }, shell: 'bash', os: 'mac', skipYes: false,
    autoInstall: false,
  };
}

/** Clipboard write; false when the browser refuses. Kept here so this page does not load the composer's code. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ---- pages -------------------------------------------------------------------------------------------------

function isWebAddress(text: string): boolean {
  try {
    const u = new URL(text);
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname !== '';
  } catch {
    return false;
  }
}

/** Splits like the CLI does and sorts the entries into web addresses and anything else. */
export function recognisedPages(text: string): { good: string[]; bad: string[] } {
  const good: string[] = [];
  const bad: string[] = [];
  for (const entry of splitUrlList(text)) (isWebAddress(entry) ? good : bad).push(entry);
  return { good, bad };
}

const clip = (s: string): string => (s.length > 60 ? `${s.slice(0, 57)}…` : s);
const lines = (text: string): string[] => text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '');

// ---- plain-words messages ----------------------------------------------------------------------------------

const MSG = {
  noPages: 'Add at least one page to test.',
  noSitemap: 'Add at least one sitemap address (it usually ends in sitemap.xml).',
  sitemap: "That doesn't look like a sitemap address (it should start with https:// and usually ends in sitemap.xml).",
  number: 'Enter a whole number, for example 50.',
  time: 'Enter a time such as 30s, 5m or 1h.',
  percent: 'Enter a percentage from 0 to 100, for example 1.',
  ms: 'Enter milliseconds, for example 3000 (1000 ms = 1 second).',
  regex: "That text can't be used as a filter.",
  stage: "That stage doesn't look right. Write one per line, like 30@2m (hold 30 users for 2 minutes) or 30-50@3m (rise from 30 to 50 over 3 minutes).",
};

type Fail = { ok: false; step: 1 | 2 | 3 | 4; field: string; message: string };
const fail = (step: 2 | 3, field: string, message: string): Fail => ({ ok: false, step, field, message });

interface FieldInfo { field: string; step: 2 | 3; kind: 'number' | 'time' | 'percent' | 'text' }
const FLAG_FIELD: Record<string, FieldInfo> = {
  urls: { field: 'pages', step: 2, kind: 'text' }, sitemap: { field: 'pages', step: 2, kind: 'text' },
  'max-urls': { field: 'sampleCount', step: 2, kind: 'number' }, include: { field: 'include', step: 2, kind: 'text' },
  exclude: { field: 'exclude', step: 2, kind: 'text' },
  users: { field: 'users', step: 3, kind: 'number' }, 'start-users': { field: 'rise', step: 3, kind: 'number' },
  'start-duration': { field: 'startDuration', step: 3, kind: 'time' }, ramp: { field: 'ramp', step: 3, kind: 'time' },
  duration: { field: 'hold', step: 3, kind: 'time' }, 'max-users': { field: 'maxUsers', step: 3, kind: 'number' },
  'step-users': { field: 'stepUsers', step: 3, kind: 'number' }, 'step-duration': { field: 'stepDuration', step: 3, kind: 'time' },
  'slo-errors': { field: 'sloErrors', step: 3, kind: 'percent' },
};

function infoForFlag(key: string): FieldInfo {
  const known = FLAG_FIELD[key];
  if (known) return known;
  const spec = OPTION_SPECS.find((s) => s.key === key || s.aliases?.includes(key));
  const kind = spec?.kind === 'int' || spec?.kind === 'number' ? 'number' : spec?.kind === 'duration' || spec?.kind === 'durationMs' ? 'time' : 'text';
  return { field: spec?.key ?? key, step: 3, kind };
}

function plainError(e: unknown): Fail {
  const raw = e instanceof Error ? e.message : String(e);
  if (!(e instanceof UsageError)) return fail(3, 'advanced', raw);
  const prefixed = /^--([a-z0-9-]+):\s*/.exec(raw);
  if (prefixed) {
    const info = infoForFlag(prefixed[1]!);
    const message = info.kind === 'number' ? MSG.number : info.kind === 'time' ? MSG.time : info.kind === 'percent' ? MSG.percent : raw.slice(prefixed[0].length);
    return fail(info.step, info.field, message);
  }
  if (/stage/i.test(raw)) return fail(3, 'stages', MSG.stage);
  if (/target/i.test(raw)) return fail(2, 'pages', MSG.noPages);
  return fail(3, 'advanced', raw);
}

// ---- build -------------------------------------------------------------------------------------------------

/** Options the wizard asks for itself; every other spec is offered under "Advanced options". */
const HANDLED = new Set([
  'urls', 'sitemap', 'max-urls', 'include', 'exclude', 'users', 'start-users', 'start-duration', 'ramp', 'duration', 'max-users',
  'step-users', 'step-duration', 'slo-p95', 'slo-errors', 'report', 'yes', 'help', 'config', 'quiet', 'stage', 'header',
]);

export function advancedSpecs(): OptionSpec[] {
  return OPTION_SPECS.filter((s) => !HANDLED.has(s.key));
}

export type Built =
  | { ok: true; options: TestOptions; argv: string[]; command: string; sentence: string; timeline: number[]; heavy: boolean }
  | Fail;

/** Problems in the step-2 fields, found before the CLI's parser runs. */
function checkPages(s: WizardState): Fail | undefined {
  if (s.pages.trim() === '') return fail(2, 'pages', s.pagesMode === 'sitemap' ? MSG.noSitemap : MSG.noPages);
  const { bad } = recognisedPages(s.pages);
  if (bad.length > 0) {
    return fail(2, 'pages', s.pagesMode === 'sitemap' ? MSG.sitemap : `“${clip(bad[0]!)}” doesn't look like a web address. Start with https://`);
  }
  if (s.sample === 'random' && !/^[1-9]\d{0,6}$/.test(s.sampleCount.trim())) return fail(2, 'sampleCount', 'Enter a whole number, for example 10.');
  for (const field of ['include', 'exclude'] as const) {
    for (const line of lines(s[field])) {
      try {
        new RegExp(line);
      } catch {
        return fail(2, field, MSG.regex);
      }
    }
  }
  return undefined;
}

function checkSlo(s: WizardState): Fail | undefined {
  const ms = (s.answers.sloMs ?? '').trim();
  if (!/^[1-9]\d{0,8}$/.test(ms)) return fail(3, 'sloMs', MSG.ms);
  return undefined;
}

function levelsOf(options: TestOptions): { plan: ReturnType<typeof buildPlan>; timeline: number[] } {
  const plan = buildPlan(options);
  const total = totalDurationMs(plan);
  const peak = Math.max(1, peakLevel(plan));
  const timeline: number[] = [];
  for (let i = 0; i < 20; i++) {
    let t = ((i + 0.5) / 20) * total;
    let level = 0;
    for (const phase of plan.phases) {
      if (t <= phase.durationMs) {
        level = levelAt(phase, t);
        break;
      }
      t -= phase.durationMs;
    }
    timeline.push(Math.min(1, Math.max(0, level / peak)));
  }
  return { plan, timeline };
}

function about(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 90) return `${s} seconds`;
  const m = Math.round(ms / 60_000);
  if (m < 90) return `${m} minutes`;
  return `${Math.round(ms / 360_000) / 10} hours`;
}

function sentenceFor(s: WizardState, options: TestOptions, plan: ReturnType<typeof buildPlan>): string {
  const n = recognisedPages(s.pages).good.length;
  const pages = s.pagesMode === 'sitemap'
    ? (s.sample === 'random' ? `${s.sampleCount.trim()} random pages of your sitemap` : 'The pages of your sitemap')
    : `Your ${n} page${n === 1 ? '' : 's'}`;
  const peak = Math.round(peakLevel(plan));
  const total = about(totalDurationMs(plan));
  switch (s.scenario) {
    case 'health': return `${pages} will get a quick check with ${peak} visitors.`;
    case 'every-page': return `${s.pagesMode === 'sitemap' ? 'Every page of your sitemap' : `Each of your ${n} page${n === 1 ? '' : 's'}`} will be opened once by ${peak} visitors at a time.`;
    case 'busy-day': {
      const from = options.startUsers;
      const shape = from !== undefined && from !== peak ? `${from} → ${peak}` : `${peak}`;
      return `${pages} will be opened by ${shape} visitors at once for about ${total}.`;
    }
    case 'breaking-point': return `${pages} will be opened by more and more visitors, up to ${peak} at once, for about ${total}, to find where the site starts to struggle.`;
    case 'surge': return `${pages} will get a quiet start, then a sudden surge up to ${peak} visitors at once, then a recovery period (about ${total} in all).`;
    case 'endurance': return `${pages} will be opened by ${peak} visitors at once for about ${total}.`;
  }
}

export function build(state: WizardState): Built {
  const sc = SCENARIOS[state.scenario];
  const pageProblem = checkPages(state);
  if (pageProblem) return pageProblem;
  const sloProblem = checkSlo(state);

  const argv: string[] = [sc.profile, state.pagesMode === 'sitemap' ? '--sitemap' : '--urls', state.pages.trim()];
  if (state.sample === 'random') argv.push('--max-urls', state.sampleCount.trim());
  for (const l of lines(state.include)) argv.push('--include', l);
  for (const l of lines(state.exclude)) argv.push('--exclude', l);
  for (const ask of sc.asks) {
    const raw = (state.answers[ask] ?? '').trim();
    if (raw !== '') argv.push(ASK_FLAG[ask], raw);
  }
  if (sloProblem) return sloProblem;
  argv.push('--slo-p95', `${(state.answers.sloMs ?? '').trim()}ms`);
  const errors = (state.answers.sloErrors ?? '').trim();
  if (errors !== '') argv.push('--slo-errors', errors);
  for (const spec of advancedSpecs()) {
    if (spec.kind === 'flag') {
      if (state.advancedFlags[spec.key]) argv.push(`--${spec.key}`);
      continue;
    }
    const raw = (state.advanced[spec.key] ?? '').trim();
    if (raw === '') continue;
    if (spec.repeatable) for (const l of lines(raw)) argv.push(`--${spec.key}`, l);
    else argv.push(`--${spec.key}`, raw);
  }
  for (const l of lines(state.headers)) argv.push('--header', l);
  for (const l of lines(state.stages)) argv.push('--stage', l);
  const formats = (['html', 'json', 'md'] as const).filter((f) => state.reports[f]);
  if (formats.length > 0) argv.push('--report', formats.join(','));
  if (sc.heavy && state.skipYes) argv.push('--yes');

  let options: TestOptions;
  let plan: ReturnType<typeof buildPlan>;
  let timeline: number[];
  try {
    options = parseArgs(argv);
    ({ plan, timeline } = levelsOf(options));
  } catch (e) {
    return plainError(e);
  }
  // -y is made of safe characters in every shell, so it needs no quoting
  const command = buildCommand(options, state.shell as Shell).replace(/^npx /, state.autoInstall ? 'npx -y ' : 'npx ');
  return {
    ok: true, options, argv: toArgv(options), command, sentence: sentenceFor(state, options, plan), timeline, heavy: sc.heavy,
  };
}

/** Gates "Next": the first problem in the fields of steps up to `step`. */
export function checkStep(state: WizardState, step: 1 | 2 | 3): { ok: true } | { ok: false; field: string; message: string } {
  if (step === 1) return { ok: true };
  const pages = checkPages(state);
  if (pages) return { ok: false, field: pages.field, message: pages.message };
  if (step === 2) return { ok: true };
  const r = build(state);
  if (!r.ok) return { ok: false, field: r.field, message: r.message };
  return { ok: true };
}

// ---- share links -------------------------------------------------------------------------------------------

const VERSION_PREFIX = 't=1.';
const MAX_INFLATED_BYTES = 100 * 1024;
const SCENARIO_SET = new Set<string>(SCENARIO_ORDER);

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array | undefined {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return undefined;
  try {
    const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return undefined;
  }
}

export async function encodeState(s: WizardState): Promise<string> {
  const stream = new Blob([JSON.stringify(s)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return VERSION_PREFIX + toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()));
}

type DecodeError = 'none' | 'version' | 'damaged' | 'too-large';

async function inflate(bytes: Uint8Array): Promise<string | 'too-large' | undefined> {
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_INFLATED_BYTES) {
        await reader.cancel();
        return 'too-large';
      }
      chunks.push(value);
    }
    const all = new Uint8Array(total);
    let at = 0;
    for (const c of chunks) {
      all.set(c, at);
      at += c.length;
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(all);
  } catch {
    return undefined;
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stringMap<T extends string | boolean>(v: unknown, type: 'string' | 'boolean'): Record<string, T> | undefined {
  if (!isRecord(v)) return undefined;
  const out: Record<string, T> = {};
  const keys = Object.keys(v);
  if (keys.length > 200) return undefined;
  for (const k of keys) {
    if (FORBIDDEN_KEYS.has(k) || k.length > 100 || typeof v[k] !== type) return undefined;
    out[k] = v[k] as T;
  }
  return out;
}

/** Strictly rebuilds a state from untrusted JSON: only known keys, only the right types, nothing else is copied. */
function toState(v: unknown): WizardState | undefined {
  if (!isRecord(v) || Object.keys(v).some((k) => FORBIDDEN_KEYS.has(k))) return undefined;
  const str = (k: string): string | undefined => (typeof v[k] === 'string' ? (v[k] as string) : undefined);
  const oneOf = <T extends string>(k: string, allowed: readonly T[]): T | undefined => {
    const x = v[k];
    return typeof x === 'string' && (allowed as readonly string[]).includes(x) ? (x as T) : undefined;
  };
  const step = typeof v.step === 'number' && [1, 2, 3, 4].includes(v.step) ? (v.step as 1 | 2 | 3 | 4) : undefined;
  const scenario = oneOf('scenario', SCENARIO_ORDER);
  const pagesMode = oneOf('pagesMode', ['list', 'sitemap'] as const);
  const sample = oneOf('sample', ['all', 'random'] as const);
  const shell = oneOf('shell', ['bash', 'powershell', 'cmd'] as const);
  const os = oneOf('os', ['windows', 'mac', 'linux'] as const);
  const answers = stringMap<string>(v.answers, 'string');
  const advanced = stringMap<string>(v.advanced, 'string');
  const advancedFlags = stringMap<boolean>(v.advancedFlags, 'boolean');
  const reportsRaw = v.reports;
  const reports = isRecord(reportsRaw) && typeof reportsRaw.html === 'boolean' && typeof reportsRaw.md === 'boolean' && typeof reportsRaw.json === 'boolean'
    ? { html: reportsRaw.html, md: reportsRaw.md, json: reportsRaw.json }
    : undefined;
  const [pages, sampleCount, include, exclude, headers, stages] = ['pages', 'sampleCount', 'include', 'exclude', 'headers', 'stages'].map(str);
  if (
    step === undefined || scenario === undefined || pagesMode === undefined || sample === undefined || shell === undefined ||
    os === undefined || (v.autoInstall !== undefined && typeof v.autoInstall !== 'boolean') || !answers || !advanced || !advancedFlags || !reports || typeof v.skipYes !== 'boolean' ||
    pages === undefined || sampleCount === undefined || include === undefined || exclude === undefined || headers === undefined || stages === undefined ||
    !SCENARIO_SET.has(scenario)
  ) {
    return undefined;
  }
  return {
    step, scenario, pagesMode, pages, sample, sampleCount, include, exclude, answers, advanced, advancedFlags, headers, stages, reports,
    shell, os, skipYes: v.skipYes, autoInstall: v.autoInstall === true,
  };
}

export async function decodeState(hash: string): Promise<{ ok: true; state: WizardState } | { ok: false; error: DecodeError }> {
  const param = hash.replace(/^#/, '').split('&').find((p) => p.startsWith('t='));
  if (param === undefined) return { ok: false, error: 'none' };
  if (!param.startsWith(VERSION_PREFIX)) return { ok: false, error: 'version' };
  const bytes = fromBase64Url(param.slice(VERSION_PREFIX.length));
  if (!bytes || bytes.length === 0) return { ok: false, error: 'damaged' };
  const text = await inflate(bytes);
  if (text === 'too-large') return { ok: false, error: 'too-large' };
  if (text === undefined) return { ok: false, error: 'damaged' };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: 'damaged' };
  }
  const state = toState(json);
  return state ? { ok: true, state } : { ok: false, error: 'damaged' };
}
