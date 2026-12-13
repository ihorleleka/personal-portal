<script lang="ts">
  // The library selector above the repo tabs: switch between saved bundles, add, rename,
  // duplicate or delete them. While a shared link is previewed it shows the unsaved-preview banner instead.
  import { tick } from 'svelte';
  import type { ComposerCopy } from '../../data/forge.ts';

  interface Props {
    copy: ComposerCopy;
    items: { id: string; name: string }[];
    /** The selected saved bundle; ignored while previewing. */
    active: string | null;
    /** The preview's name while a shared link is previewed, else null. */
    previewName: string | null;
    idPrefix: string;
    onswitch: (id: string) => void;
    onnew: () => void;
    onrename: (name: string) => void;
    onduplicate: () => void;
    ondelete: () => void;
    /** The saved bundle an older link leads back to, while previewing one: the preview can replace it. */
    replaceName: string | null;
    onsave: () => void;
    onreplace: () => void;
    ondiscard: () => void;
  }
  let { copy, items, active, previewName, replaceName, idPrefix, onswitch, onnew, onrename, onduplicate, ondelete, onsave, onreplace, ondiscard }: Props = $props();

  const PREVIEW = '\u0000preview';
  const previewing = $derived(previewName !== null);
  const activeName = $derived(items.find((i) => i.id === active)?.name ?? '');
  let renaming = $state(false);
  let nameInput: HTMLInputElement | undefined = $state();

  async function startRename() {
    renaming = true;
    await tick();
    nameInput?.select();
  }

  function commit() {
    if (!renaming) return;
    renaming = false;
    if (nameInput) onrename(nameInput.value);
  }

  function onNameKey(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      renaming = false;
    }
  }
</script>

<div class="library-bar">
  <div class="field field--library">
    <label for="{idPrefix}-library">{copy.libraryLabel}</label>
    <div class="library-row">
      {#if renaming && !previewing}
        <input
          id="{idPrefix}-library-name"
          type="text"
          autocomplete="off"
          spellcheck="false"
          aria-label={copy.libraryRenameLabel}
          value={activeName}
          bind:this={nameInput}
          onkeydown={onNameKey}
          onblur={commit}
        />
      {:else}
        <select
          id="{idPrefix}-library"
          value={previewing ? PREVIEW : (active ?? '')}
          onchange={(e) => {
            const el = e.currentTarget;
            if (el.value !== PREVIEW) onswitch(el.value);
            // the choice may be refused (a changed preview asks first): show what is still true until the state moves
            el.value = previewing ? PREVIEW : (active ?? '');
          }}
        >
          {#if previewing}
            <option value={PREVIEW}>{copy.libraryPreview.replace('{name}', previewName ?? '')}</option>
          {/if}
          {#each items as item (item.id)}
            <option value={item.id}>{item.name}</option>
          {/each}
        </select>
      {/if}
      <button type="button" class="text-btn" onclick={onnew}>{copy.libraryNew}</button>
      {#if !previewing}
        <button type="button" class="text-btn" onclick={startRename}>{copy.libraryRename}</button>
        <button type="button" class="text-btn" onclick={onduplicate}>{copy.libraryDuplicate}</button>
        <button type="button" class="text-btn text-btn--danger" onclick={ondelete}>{copy.libraryDelete}</button>
      {/if}
    </div>
  </div>

  {#if previewing}
    <div class="banner banner--preview" role="status">
      <strong>{replaceName === null ? copy.previewBanner : copy.previewStale.replace('{name}', replaceName)}</strong>
      <button type="button" class="act act--primary" onclick={onsave}>{replaceName === null ? copy.previewSave : copy.previewSaveNew}</button>
      {#if replaceName !== null}
        <button type="button" class="act" onclick={onreplace}>{copy.previewReplace.replace('{name}', replaceName)}</button>
      {/if}
      <button type="button" class="text-btn" onclick={ondiscard}>{copy.previewDiscard}</button>
    </div>
  {/if}
</div>
