<script lang="ts">
  // Copy share link (always available) and the downloads (off while the bundle
  // has errors, with the reason shown). Clipboard can be refused: then the URL
  // is selected in a read-only field with a "press Ctrl+C" hint (ruling R7).
  import { tick } from 'svelte';
  import type { ActionsCopy } from '../../data/forge.ts';
  import { copyText } from '../../scripts/forge/actions.ts';
  import type { DownloadKind } from '../../scripts/forge/actions.ts';

  interface Props {
    copy: ActionsCopy;
    repoCount: number;
    selectedName: string;
    /** Why downloads are off; empty when they are on. */
    blocked: string;
    onshare: () => Promise<{ url: string; long: boolean; stale: boolean }>;
    ondownload: (kind: DownloadKind) => void;
    id: string;
  }
  let { copy, repoCount, selectedName, blocked, onshare, ondownload, id }: Props = $props();

  let status = $state('');
  let fallbackUrl = $state('');
  let longChars = $state(0);
  let stale = $state(false);
  let field: HTMLInputElement | undefined = $state();
  let statusTimer: ReturnType<typeof setTimeout> | undefined;

  let failed = $state(false);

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

  const reasonId = `${id}-blocked`;
</script>

<section class="actions" aria-labelledby="{id}-title">
  <h2 class="visually-hidden" id="{id}-title">{copy.title}</h2>
  <div class="actions-row">
    <button type="button" class="act act--primary" onclick={share}>{copy.copyLink}</button>
    <button
      type="button"
      class="act"
      class:act--main={repoCount === 1}
      disabled={!!blocked}
      aria-describedby={blocked ? reasonId : undefined}
      onclick={() => ondownload('apm')}
    >{copy.downloadApm}{#if repoCount > 1}{' '}<span class="act-sub">{copy.downloadApmOf.replace('{repo}', selectedName)}</span>{/if}</button>
    <button
      type="button"
      class="act"
      class:act--main={repoCount > 1}
      disabled={!!blocked}
      aria-describedby={blocked ? reasonId : undefined}
      onclick={() => ondownload('zip')}
    >{copy.downloadZip}</button>
    <!-- a sharing file (R15): never gated by errors -->
    <button type="button" class="act" onclick={() => ondownload('bundle')}>{copy.downloadBundle}</button>
  </div>

  {#if blocked}
    <p class="actions-blocked" id={reasonId}>{blocked}</p>
  {:else}
    <p class="field-hint">{copy.filesHint}</p>
  {/if}

  <p class="actions-status" class:actions-status--error={failed} role="status">{status}</p>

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
</section>
