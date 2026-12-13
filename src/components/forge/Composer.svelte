<script lang="ts">
  // Island root of the Forge composer. The store (plain TS) owns the bundle;
  // this component mirrors it in `s` and wires the form, the repo tabs and the
  // YAML editor together. Text is never rendered as HTML.
  import { onMount, tick } from 'svelte';
  import { createStore, lintIssues } from '../../scripts/forge/store.ts';
  import type { Origin, State } from '../../scripts/forge/store.ts';
  import type { EditorHandle } from '../../scripts/forge/editor.ts';
  import {
    createBundle, deleteBundle, duplicateBundle, findRelated, findSaved, linkKey, loadLibrary, readActive, renameBundle,
    replaceBundle, saveActive, switchBundle,
  } from '../../scripts/forge/library.ts';
  import type { EntryData, Library } from '../../scripts/forge/library.ts';
  import { downloadFile, openLink, plural, saveFile, shareFragment } from '../../scripts/forge/actions.ts';
  import type { DownloadKind } from '../../scripts/forge/actions.ts';
  import { assembleBundle, manifestView, newBundle, splitBundle, validateBundle, reviewBundle } from '@agent-bundler/core';
  import type { Bundle, Edit } from '@agent-bundler/core';
  import LibraryBar from './LibraryBar.svelte';
  import RepoTabs from './RepoTabs.svelte';
  import ManifestForm from './ManifestForm.svelte';
  import YamlEditor from './YamlEditor.svelte';
  import BundlePreview from './BundlePreview.svelte';
  import Review from './Review.svelte';
  import Actions from './Actions.svelte';
  import type { ActionsCopy, CliCopy, ComposerCopy, FlagsCopy, ReviewCopy } from '../../data/forge.ts';

  interface Props { copy: ComposerCopy; reviewCopy: ReviewCopy; flagsCopy: FlagsCopy; actionsCopy: ActionsCopy; cliCopy: CliCopy }
  let { copy, reviewCopy, flagsCopy, actionsCopy, cliCopy }: Props = $props();

  const uid = $props.id();
  const store = createStore(newBundle(), { brokenAlias: copy.brokenAlias });
  /** Raw mirror: the store publishes a new State per change; YAML Documents must not be proxied. */
  let s: State = $state.raw(store.get());
  let view: 'form' | 'yaml' | 'bundle' = $state('form');
  /** Wide screens show the form beside YAML or Bundle, so the switch only picks the right pane. */
  let wide = $state(false);
  let editorWanted = $state(false);

  const repo = $derived(s.bundle.repos[s.selected]!);
  // Form edits mutate the Document in place (same repo object), so the view
  // must depend on `s` itself, which is a new object after every change.
  const mv = $derived(manifestView(s.bundle.repos[s.selected]!.doc));
  const paused = $derived(s.textIssues.length > 0);
  const issues = $derived(paused ? [] : validateBundle(s.bundle));
  const repoIssues = $derived(issues.filter((i) => i.repo === s.selected));
  const review = $derived(reviewBundle(s.bundle, reviewCopy));
  const bundleText = $derived(view === 'bundle' ? assembleBundle(s.bundle) : '');
  const blocked = $derived(
    paused ? actionsCopy.disabledPaused : issues.length ? plural(issues.length, actionsCopy.disabled) : '',
  );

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

  /** What the library keeps for the shown bundle: the last parsed bundle, and YAML that does not parse yet beside it, for its repo. */
  function currentData(): EntryData {
    const { bundle, selected, textIssues } = store.get();
    return { yaml: assembleBundle(bundle), ...(textIssues.length ? { text: { repo: selected, text: editorText } } : {}) };
  }

  /** Autosave into the active library entry. A preview is never saved. */
  function save() {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    if (previewName !== null || !lib.active) return;
    // only a changed bundle is written: viewing one, or a tab left open, must not overwrite newer work saved elsewhere
    const data = currentData();
    const json = JSON.stringify(data);
    if (json === savedJson) return;
    savedJson = json;
    lib = saveActive(lib, data);
  }

  /** Applies typed text still waiting for its debounce, before any other change to the store. */
  function flushText() {
    if (textTimer === undefined) return;
    clearTimeout(textTimer);
    textTimer = undefined;
    store.replaceText(editorText);
  }

  function onEditorText(t: string) {
    edited();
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
    // unparsed text (restored from storage) stays as typed; otherwise show the document
    const t = store.get().textIssues.length ? editorText : currentDoc().toString();
    h.resetText(t);
    editorText = t;
    shownDoc = currentDoc();
    refreshIssues(store.get());
  }

  // Every store change from the form first applies text still in the editor's
  // debounce, so a form edit never races (and loses) typed YAML.
  const edit = (e: Edit) => { edited(); flushText(); store.edit(e); };
  /** Several edits as one change (all or none), e.g. moving a lifecycle step. */
  const editAll = (es: Edit[]) => { edited(); flushText(); store.editAll(es); };
  const ok = () => !store.get().textIssues.length;
  const tabs = {
    select: (i: number) => { flushText(); if (ok()) store.select(i); },
    add: () => { edited(); flushText(); if (ok()) store.addRepo(); },
    remove: (i: number) => { edited(); flushText(); if (ok()) store.removeRepo(i); },
    rename: (i: number, name: string, path: string) => { edited(); flushText(); store.renameRepo(i, name, path); },
    bundleName: (name: string) => { edited(); flushText(); store.setBundle({ ...store.get().bundle, name }, 'form'); },
  };

  $effect(() => {
    if (view === 'yaml') editorWanted = true;
  });

  // ---- share and download --------------------------------------------------

  /** The copied URL carries the fragment; the address bar does not (R16), so a reload keeps the draft. */
  async function share() {
    flushText();
    const { hash, long } = await shareFragment(store.get().bundle);
    clearLinkHash();
    return { url: location.origin + location.pathname + location.search + hash, hash, long, stale: store.get().textIssues.length > 0 };
  }

  /** apm.yml and the zip must install, so errors gate them; the bundle file is for sharing and is never gated (R15). */
  function download(kind: DownloadKind) {
    flushText();
    const { bundle, selected, textIssues } = store.get();
    if (kind !== 'bundle' && (textIssues.length || validateBundle(bundle).length)) return; // the button is disabled too
    saveFile(downloadFile(kind, bundle, selected));
  }

  // ---- opening a link -------------------------------------------------------

  let linkError: '' | 'version' | 'damaged' | 'too-large' | 'invalid' = $state('');
  let linkDetail = $state('');
  let opened = $state(false);
  let confirmDialog: HTMLDialogElement | undefined = $state();
  let keepButton: HTMLButtonElement | undefined = $state();
  let openSeq = 0;

  // ---- the library -------------------------------------------------------------

  /** The saved bundles. Empty until mount: storage only exists in the browser. */
  let lib: Library = $state.raw({ active: null, items: [] });
  /** The name of the shared bundle being previewed (not saved), or null. */
  let previewName: string | null = $state(null);
  let previewDirty = false;
  /** The `linkKey` of the link being previewed: saving the preview remembers it, so that link opens the saved bundle next time. */
  let previewKey = '';
  /** The saved bundle this (older) link was saved from: the preview may replace it. */
  let replaceId: string | null = $state(null);
  const replaceName = $derived(lib.items.find((i) => i.id === replaceId)?.name ?? null);
  /** What the shown bundle held when it was last loaded or saved. */
  let savedJson = '';

  /** The first change by the user after a link was opened ends the "Draft with N errors" notice. */
  function edited() {
    opened = false;
    if (previewName !== null) previewDirty = true;
  }

  /** Puts a library entry into the store and the editor, restoring YAML that did not parse when it was left. */
  function applyEntry(data: EntryData) {
    clearTimeout(textTimer);
    textTimer = undefined;
    const { bundle } = splitBundle(data.yaml);
    store.setBundle(bundle && bundle.repos.length ? bundle : newBundle(), 'load');
    const t = data.text;
    if (t && t.repo < store.get().bundle.repos.length) {
      store.select(t.repo);
      editorText = t.text;
      store.replaceText(t.text);
      const unparsed = store.get().textIssues.length > 0;
      if (unparsed) view = 'yaml';
      const shown = unparsed ? t.text : currentDoc().toString();
      editor?.resetText(shown);
      editorText = shown;
      shownDoc = currentDoc();
    }
    savedJson = JSON.stringify(currentData());
  }

  /** Leaves any preview: shows a saved bundle and drops the link from the address bar. */
  function loadEntry(data: EntryData) {
    applyEntry(data);
    previewName = null;
    replaceId = null;
    previewDirty = false;
    opened = false;
    clearLinkHash();
  }

  /** Runs `run` at once, or after "Discard this preview?" when the preview has changes. */
  function guardPreview(run: () => void) {
    if (previewName !== null && previewDirty) {
      openAsk({ title: copy.confirmDiscardTitle, text: copy.confirmDiscardText, yes: copy.confirmDiscardYes, no: copy.confirmDiscardNo, run });
    } else run();
  }

  /** The shown bundle goes into its entry first (typed text included), so nothing is lost by moving away. */
  function commitActive() {
    flushText();
    save();
  }

  function switchTo(id: string) {
    guardPreview(() => {
      commitActive();
      lib = switchBundle(lib, id);
      loadEntry(readActive(lib));
    });
  }

  function addBundle() {
    guardPreview(() => {
      commitActive();
      lib = createBundle(lib, 'My bundle', { yaml: assembleBundle(newBundle()) }).lib;
      loadEntry(readActive(lib));
    });
  }

  function renameActive(name: string) {
    if (lib.active) lib = renameBundle(lib, lib.active, name);
  }

  function duplicateActive() {
    if (!lib.active) return;
    commitActive();
    lib = duplicateBundle(lib, lib.active).lib;
    loadEntry(readActive(lib));
  }

  function deleteActive() {
    const id = lib.active;
    if (!id) return;
    openAsk({
      title: copy.confirmDeleteTitle, text: copy.confirmDeleteText, yes: copy.confirmDeleteYes, no: copy.confirmDeleteNo,
      run: () => {
        lib = deleteBundle(lib, id);
        loadEntry(readActive(lib));
      },
    });
  }

  function savePreview() {
    flushText();
    const name = store.get().bundle.name.trim() || copy.sharedBundleName;
    const data = currentData();
    lib = createBundle(lib, name, data, previewKey).lib;
    savedJson = JSON.stringify(data);
    previewName = null;
    replaceId = null;
    previewDirty = false;
    clearLinkHash();
  }

  /** Overwrites the saved bundle this older link came from with the previewed state, after asking. */
  function replacePreview() {
    const id = replaceId;
    const name = replaceName;
    if (!id || name === null) return;
    openAsk({
      title: copy.confirmReplaceTitle.replace('{name}', name),
      text: copy.confirmReplaceText,
      yes: copy.confirmReplaceYes,
      no: copy.confirmReplaceNo,
      run: () => {
        flushText();
        lib = replaceBundle(lib, id, currentData(), previewKey);
        loadEntry(readActive(lib));
      },
    });
  }

  function discardPreview() {
    guardPreview(() => loadEntry(readActive(lib)));
  }

  // ---- one question at a time ------------------------------------------------------

  let ask: { title: string; text: string; yes: string; no: string; run: () => void } | null = $state(null);

  async function openAsk(a: NonNullable<typeof ask>) {
    if (!confirmDialog?.open) confirmDialog?.showModal();
    ask = a;
    await tick();
    keepButton?.focus();
  }

  function confirmYes() {
    const a = ask;
    ask = null;
    if (confirmDialog?.open) confirmDialog.close();
    a?.run();
  }

  function closeAsk() {
    ask = null;
    if (confirmDialog?.open) confirmDialog.close();
  }

  function clearLinkHash() {
    if (previewName !== null) return; // a preview keeps its link, so a reload (or Share) reopens it
    if (location.hash.startsWith('#b=')) history.replaceState(history.state, '', location.pathname + location.search);
  }

  async function openFromHash() {
    if (!location.hash.startsWith('#b=')) return;
    // a newer link replaces any question still open about an older one
    closeAsk();
    const seq = ++openSeq;
    const key = linkKey(location.hash);
    const r = await openLink(location.hash);
    if (seq !== openSeq || r.kind === 'none') return; // a newer link won
    if (r.kind === 'error') {
      linkError = r.error;
      linkDetail = r.error === 'invalid' ? r.detail : '';
      return;
    }
    linkError = '';
    // a link whose bundle is already in the library opens that saved bundle instead of offering to save it again
    const saved = findSaved(lib, assembleBundle(r.bundle));
    if (saved) {
      switchTo(saved);
      return;
    }
    if (previewName !== null && previewDirty) {
      const incoming = r.bundle;
      openAsk({ title: copy.confirmDiscardTitle, text: copy.confirmDiscardText, yes: copy.confirmDiscardYes, no: copy.confirmDiscardNo, run: () => preview(incoming, key) });
      return;
    }
    preview(r.bundle, key);
  }

  /** A shared bundle opens as a preview: it takes the editor, but is never saved unless the user says so. */
  async function preview(b: Bundle, key: string) {
    commitActive(); // the saved bundle (typed or unparsed YAML included) is stored before the preview takes the editor
    applyEntry({ yaml: assembleBundle(b) });
    previewName = b.name.trim() || copy.sharedBundleName;
    previewKey = key;
    replaceId = findRelated(lib, key);
    previewDirty = false;
    opened = true;
    await tick();
    const panel = document.getElementById(`${uid}-review`);
    panel?.scrollIntoView({ block: 'start' });
    panel?.focus({ preventScroll: true });
  }

  let mounted = $state(false);

  onMount(() => {
    const off = store.subscribe(onStore);
    shownDoc = currentDoc();
    mounted = true;

    // Bring back the active bundle first; a share link (#b=…) then opens beside it as a preview,
    // and a broken link leaves everything as it is.
    lib = loadLibrary();
    applyEntry(readActive(lib));
    openFromHash();
    addEventListener('hashchange', openFromHash);

    // Wide screens show both panes: load the editor once the page is idle.
    const wideQuery = matchMedia('(min-width: 64rem)');
    let idle: number | undefined;
    const wantWhenWide = () => {
      wide = wideQuery.matches;
      if (!wide || editorWanted) return;
      const go = () => (editorWanted = true);
      idle = 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2000 }) : window.setTimeout(go, 600);
    };
    wantWhenWide();
    wideQuery.addEventListener('change', wantWhenWide);

    const onHide = () => { flushText(); if (saveTimer !== undefined) save(); };
    addEventListener('pagehide', onHide);

    return () => {
      off();
      wideQuery.removeEventListener('change', wantWhenWide);
      removeEventListener('pagehide', onHide);
      removeEventListener('hashchange', openFromHash);
      if (idle !== undefined && 'cancelIdleCallback' in window) cancelIdleCallback(idle);
      clearTimeout(textTimer);
      clearTimeout(saveTimer);
    };
  });
