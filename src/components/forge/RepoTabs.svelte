<script lang="ts">
  // Bundle name plus one ARIA tab per repository (arrow keys move and select),
  // with the selected repository's name and path fields.
  import { tick } from 'svelte';
  import { isSafeRepoPath } from '../../forge/paths.ts';
  import type { ComposerCopy } from '../../data/forge.ts';

  interface Props {
    copy: ComposerCopy;
    bundleName: string;
    repos: { name: string; path: string }[];
    selected: number;
    frozen: boolean;
    /** Messages for the selected repository itself (name, path, duplicates). */
    issues: string[];
    bundleIssues: string[];
    /** Shared with Composer: tab ids are `${idPrefix}-tab-${i}`, the panel is `${idPrefix}-panel`. */
    idPrefix: string;
    onselect: (i: number) => void;
    onadd: () => void;
    onremove: (i: number) => void;
    onrename: (i: number, name: string, path: string) => void;
    onbundlename: (name: string) => void;
  }
  let { copy, bundleName, repos, selected, frozen, issues, bundleIssues, idPrefix, onselect, onadd, onremove, onrename, onbundlename }: Props = $props();

  const current = $derived(repos[selected] ?? { name: '', path: '' });
  const pathOk = $derived(isSafeRepoPath(current.path));
  // the unsafe-path message is already the path field's hint
  const shown = $derived(issues.filter((m) => !m.startsWith('path ')));
  const tabId = (i: number) => `${idPrefix}-tab-${i}`;
  let list: HTMLElement | undefined = $state();

  async function focusTab(i: number) {
    onselect(i);
    await tick();
    list?.querySelector<HTMLElement>(`#${CSS.escape(tabId(i))}`)?.focus();
  }

  function onKey(e: KeyboardEvent) {
    const n = repos.length;
    const next = { ArrowRight: selected + 1, ArrowLeft: selected - 1 + n, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    focusTab(next % n);
  }

  async function add() {
    onadd();
    await tick();
    document.getElementById(`${idPrefix}-repo-name`)?.focus();
  }

  async function remove() {
    onremove(selected);
    await tick();
    list?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  }
</script>

<div class="repos" inert={frozen}>
  <div class="field field--bundle">
    <label for="{idPrefix}-bundle-name">{copy.bundleName}</label>
    <input
      id="{idPrefix}-bundle-name"
      type="text"
      autocomplete="off"
      spellcheck="false"
      value={bundleName}
      aria-invalid={bundleIssues.length > 0}
      aria-describedby={bundleIssues.length ? `${idPrefix}-bundle-err` : undefined}
      oninput={(e) => onbundlename(e.currentTarget.value)}
    />
    {#if bundleIssues.length}
      <p class="field-error" id="{idPrefix}-bundle-err">{bundleIssues.join(' ')}</p>
    {/if}
  </div>

  <div class="repo-tabs">
    <div class="tablist" role="tablist" aria-label={copy.repos} bind:this={list}>
      {#each repos as r, i (i)}
        <button
          type="button"
          role="tab"
          class="tab"
          id={tabId(i)}
          aria-selected={i === selected}
          aria-controls="{idPrefix}-panel"
          tabindex={i === selected ? 0 : -1}
          onclick={() => onselect(i)}
          onkeydown={onKey}
        >{r.name || copy.unnamedRepo}</button>
      {/each}
    </div>
    <button type="button" class="icon-btn" onclick={add} aria-label={copy.addRepo} title={copy.addRepo}>
      <span aria-hidden="true">+</span>
    </button>
  </div>

  <div class="repo-fields">
    <div class="field">
      <label for="{idPrefix}-repo-name">{copy.repoName}</label>
      <input
        id="{idPrefix}-repo-name"
        type="text"
        autocomplete="off"
        spellcheck="false"
        value={current.name}
        oninput={(e) => onrename(selected, e.currentTarget.value, current.path)}
      />
    </div>
    <div class="field">
      <label for="{idPrefix}-repo-path">{copy.repoPath}</label>
      <input
        id="{idPrefix}-repo-path"
        type="text"
        autocomplete="off"
        spellcheck="false"
        value={current.path}
        aria-invalid={!pathOk}
        aria-describedby="{idPrefix}-repo-path-hint"
        oninput={(e) => onrename(selected, current.name, e.currentTarget.value)}
      />
      <p class="field-hint" class:field-error={!pathOk} id="{idPrefix}-repo-path-hint">
        {pathOk ? copy.repoPathHint : copy.repoPathInvalid}
      </p>
    </div>
    {#if repos.length > 1}
      <button type="button" class="text-btn text-btn--danger" onclick={remove}>{copy.removeRepo}</button>
    {/if}
  </div>
  {#if shown.length}
    <ul class="field-error repo-issues">
      {#each shown as m, i (i)}<li>{m}</li>{/each}
    </ul>
  {/if}
</div>
