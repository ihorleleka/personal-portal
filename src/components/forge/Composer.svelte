<script lang="ts">
  // Island root of the Forge composer. The store (plain TS) owns the bundle;
  // this component mirrors it in `s` and wires the form, the repo tabs and the
  // YAML editor together. Text is never rendered as HTML.
  import { onMount } from 'svelte';
  import { createStore, lintIssues } from '../../scripts/forge/store.ts';
  import type { Origin, State } from '../../scripts/forge/store.ts';
  import type { EditorHandle } from '../../scripts/forge/editor.ts';
  import { loadDraft, saveDraft } from '../../scripts/forge/storage.ts';
  import { assembleBundle, manifestView, newBundle, splitBundle } from '../../forge/yaml-io.ts';
  import { validateBundle } from '../../forge/validate.ts';
  import type { Edit } from '../../forge/types.ts';
  import RepoTabs from './RepoTabs.svelte';
  import ManifestForm from './ManifestForm.svelte';
  import YamlEditor from './YamlEditor.svelte';
  import type { ComposerCopy } from '../../data/forge.ts';

  let { copy }: { copy: ComposerCopy } = $props();

  const uid = $props.id();
  const store = createStore(newBundle());
  /** Raw mirror: the store publishes a new State per change; YAML Documents must not be proxied. */
  let s: State = $state.raw(store.get());
  let view: 'form' | 'yaml' = $state('form');
  let editorWanted = $state(false);

  const repo = $derived(s.bundle.repos[s.selected]!);
  // Form edits mutate the Document in place (same repo object), so the view
  // must depend on `s` itself, which is a new object after every change.
  const mv = $derived(manifestView(s.bundle.repos[s.selected]!.doc));
  const paused = $derived(s.textIssues.length > 0);
  const issues = $derived(paused ? [] : validateBundle(s.bundle));
  const repoIssues = $derived(issues.filter((i) => i.repo === s.selected));

  let editor: EditorHandle | null = null;
  /** What the editor shows (or would show): the text lint ranges index into. */
  let editorText = store.get().bundle.repos[0]!.doc.toString();
  /** The Document the editor shows: a different one (repo switch, load) starts a fresh undo history. */
  let shownDoc: unknown = null;
  let textTimer: ReturnType<typeof setTimeout> | undefined;
  let saveTimer: ReturnType<typeof setTimeout> | undefined;

  const currentDoc = () => store.get().bundle.repos[store.get().selected]!.doc;

  function refreshIssues(next: State) {
    editor?.setIssues(lintIssues(next.bundle.repos[next.selected]!.doc, editorText, next.textIssues));
  }

  function onStore(next: State, origin: Origin) {
    s = next;
    const doc = next.bundle.repos[next.selected]!.doc;
    if (origin !== 'text') {
      const t = doc.toString();
      if (!editor) editorText = t;
      else if (doc !== shownDoc || origin === 'load') {
        // another repo or a loaded bundle: its text must not be undoable into this one
        editor.resetText(t);
        editorText = t;
      } else if (!editor.hasFocus()) {
        editor.setText(t);
        editorText = t;
      }
    }
    shownDoc = doc;
    refreshIssues(next);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 500);
  }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    saveDraft(assembleBundle(store.get().bundle));
  }

  /** Applies typed text still waiting for its debounce, before any other change to the store. */
  function flushText() {
    if (textTimer === undefined) return;
    clearTimeout(textTimer);
    textTimer = undefined;
    store.replaceText(editorText);
  }

  function onEditorText(t: string) {
    editorText = t;
    clearTimeout(textTimer);
    textTimer = setTimeout(() => {
      textTimer = undefined;
      store.replaceText(editorText);
    }, 250);
  }

  function onEditorReady(h: EditorHandle | null) {
    editor = h;
    if (!h) return;
    const t = currentDoc().toString();
    h.resetText(t);
    editorText = t;
    shownDoc = currentDoc();
    refreshIssues(store.get());
  }

  // Every store change from the form first applies text still in the editor's
  // debounce, so a form edit never races (and loses) typed YAML.
  const edit = (e: Edit) => { flushText(); store.edit(e); };
  const ok = () => !store.get().textIssues.length;
  const tabs = {
    select: (i: number) => { flushText(); if (ok()) store.select(i); },
    add: () => { flushText(); if (ok()) store.addRepo(); },
    remove: (i: number) => { flushText(); if (ok()) store.removeRepo(i); },
    rename: (i: number, name: string, path: string) => { flushText(); store.renameRepo(i, name, path); },
    bundleName: (name: string) => { flushText(); store.setBundle({ ...store.get().bundle, name }, 'form'); },
  };

  $effect(() => {
    if (view === 'yaml') editorWanted = true;
  });

  let mounted = $state(false);

  onMount(() => {
    const off = store.subscribe(onStore);
    shownDoc = currentDoc();
    mounted = true;

    // A share link (#b=…) is opened elsewhere; otherwise bring back the draft.
    if (!location.hash.startsWith('#b=')) {
      const draft = loadDraft();
      if (draft) {
        const { bundle } = splitBundle(draft);
        if (bundle && bundle.repos.length) store.setBundle(bundle, 'load');
      }
    }

    // Wide screens show both panes: load the editor once the page is idle.
    const wide = matchMedia('(min-width: 64rem)');
    let idle: number | undefined;
    const wantWhenWide = () => {
      if (!wide.matches || editorWanted) return;
      const go = () => (editorWanted = true);
      idle = 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2000 }) : window.setTimeout(go, 600);
    };
    wantWhenWide();
    wide.addEventListener('change', wantWhenWide);

    const onHide = () => { flushText(); if (saveTimer !== undefined) save(); };
    addEventListener('pagehide', onHide);

    return () => {
      off();
      wide.removeEventListener('change', wantWhenWide);
      removeEventListener('pagehide', onHide);
      if (idle !== undefined && 'cancelIdleCallback' in window) cancelIdleCallback(idle);
      clearTimeout(textTimer);
      clearTimeout(saveTimer);
    };
  });
