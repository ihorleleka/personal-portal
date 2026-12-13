<script lang="ts">
  // The form projection of one apm.yml. Every input calls `onedit` with a
  // path-level edit; values come back through `mv` (no binding into the doc).
  import { tick } from 'svelte';
  import type { Document } from 'yaml';
  import { TARGETS } from '@agent-bundler/core';
  import type { Edit, Issue, ManifestView } from '@agent-bundler/core';
  import { lifecycleAdd, targetEdits } from '../../scripts/forge/store.ts';
  import type { ComposerCopy } from '../../data/forge.ts';
  import PackageRow from './PackageRow.svelte';
  import McpRow from './McpRow.svelte';
  import LifecycleRow from './LifecycleRow.svelte';

  interface Props {
    copy: ComposerCopy; mv: ManifestView; doc: Document; issues: Issue[]; onedit: (e: Edit) => void;
    /** Several edits applied as one change (all or none). */
    onedits: (es: Edit[]) => void;
  }
  let { copy, mv, doc, issues, onedit, onedits }: Props = $props();

  const uid = $props.id();
  const COMMON = TARGETS.slice(0, 5);
  const MORE = TARGETS.slice(5);
  const moreOn = $derived(MORE.some((t) => mv.targets.includes(t)));

  const samePrefix = (path: (string | number)[] | undefined, prefix: (string | number)[]) =>
    !!path && prefix.every((p, i) => path[i] === p);
  /** Messages for issues at or under `prefix`. */
  const at = (prefix: (string | number)[]) => issues.filter((i) => samePrefix(i.path, prefix)).map((i) => i.message);

  /** Issues at or under `prefix`, with their paths (lifecycle rows place them per field). */
  const issuesAt = (prefix: (string | number)[]) => issues.filter((i) => samePrefix(i.path, prefix));
  /** Lifecycle problems above any one step: the block or an event list. */
  const lifecycleErr = $derived(issues.filter((i) => samePrefix(i.path, ['lifecycle']) && i.path!.length <= 2).map((i) => i.message));

  const nameErr = $derived(at(['name']));
  const versionErr = $derived(at(['version']));
  const descErr = $derived(at(['description']));
  const targetErr = $derived(at(['targets']));

  function setScalar(key: string, value: string, deleteEmpty = false) {
    onedit(deleteEmpty && value === '' ? { op: 'delete', path: [key] } : { op: 'set', path: [key], value });
  }

  function toggle(input: HTMLInputElement, t: string) {
    for (const e of targetEdits(doc, t, input.checked)) onedit(e);
    // the edit may be refused (YAML errors): show what the document says
    input.checked = mv.targets.includes(t);
  }

  const addPackage = () => onedit({ op: 'append', path: ['dependencies', 'apm'], value: '' });
  const addMcp = () => onedit({ op: 'append', path: ['dependencies', 'mcp'], value: '' });
  let form: HTMLFormElement;
  const addStep = () => onedits(lifecycleAdd(doc));
  /** A step moved to the end of `to`'s list: keep focus on its event picker. */
  async function stepMoved(to: string) {
    await tick();
    const last = mv.lifecycle.filter((s) => s.event === to).at(-1);
    if (!last) return;
    form?.querySelector<HTMLSelectElement>(`[data-step="${CSS.escape(`${to}/${last.index}`)}"] select`)?.focus();
  }
  const fill = (template: string, n: number) => template.replace('{n}', String(n));
</script>

