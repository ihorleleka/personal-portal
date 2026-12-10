<script lang="ts">
  // Hosts the CodeMirror view. The `cm` action mounts it (inside a shadow
  // root, see editor.ts) the first time `wanted` is true; until then only a
  // short loading note is shown. Composer drives text and issues via the handle.
  import { mountEditor } from '../../scripts/forge/editor.ts';
  import type { EditorHandle } from '../../scripts/forge/editor.ts';

  interface Props {
    wanted: boolean;
    label: string;
    title: string;
    loading: string;
    failed: string;
    onready: (h: EditorHandle | null) => void;
    onchange: (text: string) => void;
  }
  let { wanted, label, title, loading, failed, onready, onchange }: Props = $props();

  let status: 'idle' | 'loading' | 'ready' | 'failed' = $state('idle');

  function cm(node: HTMLElement, want: boolean) {
    let handle: EditorHandle | null = null;
    let started = false;
    let gone = false;

    async function start() {
      started = true;
      status = 'loading';
      try {
        // Composer sets the current text in onready, so start empty.
        handle = await mountEditor(node, '', (t) => onchange(t), { label });
        if (gone) { handle.destroy(); return; }
        status = 'ready';
        onready(handle);
      } catch {
        status = 'failed';
      }
    }
    if (want) start();

    return {
      update(w: boolean) { if (w && !started) start(); },
      destroy() {
        gone = true;
        handle?.destroy();
        if (handle) onready(null);
      },
    };
  }
</script>

<div class="yaml">
  <p class="yaml-title">{title}</p>
  <!-- Nothing until a load starts: without JavaScript there is no endless "Loading…". -->
  <p class="yaml-status" role="status">{status === 'loading' ? loading : status === 'failed' ? failed : ''}</p>
  <div class="yaml-host" class:yaml-host--ready={status === 'ready'} use:cm={wanted}></div>
</div>
