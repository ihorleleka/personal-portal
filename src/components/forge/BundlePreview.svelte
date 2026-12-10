<script lang="ts">
  // Read-only view of the assembled .agentbundle.yaml. Plain text in a <pre>.
  interface Props { title: string; hint: string; stale: string | undefined; text: string; id: string }
  let { title, hint, stale, text, id }: Props = $props();
</script>

<div class="bundle-view">
  <p class="yaml-title" id="{id}-title">{title}</p>
  <p class="field-hint">{hint}</p>
  {#if stale}<p class="field-error">{stale}</p>{/if}
  <!-- focusable so keyboard users can scroll it -->
  <pre class="bundle-pre" tabindex="0" role="region" aria-labelledby="{id}-title">{text}</pre>
</div>
