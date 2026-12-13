<script lang="ts">
  // One dependencies.mcp entry: a registry name, or a self-defined server
  // (registry: false) with a transport and its command or URL.
  import { TRANSPORTS } from '@agent-bundler/core';
  import type { Edit, McpEntry } from '@agent-bundler/core';
  import type { ComposerCopy } from '../../data/forge.ts';
  import { mapEdits, mcpKindChange } from '../../scripts/forge/store.ts';

  interface Props {
    copy: ComposerCopy;
    entry: McpEntry;
    index: number;
    messages: string[];
    removeLabel: string;
    onedit: (e: Edit) => void;
  }
  let { copy, entry, index, messages, removeLabel, onedit }: Props = $props();

  const uid = $props.id();
  const base = $derived(['dependencies', 'mcp', index]);
  const errId = $derived(messages.length ? `${uid}-err` : undefined);
  const isHttp = $derived(entry.kind === 'self' && !!entry.transport && entry.transport !== 'stdio');

  /** Registry entries are a bare name: switching a self-defined server to Registry asks before it drops its settings. */
  function changeKind(select: HTMLSelectElement) {
    const change = mcpKindChange(base, entry, select.value === 'self' ? 'self' : 'registry');
    if (!change) return;
    if (change.drops && !confirm(copy.kindDropConfirm)) {
      select.value = entry.kind;
      return;
    }
    onedit(change.edit);
  }

  /** env / headers: one edit per changed key, so comments inside the mapping stay. */
  function setMap(key: 'env' | 'headers', text: string) {
    const old = entry.kind === 'self' ? entry[key] : undefined;
    for (const e of mapEdits([...base, key], old, pairs(text))) onedit(e);
  }

  function setKey(key: string, value: unknown, required = false) {
    const empty = value === '' || value === undefined || (Array.isArray(value) && !value.length) ||
      (typeof value === 'object' && value !== null && !Array.isArray(value) && !Object.keys(value).length);
    onedit(empty && !required ? { op: 'delete', path: [...base, key] } : { op: 'set', path: [...base, key], value: value ?? '' });
  }

  const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);
  /** `KEY=value` lines to a mapping; lines without `=` keep an empty value. */
  function pairs(text: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const line of lines(text)) {
      const at = line.indexOf('=');
      const k = (at < 0 ? line : line.slice(0, at)).trim();
      if (k) out[k] = at < 0 ? '' : line.slice(at + 1).trim();
    }
    return out;
  }
  const unpairs = (m: Record<string, string> | undefined) => Object.entries(m ?? {}).map(([k, v]) => `${k}=${v}`).join('\n');
</script>

<li class="row" class:row--invalid={messages.length > 0}>
  {#if entry.kind === 'other'}
    <p class="yaml-only">{copy.yamlOnly}</p>
  {:else}
    <div class="row-grid">
      <div class="field field--kind">
        <label for="{uid}-kind">{copy.mcpKind}</label>
        <select id="{uid}-kind" value={entry.kind} onchange={(e) => changeKind(e.currentTarget)}>
          <option value="registry">{copy.kindRegistry}</option>
          <option value="self">{copy.kindSelf}</option>
        </select>
      </div>
      <div class="field field--wide">
        <label for="{uid}-name">{copy.mcpName}</label>
        <input id="{uid}-name" type="text" autocomplete="off" spellcheck="false" value={entry.name}
          aria-invalid={messages.length > 0} aria-describedby={errId}
          oninput={(e) => entry.kind === 'self'
            ? setKey('name', e.currentTarget.value, true)
            : onedit({ op: 'set', path: base, value: e.currentTarget.value })} />
      </div>

      {#if entry.kind === 'self'}
        <div class="field field--full" role="radiogroup" aria-labelledby="{uid}-transport-label">
          <span class="label" id="{uid}-transport-label">{copy.transport}</span>
          <div class="segmented segmented--small">
            {#each TRANSPORTS as t (t)}
              <label class="seg">
                <input type="radio" name="{uid}-transport" value={t} checked={entry.transport === t}
                  onchange={() => setKey('transport', t, true)} />
                <span>{t}</span>
              </label>
            {/each}
          </div>
        </div>

        {#if entry.transport === 'stdio'}
          <div class="field field--full">
            <label for="{uid}-command">{copy.command}</label>
            <input id="{uid}-command" type="text" autocomplete="off" spellcheck="false" placeholder={copy.commandPlaceholder}
              value={entry.command ?? ''} oninput={(e) => setKey('command', e.currentTarget.value, true)} />
          </div>
          <div class="field field--full">
            <label for="{uid}-args">{copy.args}</label>
            <textarea id="{uid}-args" rows="3" spellcheck="false" value={(entry.args ?? []).join('\n')}
              onchange={(e) => setKey('args', lines(e.currentTarget.value))}></textarea>
          </div>
          <div class="field field--full">
            <label for="{uid}-env">{copy.env}</label>
            <textarea id="{uid}-env" rows="3" spellcheck="false" aria-describedby="{uid}-secret" value={unpairs(entry.env)}
              onchange={(e) => setMap('env', e.currentTarget.value)}></textarea>
            <p class="field-hint" id="{uid}-secret">{copy.secretHint}</p>
          </div>
        {:else if isHttp}
          <div class="field field--full">
            <label for="{uid}-url">{copy.url}</label>
            <input id="{uid}-url" type="url" autocomplete="off" spellcheck="false" placeholder={copy.urlPlaceholder}
              value={entry.url ?? ''} oninput={(e) => setKey('url', e.currentTarget.value, true)} />
          </div>
          <div class="field field--full">
            <label for="{uid}-headers">{copy.headers}</label>
            <textarea id="{uid}-headers" rows="2" spellcheck="false" aria-describedby="{uid}-secret" value={unpairs(entry.headers)}
              onchange={(e) => setMap('headers', e.currentTarget.value)}></textarea>
            <p class="field-hint" id="{uid}-secret">{copy.secretHint}</p>
          </div>
        {/if}
      {/if}
    </div>
  {/if}
  {#if messages.length}
    <ul class="field-error row-errors" id="{uid}-err">{#each messages as m, i (i)}<li>{m}</li>{/each}</ul>
  {/if}
  <button type="button" class="icon-btn icon-btn--remove" aria-label={removeLabel} title={removeLabel}
    onclick={() => onedit({ op: 'delete', path: base })}><span aria-hidden="true">×</span></button>
</li>
