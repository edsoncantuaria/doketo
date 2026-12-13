<script lang="ts">
  import Icon from "./Icon.svelte";
  import type { Snippet } from "svelte";
  let { title, onclose, children }: {
    title: string; onclose: () => void; children: Snippet;
  } = $props();
</script>

<div class="modal-backdrop" role="presentation" onclick={onclose}>
  <div class="modal" role="dialog" aria-modal="true" aria-label={title}
    onclick={(event) => event.stopPropagation()} onkeydown={(event) => { if (event.key === "Escape") onclose(); }}>
    <div class="modal-head">
      <h2>{title}</h2>
      <button type="button" class="icon-btn" aria-label="Fechar" onclick={onclose}><Icon name="close" /></button>
    </div>
    {@render children()}
  </div>
</div>