</script>

<!-- Disabled until hydrated: without JavaScript the server-rendered form must not look usable. -->
<fieldset class="composer" data-view={view} disabled={!mounted} aria-busy={!mounted}>
  <legend class="visually-hidden">{copy.label}</legend>
  <RepoTabs
    {copy}
    bundleName={s.bundle.name}
    repos={s.bundle.repos.map((r) => ({ name: r.name, path: r.path }))}
    selected={s.selected}
    frozen={paused}
    issues={repoIssues.filter((i) => !i.path).map((i) => i.message)}
    bundleIssues={issues.filter((i) => i.repo === undefined).map((i) => i.message)}
    idPrefix={uid}
    onselect={tabs.select}
    onadd={tabs.add}
    onremove={tabs.remove}
    onrename={tabs.rename}
    onbundlename={tabs.bundleName}
  />

  <div class="composer-bar">
    <div class="segmented view-switch" role="radiogroup" aria-label={copy.view}>
      <label class="seg">
        <input type="radio" name="{uid}-view" value="form" checked={view === 'form'} onchange={() => (view = 'form')} />
        <span>{copy.viewForm}</span>
      </label>
      <label class="seg">
        <input type="radio" name="{uid}-view" value="yaml" checked={view === 'yaml'} onchange={() => (view = 'yaml')} />
        <span>{copy.viewYaml}</span>
      </label>
    </div>
    <p class="sync" class:sync--paused={paused || !!s.editError} role="status">
      <span class="sync-dot" aria-hidden="true"></span>
      {paused ? copy.paused : s.editError ? copy.editFailed : copy.synced}
    </p>
  </div>

  {#if s.editError && !paused}
    <p class="edit-error">{copy.editFailedHelp} <code>{s.editError}</code></p>
  {/if}

  {#if paused}
    <div class="banner">
      <strong>{copy.paused}</strong>
      <span>{copy.pausedHelp}</span>
      <ul>
        {#each s.textIssues as issue, i (i)}
          <li>{issue.message}</li>
        {/each}
      </ul>
    </div>
  {/if}

  <div class="panes" id="{uid}-panel" role="tabpanel" aria-labelledby="{uid}-tab-{s.selected}">
    <section class="pane pane-form" aria-label={copy.formTitle} inert={paused}>
      <ManifestForm {copy} {mv} doc={repo.doc} issues={repoIssues} onedit={edit} />
    </section>
    <section class="pane pane-yaml" aria-label={copy.editorTitle}>
      <YamlEditor
        wanted={editorWanted}
        label={copy.editorLabel}
        title="{copy.editorTitle} · {repo.name || copy.unnamedRepo}"
        loading={copy.editorLoading}
        failed={copy.editorFailed}
        onready={onEditorReady}
        onchange={onEditorText}
      />
    </section>
  </div>
</fieldset>