<form class="mform" bind:this={form} onsubmit={(e) => e.preventDefault()} novalidate>
  <fieldset class="group">
    <legend>{copy.manifest}</legend>
    <div class="grid-2">
      <div class="field">
        <label for="{uid}-name">{copy.name}</label>
        <input id="{uid}-name" type="text" autocomplete="off" spellcheck="false" value={mv.name}
          aria-invalid={nameErr.length > 0} aria-describedby={nameErr.length ? `${uid}-name-err` : undefined}
          oninput={(e) => setScalar('name', e.currentTarget.value)} />
        {#if nameErr.length}<p class="field-error" id="{uid}-name-err">{nameErr.join(' ')}</p>{/if}
      </div>
      <div class="field">
        <label for="{uid}-version">{copy.version}</label>
        <input id="{uid}-version" type="text" autocomplete="off" spellcheck="false" value={mv.version}
          aria-invalid={versionErr.length > 0} aria-describedby="{uid}-version-hint"
          oninput={(e) => setScalar('version', e.currentTarget.value)} />
        <p class="field-hint" class:field-error={versionErr.length > 0} id="{uid}-version-hint">
          {versionErr.length ? versionErr.join(' ') : copy.versionHint}
        </p>
      </div>
    </div>
    <div class="field">
      <label for="{uid}-desc">{copy.description}</label>
      <input id="{uid}-desc" type="text" autocomplete="off" value={mv.description}
        aria-invalid={descErr.length > 0} aria-describedby={descErr.length ? `${uid}-desc-err` : undefined}
        oninput={(e) => setScalar('description', e.currentTarget.value, true)} />
      {#if descErr.length}<p class="field-error" id="{uid}-desc-err">{descErr.join(' ')}</p>{/if}
    </div>
  </fieldset>

  <fieldset class="group" aria-describedby="{uid}-targets-hint">
    <legend>{copy.targets}</legend>
    <p class="group-hint" id="{uid}-targets-hint">{copy.targetsHint}</p>
    <div class="pills">
      {#each COMMON as t (t)}
        <label class="pill">
          <input type="checkbox" role="switch" checked={mv.targets.includes(t)} onchange={(e) => toggle(e.currentTarget, t)} />
          <span class="pill-track" aria-hidden="true"></span>
          <span class="pill-label">{t}</span>
        </label>
      {/each}
    </div>
    <details class="more" open={moreOn || undefined}>
      <summary>{copy.moreTargets}</summary>
      <div class="pills">
        {#each MORE as t (t)}
          <label class="pill">
            <input type="checkbox" role="switch" checked={mv.targets.includes(t)} onchange={(e) => toggle(e.currentTarget, t)} />
            <span class="pill-track" aria-hidden="true"></span>
            <span class="pill-label">{t}</span>
          </label>
        {/each}
      </div>
    </details>
    {#if targetErr.length}<p class="field-error">{targetErr.join(' ')}</p>{/if}
  </fieldset>

  <fieldset class="group" aria-describedby="{uid}-pkg-hint">
    <legend>{copy.packages}</legend>
    <p class="group-hint" id="{uid}-pkg-hint">{copy.packagesHint}</p>
    {#if mv.packages.length === 0}<p class="empty">{copy.noPackages}</p>{/if}
    <ol class="rows">
      {#each mv.packages as entry, i (i)}
        <PackageRow {copy} {entry} index={i} messages={at(['dependencies', 'apm', i])} {onedit}
          removeLabel={fill(copy.removePackage, i + 1)} />
      {/each}
    </ol>
    <button type="button" class="add-btn" onclick={addPackage}><span aria-hidden="true">+</span> {copy.addPackage}</button>
  </fieldset>

  <fieldset class="group" aria-describedby="{uid}-mcp-hint">
    <legend>{copy.mcp}</legend>
    <p class="group-hint" id="{uid}-mcp-hint">{copy.mcpHint}</p>
    {#if mv.mcp.length === 0}<p class="empty">{copy.noMcp}</p>{/if}
    <ol class="rows">
      {#each mv.mcp as entry, i (i)}
        <McpRow {copy} {entry} index={i} messages={at(['dependencies', 'mcp', i])} {onedit}
          removeLabel={fill(copy.removeMcp, i + 1)} />
      {/each}
    </ol>
    <button type="button" class="add-btn" onclick={addMcp}><span aria-hidden="true">+</span> {copy.addMcp}</button>
  </fieldset>

  <fieldset class="group" aria-describedby={lifecycleErr.length ? `${uid}-lc-hint ${uid}-lc-err` : `${uid}-lc-hint`}>
    <legend>{copy.lifecycle}</legend>
    <p class="group-hint" id="{uid}-lc-hint">{copy.lifecycleHint}</p>
    {#if mv.lifecycle.length === 0}<p class="empty">{copy.noLifecycle}</p>{/if}
    <ol class="rows">
      {#each mv.lifecycle as step, i (i)}
        <LifecycleRow {copy} {step} {doc} issues={issuesAt(['lifecycle', step.event, step.index])} {onedits}
          onmoved={stepMoved} removeLabel={fill(copy.removeStep, i + 1)} />
      {/each}
    </ol>
    {#if lifecycleErr.length}<p class="field-error" id="{uid}-lc-err">{lifecycleErr.join(' ')}</p>{/if}
    <button type="button" class="add-btn" onclick={addStep}><span aria-hidden="true">+</span> {copy.addStep}</button>
  </fieldset>

  {#if mv.extraKeys.length}
    <p class="extra-keys">
      {mv.extraKeys.length === 1 ? copy.moreKey : fill(copy.moreKeys, mv.extraKeys.length)}
      {#each mv.extraKeys as k, i (i)}<code>{k}</code>{' '}{/each}
    </p>
  {/if}
</form>
