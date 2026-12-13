<script lang="ts">
  // One lifecycle step: when it runs (event), what it is (command or web call)
  // and its fields. Values come from the merge-aware view; every change goes
  // through the store's lifecycle helpers, which keep comments, unknown keys
  // and the step's own spelling (`run`, `timeout`).
  import type { Document } from 'yaml';
  import { LIFECYCLE_EVENTS } from '@agent-bundler/core';
  import type { Edit, Issue, LifecycleStep } from '@agent-bundler/core';
  import type { ComposerCopy } from '../../data/forge.ts';
  import { lifecycleFieldEdits, lifecycleMove, lifecycleRemove, lifecycleTypeChange } from '../../scripts/forge/store.ts';
  import type { LifecycleField } from '../../scripts/forge/store.ts';

  interface Props {
    copy: ComposerCopy;
    step: LifecycleStep;
    doc: Document;
    /** Validation issues at or under this step's path. */
    issues: Issue[];
    removeLabel: string;
    /** Applies the edits as one change (all or none). */
    onedits: (es: Edit[]) => void;
    /** After the step moved to the end of `to`'s list. */
    onmoved: (to: string) => void;
  }
  let { copy, step, doc, issues, removeLabel, onedits, onmoved }: Props = $props();

  const uid = $props.id();
  const known = $derived((LIFECYCLE_EVENTS as readonly string[]).includes(step.event));

  /** Issue path element after ['lifecycle', event, i] → the form field showing it. */
  const FIELD_KEYS: Record<string, string[]> = {
    type: ['type'], description: ['description'], command: ['command', 'run'], bash: ['bash'],
    cwd: ['cwd'], url: ['url'], timeout: ['timeoutSec', 'timeout'],
  };
  const shownKeys = $derived(
    step.type === 'other' ? []
    : step.type === 'http' ? ['type', 'description', 'url', 'timeout']
    : ['type', 'description', 'command', 'bash', 'cwd', 'timeout'],
  );
  const keyOf = (i: Issue) => (i.path && i.path.length > 3 ? String(i.path[3]) : undefined);
  const errs = (field: string) => issues.filter((i) => FIELD_KEYS[field]!.includes(keyOf(i) ?? '')).map((i) => i.message);
  /** Everything no visible field shows: the step as a whole, env/headers, hidden fields. */
  const rowErrs = $derived(
    issues.filter((i) => !shownKeys.some((f) => FIELD_KEYS[f]!.includes(keyOf(i) ?? ''))).map((i) => i.message),
  );

  const run = (edits: Edit[]) => { if (edits.length) onedits(edits); };
  const set = (field: LifecycleField, value: string) => run(lifecycleFieldEdits(doc, step.event, step.index, field, value));

  function move(select: HTMLSelectElement) {
    const edits = lifecycleMove(doc, step.event, step.index, select.value);
    if (!edits.length) { select.value = step.event; return; }
    const to = select.value;
    run(edits);
    onmoved(to);
  }

  /** Command and web call share only description and timeout: ask before the rest goes. */
  function changeType(select: HTMLSelectElement) {
    const change = lifecycleTypeChange(doc, step.event, step.index, select.value === 'http' ? 'http' : 'command');
    if (change.drops && !confirm(copy.stepTypeDropConfirm)) {
      select.value = step.type;
      return;
    }
    run(change.edits);
  }

  const eventLabel = (e: string) => `${copy.events[e] ?? copy.unknownEvent} (${e})`;
</script>

