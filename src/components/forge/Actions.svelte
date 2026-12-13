<script lang="ts">
  // Copy install command (primary), copy share link and QR code (always
  // available), the .agentbundle.yaml download, then the plain APM downloads
  // (apm.yml, .zip: off while the bundle has errors, with the reason shown). Clipboard can be refused: then the URL
  // is selected in a read-only field with a "press Ctrl+C" hint (ruling R7).
  import { tick } from 'svelte';
  import type { ActionsCopy, CliCopy } from '../../data/forge.ts';
  import { makeQr } from '../../forge/qr.ts';
  import type { Qr } from '../../forge/qr.ts';
  import { cliCommand, commandLongChars, copyText } from '../../scripts/forge/actions.ts';
  import { loadGlobal, saveGlobal } from '../../scripts/forge/storage.ts';
  import type { DownloadKind } from '../../scripts/forge/actions.ts';

  interface Props {
    copy: ActionsCopy;
    cliCopy: CliCopy;
    repoCount: number;
    selectedName: string;
    /** Why downloads are off; empty when they are on. */
    blocked: string;
    onshare: () => Promise<{ url: string; hash: string; long: boolean; stale: boolean }>;
    ondownload: (kind: DownloadKind) => void;
    id: string;
    /** Changes whenever the bundle does; a shown command made from an older one is dropped. */
    rev: unknown;
  }
  let { copy, cliCopy, repoCount, selectedName, blocked, onshare, ondownload, id, rev }: Props = $props();

  let status = $state('');
  let fallbackUrl = $state('');
  let longChars = $state(0);
  let stale = $state(false);
  let field: HTMLInputElement | undefined = $state();
  let statusTimer: ReturnType<typeof setTimeout> | undefined;

  let failed = $state(false);

  /** QR panel: null = closed; 'big' = the setup does not fit in a QR code. */
  let qr: Qr | 'big' | null = $state(null);

  async function toggleQr() {
    if (qr) {
      qr = null;
      return;
    }
    status = '';
    failed = false;
    try {
      const r = await onshare();
      stale = r.stale;
      longChars = 0;
      qr = makeQr(r.url) ?? 'big';
    } catch {
      failed = true;
      status = copy.shareFailed;
    }
  }

  async function share() {
    // clear first so a repeated message is announced again
    status = '';
    failed = false;
    clearTimeout(statusTimer);
    let r: Awaited<ReturnType<typeof onshare>>;
    try {
      r = await onshare();
    } catch {
      // e.g. no CompressionStream in this browser
      fallbackUrl = '';
      longChars = 0;
      stale = false;
      failed = true;
      status = copy.shareFailed;
      return;
    }
    longChars = r.long ? r.url.length : 0;
    stale = r.stale;
    await tick();
    if (await copyText(r.url)) {
      fallbackUrl = '';
      status = copy.copied;
      statusTimer = setTimeout(() => (status = ''), 4000);
    } else {
      fallbackUrl = r.url;
      status = copy.copyFallback;
      await tick();
      field?.focus();
      field?.select();
    }
  }

  // CLI command: made fresh from the current bundle on each press, then shown so it can be read.
  /** The `#b=…` the shown command holds; empty = no command shown. */
  let cmdHash = $state('');
  /** Adds --trust-all. Not saved and not part of the link; toggling rewrites a shown command in place. */
  let trustAll = $state(false);
  /** The CLI is installed globally: `agent-bundler` instead of `npx`. Remembered in this browser, not part of the link. */
  let globalCli = $state(loadGlobal());
  const command = $derived(cmdHash ? cliCommand(cmdHash, undefined, { trustAll, global: globalCli }) : '');
  let cliStatus = $state('');
  let cliFailed = $state(false);
  let cliTimer: ReturnType<typeof setTimeout> | undefined;
  let cmdCode: HTMLElement | undefined = $state();
  let cmdPre: HTMLElement | undefined = $state();
  /** The `rev` the shown command was made from. */
  let cmdRev: unknown;
  /** Same warnings as the share link: a long command (its length, 0 = none) and a link from the last good bundle. */
  let cmdLinkLong = $state(false);
  const cmdLong = $derived(command ? commandLongChars(command, cmdLinkLong) : 0);
  let cmdStale = $state(false);

  $effect(() => {
    if (rev !== cmdRev && cmdHash) {
      cmdHash = '';
      cliStatus = '';
      cliFailed = false;
      cmdLinkLong = false;
      cmdStale = false;
    }
  });

  /** A copied command no longer matches the shown one, so drop "Command copied". */
  function trustChanged() {
    clearTimeout(cliTimer);
    if (!cliFailed) cliStatus = '';
  }

  async function copyCommand() {
    cliStatus = '';
    cliFailed = false;
    clearTimeout(cliTimer);
    try {
      const r = await onshare();
      cmdHash = r.hash;
      cmdRev = rev;
      cmdLinkLong = r.long;
      cmdStale = r.stale;
    } catch {
      cmdHash = '';
      cmdLinkLong = false;
      cmdStale = false;
      cliFailed = true;
      cliStatus = cliCopy.failed;
      return;
    }
    await tick();
    if (await copyText(command)) {
      cliStatus = cliCopy.copied;
      cliTimer = setTimeout(() => (cliStatus = ''), 4000);
    } else {
      // same fallback as the share link: select the text and say how to copy it
      cliStatus = cliCopy.copyFallback;
      const range = document.createRange();
      if (cmdCode) {
        range.selectNodeContents(cmdCode);
        const sel = getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
      cmdPre?.focus();
    }
  }

  const reasonId = `${id}-blocked`;
</script>

<section class="actions" aria-labelledby="{id}-title">
  <h2 class="visually-hidden" id="{id}-title">{copy.title}</h2>
  <!-- primary: the install command; then the share link and its QR code -->
  <h3 class="cli-title" id="{id}-cli-title">{cliCopy.title}</h3>
  <p class="field-hint cli-note">{cliCopy.note}</p>
  <div class="actions-row">
    <button type="button" class="act act--primary" onclick={copyCommand}>{cliCopy.button}</button>
    <button type="button" class="act" onclick={share}>{copy.copyLink}</button>
    <button type="button" class="act" aria-expanded={!!qr} onclick={toggleQr}>{qr ? copy.hideQr : copy.showQr}</button>
  </div>
  <div class="trust-all">
    <label for="{id}-trust-all">
      <input id="{id}-trust-all" type="checkbox" data-trust-all aria-describedby="{id}-trust-all-hint" bind:checked={trustAll} onchange={trustChanged} />
      {cliCopy.trustAll}
    </label>
    <p class="field-hint" id="{id}-trust-all-hint">{cliCopy.trustAllHint}</p>
    <label class="global-cli" for="{id}-global">
      <input id="{id}-global" type="checkbox" data-global-cli bind:checked={globalCli} onchange={() => { saveGlobal(globalCli); trustChanged(); }} />
      {cliCopy.globalInstall}
    </label>
  </div>

  <div class="cli">
    {#if command}
      <div class="cmd">
        <pre bind:this={cmdPre} tabindex="0" role="group" aria-label={cliCopy.label}><code bind:this={cmdCode}>{command}</code></pre>
      </div>
    {/if}
    <p class="actions-status" class:actions-status--error={cliFailed} role="status">{cliStatus}</p>
    <div class="actions-notes" role="status">
      {#if cmdStale}
        <p class="field-hint">{copy.linkStale}</p>
      {/if}
      {#if cmdLong}
        <p class="actions-warn">{cliCopy.commandLong.replace('{n}', String(cmdLong))}</p>
      {/if}
    </div>
  </div>

  <p class="actions-status" class:actions-status--error={failed} role="status">{status}</p>

  {#if qr}
    <div class="qr">
      {#if qr === 'big'}
        <p class="actions-warn">{copy.qrTooLarge}</p>
      {:else}
        <svg class="qr-code" viewBox="0 0 {qr.size} {qr.size}" role="img" aria-label={copy.qrLabel} shape-rendering="crispEdges">
          <rect width={qr.size} height={qr.size} fill="#fff" />
          <path d={qr.path} fill="#000" />
        </svg>
        <p class="field-hint">{copy.qrHint}</p>
      {/if}
    </div>
  {/if}

  {#if fallbackUrl}
    <div class="field actions-fallback">
      <label for="{id}-url">{copy.linkField}</label>
      <input id="{id}-url" type="text" readonly value={fallbackUrl} bind:this={field} onfocus={(e) => e.currentTarget.select()} />
    </div>
  {/if}
  <!-- live region: present from the start so screen readers announce what appears in it -->
  <div class="actions-notes" role="status">
    {#if stale}
      <p class="field-hint">{copy.linkStale}</p>
    {/if}
    {#if longChars}
      <p class="actions-warn">{copy.linkLong.replace('{n}', String(longChars))}</p>
    {/if}
  </div>

  <div class="actions-files">
    <!-- a sharing file (R15): never gated by errors -->
    <button type="button" class="act" onclick={() => ondownload('bundle')}>{copy.downloadBundle}</button>
    <p class="field-hint">{copy.bundleHint}</p>
  </div>

  <!-- plain APM files: secondary, for using APM directly; they must install, so errors gate them -->
  <div class="actions-plain" role="group" aria-labelledby="{id}-plain-title">
    <p class="actions-plain-title" id="{id}-plain-title">{copy.plainTitle}</p>
    <p class="field-hint">{copy.plainHint}</p>
    <div class="actions-row actions-row--plain">
      <button
        type="button"
        class="act act--plain"
        disabled={!!blocked}
        aria-describedby={blocked ? reasonId : undefined}
        onclick={() => ondownload('apm')}
      >{copy.downloadApm}{#if repoCount > 1}{' '}<span class="act-sub">{copy.downloadApmOf.replace('{repo}', selectedName)}</span>{/if}</button>
      <button
        type="button"
        class="act act--plain"
        disabled={!!blocked}
        aria-describedby={blocked ? reasonId : undefined}
        onclick={() => ondownload('zip')}
      >{copy.downloadZip}</button>
    </div>
    {#if blocked}
      <p class="actions-blocked" id={reasonId}>{blocked}</p>
    {:else}
      <p class="field-hint">{copy.filesHint}</p>
    {/if}
  </div>
</section>