</script>

<!-- Disabled until hydrated: without JavaScript the server-rendered form must not look usable. -->
<fieldset class="composer" data-view={view} disabled={!mounted} aria-busy={!mounted}>
  <legend class="visually-hidden">{copy.label}</legend>
  <LibraryBar
    {copy}
    items={lib.items}
    active={lib.active}
    {previewName}
    {replaceName}
    idPrefix={uid}
    onswitch={switchTo}
    onnew={addBundle}
    onrename={renameActive}
    onduplicate={duplicateActive}
    ondelete={deleteActive}
    onsave={savePreview}
    onreplace={replacePreview}
    ondiscard={discardPreview}
  />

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
      {#if !wide}
        <label class="seg">
          <input type="radio" name="{uid}-view" value="form" checked={view === 'form'} onchange={() => (view = 'form')} />
          <span>{copy.viewForm}</span>
        </label>
      {/if}
      <label class="seg">
        <!-- wide: Form is always shown, YAML is the right pane unless Bundle is picked -->
        <input type="radio" name="{uid}-view" value="yaml" checked={view === 'yaml' || (wide && view === 'form')} onchange={() => (view = 'yaml')} />
        <span>{copy.viewYaml}</span>
      </label>
      <label class="seg">
        <input type="radio" name="{uid}-view" value="bundle" checked={view === 'bundle'} onchange={() => (view = 'bundle')} />
        <span>{copy.viewBundle}</span>
      </label>
    </div>
    <p class="sync" class:sync--paused={paused || !!s.editError} role="status">
      <span class="sync-dot" aria-hidden="true"></span>
      {paused ? copy.paused : s.editError ? copy.editFailed : copy.synced}
    </p>
  </div>

  {#if linkError}
    <div class="banner banner--link" role="alert">
      <strong>
        {linkError === 'version' ? actionsCopy.linkVersion
          : linkError === 'damaged' ? actionsCopy.linkDamaged
          : linkError === 'too-large' ? actionsCopy.linkTooLarge
          : actionsCopy.linkInvalid}
      </strong>
      {#if linkDetail}<code class="banner-detail">{linkDetail}</code>{/if}
      <button type="button" class="text-btn" onclick={() => (linkError = '')}>{actionsCopy.dismiss}</button>
    </div>
  {/if}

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
      <ManifestForm {copy} {mv} doc={repo.doc} issues={repoIssues} onedit={edit} onedits={editAll} />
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
    {#if view === 'bundle'}
      <section class="pane pane-bundle" aria-label={copy.viewBundle}>
        <BundlePreview
          id="{uid}-bundle"
          title={copy.bundleTitle}
          hint={copy.bundleHint}
          stale={paused ? copy.bundleStale : undefined}
          text={bundleText}
        />
      </section>
    {/if}
  </div>

  <Review
    id="{uid}-review"
    copy={reviewCopy}
    flags={flagsCopy}
    {review}
    extraErrors={s.textIssues.length}
    repoNames={s.bundle.repos.map((r) => r.name)}
    {opened}
  />

  <Actions
    id="{uid}-actions"
    copy={actionsCopy}
    {cliCopy}
    rev={s}
    repoCount={s.bundle.repos.length}
    selectedName={repo.name || copy.unnamedRepo}
    {blocked}
    onshare={share}
    ondownload={download}
  />
</fieldset>

<dialog
  class="confirm"
  bind:this={confirmDialog}
  aria-labelledby="{uid}-confirm-title"
  aria-describedby="{uid}-confirm-text"
  onclose={() => {
    // the close event is queued: if a newer question already reopened the dialog, it is not for this one
    if (!confirmDialog?.open) ask = null;
  }}
>
  {#if ask}
    <h2 class="confirm-title" id="{uid}-confirm-title">{ask.title}</h2>
    <p id="{uid}-confirm-text">{ask.text}</p>
    <div class="confirm-buttons">
      <button type="button" class="act act--primary" onclick={confirmYes}>{ask.yes}</button>
      <button type="button" class="act" bind:this={keepButton} onclick={closeAsk}>{ask.no}</button>
    </div>
  {/if}
</dialog>