{#snippet error(field: string)}
  {#if errs(field).length}<p class="field-error" id="{uid}-{field}-err">{errs(field).join(' ')}</p>{/if}
{/snippet}

<li class="row" class:row--invalid={issues.length > 0} data-step="{step.event}/{step.index}">
  <div class="row-grid">
    <div class="field field--full">
      <label for="{uid}-event">{copy.stepEvent}</label>
      <select id="{uid}-event" value={step.event} onchange={(e) => move(e.currentTarget)}>
        {#if !known}<option value={step.event}>{eventLabel(step.event)}</option>{/if}
        {#each LIFECYCLE_EVENTS as e (e)}<option value={e}>{eventLabel(e)}</option>{/each}
      </select>
    </div>

    {#if step.type === 'other'}
      <p class="yaml-only field--full">{copy.stepYamlOnly}</p>
    {:else}
      <div class="field">
        <label for="{uid}-type">{copy.stepType}</label>
        <select id="{uid}-type" value={step.type} onchange={(e) => changeType(e.currentTarget)}
          aria-invalid={errs('type').length > 0} aria-describedby={errs('type').length ? `${uid}-type-err` : undefined}>
          <option value="command">{copy.typeCommand}</option>
          <option value="http">{copy.typeHttp}</option>
        </select>
        {@render error('type')}
      </div>
      <div class="field">
        <label for="{uid}-timeout">{copy.stepTimeout}</label>
        <input id="{uid}-timeout" type="number" min="1" step="1" inputmode="numeric" value={step.timeoutSec ?? ''}
          aria-invalid={errs('timeout').length > 0} aria-describedby={errs('timeout').length ? `${uid}-timeout-err` : undefined}
          onchange={(e) => set('timeoutSec', e.currentTarget.value)} />
        {@render error('timeout')}
      </div>
      <div class="field field--full">
        <label for="{uid}-desc">{copy.stepDescription}</label>
        <input id="{uid}-desc" type="text" autocomplete="off" value={step.description ?? ''}
          aria-invalid={errs('description').length > 0} aria-describedby={errs('description').length ? `${uid}-description-err` : undefined}
          oninput={(e) => set('description', e.currentTarget.value)} />
        {@render error('description')}
      </div>

      {#if step.type === 'command'}
        <div class="field field--full">
          <label for="{uid}-command">{copy.stepCommand}</label>
          <input id="{uid}-command" type="text" autocomplete="off" spellcheck="false" placeholder={copy.stepCommandPlaceholder}
            value={step.command ?? step.run ?? ''}
            aria-invalid={errs('command').length > 0} aria-describedby={errs('command').length ? `${uid}-command-err` : undefined}
            oninput={(e) => set('command', e.currentTarget.value)} />
          {@render error('command')}
        </div>
        <div class="field field--full">
          <label for="{uid}-bash">{copy.stepBash}</label>
          <input id="{uid}-bash" type="text" autocomplete="off" spellcheck="false" value={step.bash ?? ''}
            aria-invalid={errs('bash').length > 0}
            aria-describedby={[`${uid}-bash-hint`, errs('bash').length ? `${uid}-bash-err` : ''].filter(Boolean).join(' ')}
            oninput={(e) => set('bash', e.currentTarget.value)} />
          <p class="field-hint" id="{uid}-bash-hint">{copy.stepBashHint}</p>
          {@render error('bash')}
        </div>
        <div class="field">
          <label for="{uid}-cwd">{copy.stepCwd}</label>
          <input id="{uid}-cwd" type="text" autocomplete="off" spellcheck="false" placeholder={copy.stepCwdPlaceholder} value={step.cwd ?? ''}
            aria-invalid={errs('cwd').length > 0} aria-describedby={errs('cwd').length ? `${uid}-cwd-err` : undefined}
            oninput={(e) => set('cwd', e.currentTarget.value)} />
          {@render error('cwd')}
        </div>
      {:else}
        <div class="field field--full">
          <label for="{uid}-url">{copy.stepUrl}</label>
          <input id="{uid}-url" type="url" autocomplete="off" spellcheck="false" placeholder={copy.stepUrlPlaceholder} value={step.url ?? ''}
            aria-invalid={errs('url').length > 0} aria-describedby={errs('url').length ? `${uid}-url-err` : undefined}
            oninput={(e) => set('url', e.currentTarget.value)} />
          {@render error('url')}
        </div>
      {/if}
      {#if step.advanced}<p class="field-hint field--full">{copy.stepAdvanced}</p>{/if}
    {/if}
  </div>
  {#if rowErrs.length}
    <ul class="field-error row-errors">{#each rowErrs as m, i (i)}<li>{m}</li>{/each}</ul>
  {/if}
  <button type="button" class="icon-btn icon-btn--remove" aria-label={removeLabel} title={removeLabel}
    onclick={() => run(lifecycleRemove(doc, step.event, step.index))}><span aria-hidden="true">×</span></button>
</li>
