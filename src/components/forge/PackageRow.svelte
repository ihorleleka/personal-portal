<script lang="ts">
  // One dependencies.apm entry: shorthand string, git object or local path.
  // Other shapes (registry id/version…) are shown read-only.
  import type { Edit, PackageEntry } from '../../forge/types.ts';
  import type { ComposerCopy } from '../../data/forge.ts';

  interface Props {
    copy: ComposerCopy;
    entry: PackageEntry;
    index: number;
    messages: string[];
    removeLabel: string;
    onedit: (e: Edit) => void;
  }
  let { copy, entry, index, messages, removeLabel, onedit }: Props = $props();

  const uid = $props.id();
  const base = $derived(['dependencies', 'apm', index]);
  const kinds = $derived([
    { value: 'short', label: copy.kindShort },
    { value: 'git', label: copy.kindGit },
    { value: 'local', label: copy.kindLocal },
  ]);

  function changeKind(kind: string) {
    let value: unknown;
    const from = entry.kind === 'short' ? entry.spec : entry.kind === 'git' ? entry.git : entry.kind === 'local' ? entry.path : '';
    if (kind === 'short') value = from;
    else if (kind === 'local') value = { path: from };
    else value = shortToGit(from);
    onedit({ op: 'set', path: base, value });
  }

  /**
   * `owner/repo/sub/path#ref` becomes `{ git: owner/repo, path: sub/path, ref }`.
   * URLs (`https://…`, `git@…`) keep the whole address as `git`.
   */
  function shortToGit(spec: string) {
    const hash = spec.indexOf('#');
    const ref = hash < 0 ? '' : spec.slice(hash + 1);
    const base = hash < 0 ? spec : spec.slice(0, hash);
    const out: { git: string; path?: string; ref?: string } = { git: base };
    if (!/^[a-z][\w+.-]*:|^git@/i.test(base)) {
      const segs = base.split('/');
      if (segs.length > 2) {
        out.git = segs.slice(0, 2).join('/');
        out.path = segs.slice(2).join('/');
      }
    }
    if (ref) out.ref = ref;
    return out;
  }

  /** Sets a key of the object entry; empty optional keys are removed. */
  function setKey(key: string, value: string | string[] | undefined, required = false) {
    const empty = value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
    onedit(empty && !required ? { op: 'delete', path: [...base, key] } : { op: 'set', path: [...base, key], value: value ?? '' });
  }

  const errId = $derived(messages.length ? `${uid}-err` : undefined);

  const skillsList = (text: string) => text.split(',').map((s) => s.trim()).filter(Boolean);
</script>

<li class="row" class:row--invalid={messages.length > 0}>
  {#if entry.kind === 'other'}
    <p class="yaml-only">{copy.yamlOnly}</p>
  {:else}
    <div class="row-grid">
      <div class="field field--kind">
        <label for="{uid}-kind">{copy.packageKind}</label>
        <select id="{uid}-kind" value={entry.kind} onchange={(e) => changeKind(e.currentTarget.value)}>
          {#each kinds as k (k.value)}<option value={k.value}>{k.label}</option>{/each}
        </select>
      </div>

      {#if entry.kind === 'short'}
        <div class="field field--wide">
          <label for="{uid}-spec">{copy.spec}</label>
          <input id="{uid}-spec" type="text" aria-describedby={errId} aria-invalid={messages.length > 0} autocomplete="off" spellcheck="false" placeholder={copy.specPlaceholder}
            value={entry.spec} oninput={(e) => onedit({ op: 'set', path: base, value: e.currentTarget.value })} />
        </div>
      {:else if entry.kind === 'git'}
        <div class="field field--wide">
          <label for="{uid}-git">{copy.git}</label>
          <input id="{uid}-git" type="text" aria-describedby={errId} aria-invalid={messages.length > 0} autocomplete="off" spellcheck="false" placeholder={copy.gitPlaceholder}
            value={entry.git} oninput={(e) => setKey('git', e.currentTarget.value, true)} />
        </div>
        <div class="field">
          <label for="{uid}-path">{copy.subPath}</label>
          <input id="{uid}-path" type="text" autocomplete="off" spellcheck="false"
            value={entry.path ?? ''} oninput={(e) => setKey('path', e.currentTarget.value)} />
        </div>
        <div class="field">
          <label for="{uid}-ref">{copy.ref}</label>
          <input id="{uid}-ref" type="text" autocomplete="off" spellcheck="false" placeholder={copy.refPlaceholder}
            value={entry.ref ?? ''} oninput={(e) => setKey('ref', e.currentTarget.value)} />
        </div>
        <div class="field">
          <label for="{uid}-alias">{copy.alias}</label>
          <input id="{uid}-alias" type="text" autocomplete="off" spellcheck="false"
            value={entry.alias ?? ''} oninput={(e) => setKey('alias', e.currentTarget.value)} />
        </div>
        <div class="field">
          <label for="{uid}-skills">{copy.skills}</label>
          <input id="{uid}-skills" type="text" autocomplete="off" spellcheck="false"
            value={(entry.skills ?? []).join(', ')} onchange={(e) => setKey('skills', skillsList(e.currentTarget.value))} />
        </div>
      {:else if entry.kind === 'local'}
        <div class="field field--wide">
          <label for="{uid}-local">{copy.localPath}</label>
          <input id="{uid}-local" type="text" aria-describedby={[`${uid}-local-hint`, errId].filter(Boolean).join(' ')} aria-invalid={messages.length > 0} autocomplete="off" spellcheck="false" placeholder={copy.localPlaceholder}
            value={entry.path} oninput={(e) => setKey('path', e.currentTarget.value, true)} />
          <p class="field-hint" id="{uid}-local-hint">{copy.localHint}</p>
        </div>
      {/if}
    </div>
  {/if}
  {#if messages.length}
    <ul class="field-error row-errors" id="{uid}-err">{#each messages as m, i (i)}<li>{m}</li>{/each}</ul>
  {/if}
  <button type="button" class="icon-btn icon-btn--remove" aria-label={removeLabel} title={removeLabel}
    onclick={() => onedit({ op: 'delete', path: base })}><span aria-hidden="true">×</span></button>
</li>
